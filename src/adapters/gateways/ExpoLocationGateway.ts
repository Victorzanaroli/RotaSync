import * as Location from "expo-location";
import { Platform } from "react-native";
import { ILocationGateway } from "../../domain/repositories/IDeviceGateways";
import { Coordinates } from "../../domain/value-objects/Coordinates";

/**
 * Fluxo seguro de GPS em tempo real (agent-mobile.md Passo 6 Módulo B):
 * Verifica serviço habilitado, pede permissão em foreground, descarta pontos com
 * precisão ruim (> 80m) e garante cleanup (sub.remove()) para não drenar bateria.
 */
export class ExpoLocationGateway implements ILocationGateway {
  private async requestAccess(): Promise<boolean> {
    if (Platform.OS === "web") return false;
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) return false;

      const { status } = await Location.requestForegroundPermissionsAsync();
      return status === "granted";
    } catch {
      return false;
    }
  }

  async getCurrentPosition(): Promise<Coordinates | null> {
    const granted = await this.requestAccess();
    if (!granted) return null;

    try {
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown && (lastKnown.coords.accuracy ?? 30) <= 80) {
        return Coordinates.create(lastKnown.coords.latitude, lastKnown.coords.longitude);
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return Coordinates.create(current.coords.latitude, current.coords.longitude);
    } catch {
      return null;
    }
  }

  async watchPosition(onUpdate: (coords: Coordinates) => void): Promise<() => void> {
    const granted = await this.requestAccess();
    if (!granted) {
      return () => undefined;
    }

    try {
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 10,
          timeInterval: 4000,
        },
        (loc) => {
          if ((loc.coords.accuracy ?? 20) <= 80) {
            onUpdate(Coordinates.create(loc.coords.latitude, loc.coords.longitude));
          }
        }
      );

      return () => {
        subscription.remove();
      };
    } catch {
      return () => undefined;
    }
  }
}
