import {
  DirectLegResult,
  IRouteOptimizerGateway,
  OptimizedRouteResult,
  RouteStopPoint,
} from "../../domain/repositories/IRoutingGateways";
import { RouteFallbackOptimizer } from "../../domain/services/RouteFallbackOptimizer";
import { Coordinates } from "../../domain/value-objects/Coordinates";

interface OsrmTripResponse {
  code: string;
  waypoints?: {
    waypoint_index: number;
    trips_index: number;
  }[];
  trips?: {
    distance: number; // metros
    duration: number; // segundos
    geometry?: {
      coordinates: [number, number][]; // [lon, lat]
    };
  }[];
}

interface OsrmRouteResponse {
  code: string;
  routes?: {
    distance: number;
    duration: number;
    geometry?: {
      coordinates: [number, number][];
    };
  }[];
}

const OSRM_BASE_URL = "https://router.project-osrm.org";

export class OsrmRouteOptimizerGateway implements IRouteOptimizerGateway {
  async optimizeRoundTrip(
    storeOrigin: Coordinates,
    stops: RouteStopPoint[]
  ): Promise<OptimizedRouteResult> {
    const geocodedStops = stops.filter(
      (s): s is { id: string; coordinates: Coordinates } => s.coordinates !== null
    );
    const missingCoordsIds = stops.filter((s) => s.coordinates === null).map((s) => s.id);

    if (geocodedStops.length === 0) {
      return {
        orderedStopIds: missingCoordsIds,
        polyline: [storeOrigin.toTuple()],
        totalDistanceKm: 0,
        totalDurationMinutes: 0,
        usedFallback: true,
      };
    }

    // Se houver apenas 1 entrega geocodificada, a ordem já é única; buscamos apenas o traçado de ida e volta (/route)
    if (geocodedStops.length === 1) {
      const leg = await this.calculateRouteThroughRemainingStops(storeOrigin, [
        geocodedStops[0].coordinates,
        storeOrigin,
      ]);
      return {
        orderedStopIds: [geocodedStops[0].id, ...missingCoordsIds],
        polyline: leg.polyline,
        totalDistanceKm: leg.distanceKm,
        totalDurationMinutes: leg.durationMinutes,
        usedFallback: false,
      };
    }

    // Múltiplas paradas: OSRM /trip resolve o Caixeiro Viajante com origem fixa na Loja e roundtrip=true (retorno à Loja!)
    const allPoints = [storeOrigin, ...geocodedStops.map((s) => s.coordinates)];
    const coordParam = allPoints
      .map((c) => `${c.longitude.toFixed(6)},${c.latitude.toFixed(6)}`)
      .join(";");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    try {
      const url = `${OSRM_BASE_URL}/trip/v1/driving/${coordParam}?source=first&roundtrip=true&overview=full&geometries=geojson`;
      const response = await fetch(url, { signal: controller.signal });

      if (!response.ok) {
        throw new Error(`OSRM status ${response.status}`);
      }

      const data = (await response.json()) as OsrmTripResponse;
      if (
        data.code !== "Ok" ||
        !data.waypoints ||
        data.waypoints.length !== allPoints.length ||
        !data.trips?.[0]
      ) {
        throw new Error("Resposta OSRM incompleta");
      }

      // waypoints[0] é a loja (waypoint_index 0). waypoints[1..N] correspondem a geocodedStops[0..N-1]
      const customerOrderWithRank = geocodedStops.map((stop, idx) => ({
        id: stop.id,
        rank: data.waypoints![idx + 1]?.waypoint_index ?? idx + 1,
      }));
      customerOrderWithRank.sort((a, b) => a.rank - b.rank);

      const orderedIds = [
        ...customerOrderWithRank.map((item) => item.id),
        ...missingCoordsIds,
      ];

      const trip = data.trips[0];
      const polyline: [number, number][] = (trip.geometry?.coordinates ?? []).map(
        ([lon, lat]) => [lat, lon]
      );

      return {
        orderedStopIds: orderedIds,
        polyline:
          polyline.length > 1
            ? polyline
            : [
                storeOrigin.toTuple(),
                ...geocodedStops.map((s) => s.coordinates.toTuple()),
                storeOrigin.toTuple(),
              ],
        totalDistanceKm: Number((trip.distance / 1000).toFixed(2)),
        totalDurationMinutes: Math.max(1, Math.round(trip.duration / 60)),
        usedFallback: false,
      };
    } catch {
      // Fallback 100% offline usando TSP Nearest-Neighbor + 2-Opt do Domínio
      const fallbackOrder = RouteFallbackOptimizer.optimizeOrder(storeOrigin, stops);
      const orderedCoords: [number, number][] = [storeOrigin.toTuple()];
      let approxDistKm = 0;
      let prev = storeOrigin;

      for (const id of fallbackOrder) {
        const found = geocodedStops.find((s) => s.id === id);
        if (found) {
          approxDistKm += prev.distanceToKm(found.coordinates) * 1.3; // fator viário urbano
          orderedCoords.push(found.coordinates.toTuple());
          prev = found.coordinates;
        }
      }
      approxDistKm += prev.distanceToKm(storeOrigin) * 1.3;
      orderedCoords.push(storeOrigin.toTuple());

      return {
        orderedStopIds: fallbackOrder,
        polyline: orderedCoords,
        totalDistanceKm: Number(approxDistKm.toFixed(2)),
        totalDurationMinutes: Math.max(2, Math.round((approxDistKm / 28) * 60)),
        usedFallback: true,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async calculateRouteThroughRemainingStops(
    currentPosition: Coordinates,
    remainingTargets: Coordinates[]
  ): Promise<DirectLegResult> {
    if (remainingTargets.length === 0) {
      return { polyline: [currentPosition.toTuple()], distanceKm: 0, durationMinutes: 0 };
    }

    const points = [currentPosition, ...remainingTargets];
    const coordParam = points
      .map((c) => `${c.longitude.toFixed(6)},${c.latitude.toFixed(6)}`)
      .join(";");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);

    try {
      const url = `${OSRM_BASE_URL}/route/v1/driving/${coordParam}?overview=full&geometries=geojson`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("OSRM route error");

      const data = (await response.json()) as OsrmRouteResponse;
      const route = data.routes?.[0];
      if (data.code !== "Ok" || !route) throw new Error("Sem rota OSRM");

      const polyline: [number, number][] = (route.geometry?.coordinates ?? []).map(
        ([lon, lat]) => [lat, lon]
      );

      return {
        polyline: polyline.length > 1 ? polyline : points.map((p) => p.toTuple()),
        distanceKm: Number((route.distance / 1000).toFixed(2)),
        durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      };
    } catch {
      let dist = 0;
      for (let i = 0; i < points.length - 1; i++) {
        dist += points[i].distanceToKm(points[i + 1]) * 1.3;
      }
      return {
        polyline: points.map((p) => p.toTuple()),
        distanceKm: Number(dist.toFixed(2)),
        durationMinutes: Math.max(1, Math.round((dist / 28) * 60)),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
