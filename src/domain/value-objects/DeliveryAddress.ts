export class DeliveryAddress {
  private constructor(
    public readonly raw: string,
    public readonly complement: string,
    public readonly geocodingQuery: string
  ) {}

  static create(rawAddress: string, complement = ""): DeliveryAddress {
    const cleaned = rawAddress.replace(/\s+/g, " ").trim();
    if (cleaned.length < 4) {
      throw new Error("Endereço obrigatório. Informe rua e número.");
    }

    const cleanComplement = complement.replace(/\s+/g, " ").trim();
    const hasCity = /varginha/i.test(cleaned);
    const hasState = /\bmg\b|minas gerais/i.test(cleaned);

    // Remove complement hints like (Apto 202) from geocoding query so Nominatim finds the street accurately
    const streetForGeocode = cleaned
      .replace(/\b(apto|ap|apartamento|bloco|bl|casa|fundos|prox|próximo|ref|obs)\b.*$/i, "")
      .replace(/[-,\s]+$/, "")
      .trim();

    const baseGeocode = streetForGeocode.length >= 4 ? streetForGeocode : cleaned;
    let query = baseGeocode;
    if (!hasCity) {
      query += ", Varginha";
    }
    if (!hasState) {
      query += " - MG";
    }
    query += ", Brasil";

    return new DeliveryAddress(cleaned, cleanComplement, query);
  }

  get fullDisplay(): string {
    return this.complement ? `${this.raw} (${this.complement})` : this.raw;
  }
}
