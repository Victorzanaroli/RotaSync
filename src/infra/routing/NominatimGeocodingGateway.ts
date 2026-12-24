import {
  IGeocodingGateway,
  ReverseGeocodeResult,
} from "../../domain/repositories/IRoutingGateways";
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

interface NominatimReverseResponse {
  display_name?: string;
  address?: {
    road?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    municipality?: string;
    state?: string;
    "ISO3166-2-lvl4"?: string;
  };
}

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
        `&q=${encodeURIComponent(q)}`;

      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "Accept-Language": "pt-BR,pt;q=0.9",
          "User-Agent": "RotaSync/2.0 (Logistica-Entregas-Brasil; gratuito)",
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

      let coords = await this.queryNominatim(normalizedQuery);

      // Fallback resiliente: se o bairro veio com grafia diferente, tenta apenas logradouro + cidade/UF
      if (!coords && address.raw.includes("-")) {
        const streetOnly = expandBrazilianAbbreviations(address.raw.split("-")[0].trim());
        const tailParts = normalizedQuery.split(",").slice(1).join(",");
        if (streetOnly.length >= 4 && tailParts.trim().length > 0) {
          coords = await this.queryNominatim(`${streetOnly}, ${tailParts.trim()}`);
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

  async reverseGeocode(coordinates: Coordinates): Promise<ReverseGeocodeResult | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);

    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1` +
        `&lat=${coordinates.latitude}&lon=${coordinates.longitude}`;

      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "Accept-Language": "pt-BR,pt;q=0.9",
          "User-Agent": "RotaSync/2.0 (Logistica-Entregas-Brasil; gratuito)",
        },
        signal: controller.signal,
      });

      if (!response.ok) return null;
      const data = (await response.json()) as NominatimReverseResponse;
      const a = data.address;
      if (!a) return null;

      const street = a.road ?? "";
      const num = a.house_number ? `, ${a.house_number}` : "";
      const bairro = a.suburb ?? a.neighbourhood ?? "";
      const city = a.city ?? a.town ?? a.municipality ?? "";
      const isoState = a["ISO3166-2-lvl4"]?.split("-")[1] ?? "";
      const state = isoState.length === 2 ? isoState.toUpperCase() : (a.state ?? "").slice(0, 2).toUpperCase();

      const addressRaw = street
        ? `${street}${num}${bairro ? ` - ${bairro}` : ""}`
        : (data.display_name ?? "").split(",").slice(0, 2).join(",");

      return {
        addressRaw: addressRaw.trim(),
        city: city.trim(),
        state,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
