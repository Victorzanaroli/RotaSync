import { Coordinates } from "../value-objects/Coordinates";
import { DeliveryAddress } from "../value-objects/DeliveryAddress";

export interface ReverseGeocodeResult {
  addressRaw: string;
  city: string;
  state: string;
}

export interface IGeocodingGateway {
  geocode(address: DeliveryAddress): Promise<Coordinates | null>;
  reverseGeocode?(coordinates: Coordinates): Promise<ReverseGeocodeResult | null>;
}

export interface RouteStopPoint {
  id: string;
  coordinates: Coordinates | null;
}

export interface OptimizedRouteResult {
  orderedStopIds: string[];
  polyline: [number, number][];
  totalDistanceKm: number;
  totalDurationMinutes: number;
  usedFallback: boolean;
}

export interface DirectLegResult {
  polyline: [number, number][];
  distanceKm: number;
  durationMinutes: number;
}

export interface IRouteOptimizerGateway {
  optimizeRoundTrip(
    storeOrigin: Coordinates,
    stops: RouteStopPoint[]
  ): Promise<OptimizedRouteResult>;

  calculateRouteThroughRemainingStops(
    currentPosition: Coordinates,
    remainingTargets: Coordinates[]
  ): Promise<DirectLegResult>;
}
