export interface CityContext {
  city?: string;
  state?: string;
}

export class DeliveryAddress {
  private constructor(
    public readonly raw: string,
    public readonly complement: string,
    public readonly geocodingQuery: string
  ) {}

  static create(
    rawAddress: string,
    complement = "",
    cityContext?: CityContext
  ): DeliveryAddress {
    const cleaned = rawAddress.replace(/\s+/g, " ").trim();
    if (cleaned.length < 4) {
      throw new Error("Endereço obrigatório. Informe rua e número.");
    }

    const cleanComplement = complement.replace(/\s+/g, " ").trim();
    const targetCity = cityContext?.city?.trim() ?? "";
    const targetState = cityContext?.state?.trim().toUpperCase() ?? "";

    // Remove complementos (Apto, Bloco, Ref) da query de geocodificação para aumentar precisão no Nominatim
    const streetForGeocode = cleaned
      .replace(
        /\b(apto|ap|apartamento|bloco|bl|casa|fundos|prox|pr[oó]ximo|ref|obs)\b.*$/i,
        ""
      )
      .replace(/[-,\s]+$/, "")
      .trim();

    const baseGeocode = streetForGeocode.length >= 4 ? streetForGeocode : cleaned;
    let query = baseGeocode;

    if (targetCity) {
      const escapedCity = targetCity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const hasCity = new RegExp(escapedCity, "i").test(cleaned);
      if (!hasCity) {
        query += `, ${targetCity}`;
      }
    }

    if (targetState) {
      const escapedState = targetState.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const hasState = new RegExp(`\\b${escapedState}\\b`, "i").test(cleaned);
      if (!hasState) {
        query += ` - ${targetState}`;
      }
    }

    if (!/\bbrasil\b/i.test(query)) {
      query += ", Brasil";
    }

    return new DeliveryAddress(cleaned, cleanComplement, query);
  }

  get fullDisplay(): string {
    return this.complement ? `${this.raw} (${this.complement})` : this.raw;
  }
}
