import { IGeocodingGateway } from "../../domain/repositories/IRoutingGateways";
import { Coordinates } from "../../domain/value-objects/Coordinates";
import { DeliveryAddress } from "../../domain/value-objects/DeliveryAddress";
import { getSqliteDb } from "../db/sqliteClient";

interface CacheRow {
  latitude: number;
  longitude: number;
}

interface NominatimItem {
  lat: string;
  lon: string;
  display_name?: string;
}

// Bounding box ampliada de Varginha - MG para priorizar resultados locais no Nominatim
const VARGINHA_VIEWBOX = "-45.52,-21.48,-45.35,-21.63";

function expandBrazilianAbbreviations(text: string): string {
  return text
    .replace(/\bR\.\s*/gi, "Rua ")
    .replace(/\bAv\.\s*/gi, "Avenida ")
    .replace(/\bJd\.\s*/gi, "Jardim ")
    .replace(/\bPç\.\s*/gi, "Praça ")
    .replace(/\bTv\.\s*/gi, "Travessa ")
    .replace(/\bAl\.\s*/gi, "Alameda ");
}

export class NominatimGeocodingGateway implements IGeocodingGateway {
  private async queryNominatim(q: string): Promise<Coordinates | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);

    try {
      const url =
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br` +
        `&viewbox=${encodeURIComponent(VARGINHA_VIEWBOX)}&bounded=0` +
        `&q=${encodeURIComponent(q)}`;

      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "Accept-Language": "pt-BR,pt;q=0.9",
          "User-Agent": "RotaSync/1.0 (DivinoSabor-Varginha-MG; gratuito)",
        },
        signal: controller.signal,
      });

      if (!response.ok) return null;
      const results = (await response.json()) as NominatimItem[];
      if (!Array.isArray(results) || results.length === 0) return null;

      const lat = Number.parseFloat(results[0].lat);
      const lon = Number.parseFloat(results[0].lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

      return Coordinates.create(lat, lon);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async geocode(address: DeliveryAddress): Promise<Coordinates | null> {
    const normalizedQuery = expandBrazilianAbbreviations(address.geocodingQuery);
    const cacheKey = normalizedQuery.toLowerCase().trim();

    try {
      const db = await getSqliteDb();
      const cached = await db.getFirstAsync<CacheRow>(
        `SELECT latitude, longitude FROM geocoding_cache WHERE query_key = ? LIMIT 1`,
        [cacheKey]
      );
      if (cached) {
        return Coordinates.create(cached.latitude, cached.longitude);
      }

      // Tentativa 1: Endereço completo + bairro + Varginha - MG
      let coords = await this.queryNominatim(normalizedQuery);

      // Tentativa 2 (Fallback resiliente): Se o bairro veio escrito diferente da base do OSM,
      // busca apenas "Logradouro, Número, Varginha - MG, Brasil"
      if (!coords && address.raw.includes("-")) {
        const streetOnly = expandBrazilianAbbreviations(address.raw.split("-")[0].trim());
        if (streetOnly.length >= 4) {
          coords = await this.queryNominatim(`${streetOnly}, Varginha - MG, Brasil`);
        }
      }

      if (coords) {
        await db.runAsync(
          `INSERT OR REPLACE INTO geocoding_cache (query_key, latitude, longitude, updated_at)
           VALUES (?, ?, ?, ?)`,
          [cacheKey, coords.latitude, coords.longitude, new Date().toISOString()]
        );
      }

      return coords;
    } catch {
      return null;
    }
  }
}
