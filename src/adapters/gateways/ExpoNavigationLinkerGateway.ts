import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { GpsAppPreference } from "../../domain/entities/Courier";
import {
  INavigationLinkerGateway,
  OpenExternalGpsParams,
} from "../../domain/repositories/IDeviceGateways";
import { Coordinates } from "../../domain/value-objects/Coordinates";

export interface NavigationUrls {
  native: string | null;
  universal: string;
}

/**
 * Monta os links de navegação já no modo MOTO:
 * - Google Maps Android: intent `google.navigation` com `mode=l` (duas rodas / moto).
 * - Google Maps universal (iOS ou fallback): `travelmode=two-wheeler`.
 * - Waze: o deep link não aceita tipo de veículo; o Waze usa o veículo salvo
 *   nas configurações do próprio app (Configurações > Navegação > Tipo de veículo > Moto).
 */
export function buildNavigationUrls(
  app: GpsAppPreference,
  platformOS: string,
  coordinates: Coordinates | null,
  addressQuery: string
): NavigationUrls {
  const encodedAddress = encodeURIComponent(addressQuery);
  const destination = coordinates
    ? `${coordinates.latitude},${coordinates.longitude}`
    : encodedAddress;

  if (app === "waze") {
    const query = coordinates
      ? `ll=${coordinates.latitude},${coordinates.longitude}`
      : `q=${encodedAddress}`;
    return {
      native: `waze://?${query}&navigate=yes`,
      universal: `https://waze.com/ul?${query}&navigate=yes`,
    };
  }

  const universal = `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=two-wheeler&dir_action=navigate`;

  if (platformOS === "android") {
    return {
      native: `google.navigation:q=${destination}&mode=l`,
      universal,
    };
  }

  // iOS: o esquema comgooglemaps:// não suporta modo moto, então usamos o link universal
  return { native: null, universal };
}

/**
 * Abre a navegação curva-a-curva em 1 toque (sem digitar nada).
 * Não usa canOpenURL: no Android 11+ ele costuma retornar false por visibilidade de pacotes,
 * o que fazia o app cair no link web (modo carro). Tenta o link nativo direto e,
 * se o app não estiver instalado, abre o link universal.
 */
export class ExpoNavigationLinkerGateway implements INavigationLinkerGateway {
  constructor(
    private readonly platformOS: string = Platform.OS,
    private readonly openUrl: (url: string) => Promise<unknown> = (url) =>
      Linking.openURL(url)
  ) {}

  async openTurnByTurnNavigation(params: OpenExternalGpsParams): Promise<{
    openedApp: GpsAppPreference;
    usedWebFallback: boolean;
  }> {
    const urls = buildNavigationUrls(
      params.app,
      this.platformOS,
      params.coordinates,
      params.addressQuery
    );

    if (urls.native) {
      try {
        await this.openUrl(urls.native);
        return { openedApp: params.app, usedWebFallback: false };
      } catch {
        // App não instalado: segue para o link universal
      }
    }

    await this.openUrl(urls.universal);
    return { openedApp: params.app, usedWebFallback: urls.native !== null };
  }
}
