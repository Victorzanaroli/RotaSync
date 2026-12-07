import { Coordinates } from "../value-objects/Coordinates";

export interface OptimizableWaypoint {
  id: string;
  coordinates: Coordinates | null;
}

/**
 * Otimizador TSP determinístico (Nearest-Neighbor + Refinamento 2-Opt com retorno fixo à loja).
 * Usado como fallback instantâneo caso o servidor público OSRM oscile ou o motoboy esteja sem sinal.
 */
export class RouteFallbackOptimizer {
  static optimizeOrder(
    storeOrigin: Coordinates,
    waypoints: OptimizableWaypoint[]
  ): string[] {
    const withCoords = waypoints.filter(
      (w): w is { id: string; coordinates: Coordinates } => w.coordinates !== null
    );
    const withoutCoords = waypoints.filter((w) => w.coordinates === null);

    if (withCoords.length <= 1) {
      return [...withCoords.map((w) => w.id), ...withoutCoords.map((w) => w.id)];
    }

    // 1. Construção gulosa Nearest-Neighbor partindo da Divino Sabor
    const unvisited = [...withCoords];
    const tour: { id: string; coordinates: Coordinates }[] = [];
    let currentPos = storeOrigin;

    while (unvisited.length > 0) {
      let bestIdx = 0;
      let bestDist = currentPos.distanceToKm(unvisited[0].coordinates);

      for (let i = 1; i < unvisited.length; i++) {
        const d = currentPos.distanceToKm(unvisited[i].coordinates);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      const next = unvisited.splice(bestIdx, 1)[0];
      tour.push(next);
      currentPos = next.coordinates;
    }

    // 2. Refinamento 2-Opt considerando o circuito completo: Loja -> [Clientes...] -> Loja
    const roundTripCost = (route: { id: string; coordinates: Coordinates }[]): number => {
      let total = storeOrigin.distanceToKm(route[0].coordinates);
      for (let i = 0; i < route.length - 1; i++) {
        total += route[i].coordinates.distanceToKm(route[i + 1].coordinates);
      }
      total += route[route.length - 1].coordinates.distanceToKm(storeOrigin);
      return total;
    };

    let improved = true;
    let bestCost = roundTripCost(tour);

    while (improved) {
      improved = false;
      for (let i = 0; i < tour.length - 1; i++) {
        for (let k = i + 1; k < tour.length; k++) {
          const candidate = [
            ...tour.slice(0, i),
            ...tour.slice(i, k + 1).reverse(),
            ...tour.slice(k + 1),
          ];
          const candidateCost = roundTripCost(candidate);
          if (candidateCost + 1e-6 < bestCost) {
            tour.splice(0, tour.length, ...candidate);
            bestCost = candidateCost;
            improved = true;
          }
        }
      }
    }

    return [...tour.map((w) => w.id), ...withoutCoords.map((w) => w.id)];
  }
}
