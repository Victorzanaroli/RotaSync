import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { GpsAppPreference } from "../../domain/entities/Courier";
import {
  INavigationLinkerGateway,
  OpenExternalGpsParams,
} from "../../domain/repositories/IDeviceGateways";

/**
 * Integração gratuita por Deep Linking nativo (SPEC 2, 4.4.2 e 5):
 * Abre a navegação curva-a-curva em 1 toque no Google Maps ou Waze já com o destino preenchido.
 * Possui fallback por texto (caso Nominatim não encontre coordenadas) e fallback universal HTTPS
 * caso o Waze ou Google Maps não esteja instalado no aparelho.
 */
export class ExpoNavigationLinkerGateway implements INavigationLinkerGateway {
  async openTurnByTurnNavigation(params: OpenExternalGpsParams): Promise<{
    openedApp: GpsAppPreference;
    usedWebFallback: boolean;
  }> {
    const { app, coordinates, addressQuery } = params;
    const encodedAddress = encodeURIComponent(addressQuery);

    if (app === "waze") {
      const nativeWazeUrl = coordinates
        ? `waze://?ll=${coordinates.latitude},${coordinates.longitude}&navigate=yes`
        : `waze://?q=${encodedAddress}&navigate=yes`;

      const webWazeUrl = coordinates
        ? `https://waze.com/ul?ll=${coordinates.latitude},${coordinates.longitude}&navigate=yes`
        : `https://waze.com/ul?q=${encodedAddress}&navigate=yes`;

      try {
        const canOpenNative = await Linking.canOpenURL("waze://");
        if (canOpenNative) {
          await Linking.openURL(nativeWazeUrl);
          return { openedApp: "waze", usedWebFallback: false };
        }
      } catch {
        // Segue para fallback universal
      }

      await Linking.openURL(webWazeUrl);
      return { openedApp: "waze", usedWebFallback: true };
    }

    // Google Maps (padrão)
    const destinationParam = coordinates
      ? `${coordinates.latitude},${coordinates.longitude}`
      : encodedAddress;

    if (Platform.OS === "android") {
      const androidTurnByTurnUrl = `google.navigation:q=${destinationParam}&mode=d`;
      try {
        const canOpenNav = await Linking.canOpenURL(androidTurnByTurnUrl);
        if (canOpenNav) {
          await Linking.openURL(androidTurnByTurnUrl);
          return { openedApp: "google_maps", usedWebFallback: false };
        }
      } catch {
        // Fallback universal abaixo
      }
    } else if (Platform.OS === "ios") {
      const iosMapsUrl = `comgooglemaps://?daddr=${destinationParam}&directionsmode=driving`;
      try {
        const canOpenIos = await Linking.canOpenURL("comgooglemaps://");
        if (canOpenIos) {
          await Linking.openURL(iosMapsUrl);
          return { openedApp: "google_maps", usedWebFallback: false };
        }
      } catch {
        // Fallback universal abaixo
      }
    }

    const universalGoogleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destinationParam}&travelmode=driving`;
    await Linking.openURL(universalGoogleMapsUrl);
    return { openedApp: "google_maps", usedWebFallback: true };
  }
}
