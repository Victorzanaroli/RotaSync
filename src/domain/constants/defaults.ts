import { Coordinates } from "../value-objects/Coordinates";

export const APP_PLATFORM = {
  brandName: "RotaSync",
  tagline: "Logística Inteligente para Entregas",
  defaultCountry: "Brasil",
  // Centro geográfico de fallback apenas para renderização inicial do mapa antes de configurar a base
  fallbackMapCenter: Coordinates.create(-21.5516, -45.4308),
} as const;
