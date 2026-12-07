import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { DeliveryStop } from "../../domain/entities/DeliveryStop";
import { INotificationGateway } from "../../domain/repositories/IDeviceGateways";

const CHANNEL_ID = "roatsync-active-delivery";
const ACTIVE_NOTIFICATION_ID = "roatsync-current-stop";

let handlerConfigured = false;

function ensureForegroundNotificationHandler() {
  if (handlerConfigured || Platform.OS === "web") return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  handlerConfigured = true;
}

/**
 * Resumo fixo no topo do celular durante o uso do GPS externo (SPEC 2 e 4.4.2):
 * Dispara notificação prioritária e persistente contendo status de pagamento (PAGO vs COBRAR + troco),
 * endereço e lista de itens do pedido ativo.
 */
export class ExpoNotificationGateway implements INotificationGateway {
  private channelReady = false;

  private async ensurePermissionsAndChannel(): Promise<boolean> {
    if (Platform.OS === "web") return false;
    ensureForegroundNotificationHandler();

    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted;
    if (!granted && existing.canAskAgain) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }
    if (!granted) return false;

    if (Platform.OS === "android" && !this.channelReady) {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Resumo da Entrega Ativa",
        description: "Mantém o status de pagamento e itens visíveis no topo durante o GPS",
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: "#F59E0B",
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        enableVibrate: false,
      });
      this.channelReady = true;
    }

    return true;
  }

  async showActiveDeliverySummary(params: {
    progressLabel: string;
    stop: DeliveryStop;
  }): Promise<void> {
    const ready = await this.ensurePermissionsAndChannel();
    if (!ready) return;

    const { progressLabel, stop } = params;

    await Notifications.dismissNotificationAsync(ACTIVE_NOTIFICATION_ID).catch(() => undefined);

    const statusIcon = stop.isStoreReturn
      ? "🏪"
      : stop.payment.isPaid
        ? "✅"
        : "💰";

    const title = stop.isStoreReturn
      ? `🏪 Retorno à Loja • Divino Sabor`
      : `${statusIcon} ${progressLabel} • ${stop.payment.badgeLabel}`;

    const lines: string[] = [`📍 ${stop.address.fullDisplay}`];
    if (!stop.isStoreReturn && !stop.payment.isPaid) {
      lines.push(`💵 ${stop.payment.detailLabel}`);
    }
    lines.push(`🍕 ${stop.itemsSummary.join(" • ")}`);
    if (stop.notes && !stop.isStoreReturn) {
      lines.push(`📝 Obs: ${stop.notes}`);
    }

    await Notifications.scheduleNotificationAsync({
      identifier: ACTIVE_NOTIFICATION_ID,
      content: {
        title,
        body: lines.join("\n"),
        sticky: true,
        autoDismiss: false,
        color: "#F59E0B",
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  }

  async dismissActiveDeliverySummary(): Promise<void> {
    if (Platform.OS === "web") return;
    await Notifications.dismissNotificationAsync(ACTIVE_NOTIFICATION_ID).catch(() => undefined);
  }
}
