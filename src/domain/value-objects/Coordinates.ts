export class Coordinates {
  private constructor(
    public readonly latitude: number,
    public readonly longitude: number
  ) {}

  static create(latitude: number, longitude: number): Coordinates {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new Error("Latitude inválida. Deve estar entre -90 e 90.");
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error("Longitude inválida. Deve estar entre -180 e 180.");
    }
    return new Coordinates(latitude, longitude);
  }

  distanceToKm(other: Coordinates): number {
    const R = 6371; // Raio médio da Terra em km
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(other.latitude - this.latitude);
    const dLon = toRad(other.longitude - this.longitude);
    const lat1 = toRad(this.latitude);
    const lat2 = toRad(other.latitude);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  toTuple(): [number, number] {
    return [this.latitude, this.longitude];
  }
}
