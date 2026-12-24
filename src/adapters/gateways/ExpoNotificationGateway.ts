import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { DeliveryStop } from "../../domain/entities/DeliveryStop";
import { INotificationGateway } from "../../domain/repositories/IDeviceGateways";

const CHANNEL_ID = "rotasync-active-delivery";
const ACTIVE_NOTIFICATION_ID = "rotasync-current-stop";
export const DELIVERY_NOTIFICATION_CATEGORY = "rotasync-delivery-actions";
export const RETURN_TO_APP_ACTION = "RETURN_TO_ROTASYNC";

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
 * Resumo fixo e interativo no topo do celular durante o uso do GPS externo (SPEC 2 e 4.4.2):
 * - Exibe cliente, endereço, status de pagamento (PAGO vs COBRAR + troco) e itens do pedido.
 * - Tocar na notificação ou no botão "↩️ Voltar ao RotaSync" traz o entregador
 *   diretamente de volta à tela de Entrega Ativa para confirmar a entrega!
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

    if (!this.channelReady) {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: "Resumo da Entrega Ativa",
          description:
            "Mantém os dados do pedido e o atalho de retorno ao RotaSync fixos no topo durante o GPS",
          importance: Notifications.AndroidImportance.HIGH,
          lightColor: "#10B981",
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          enableVibrate: false,
        });
      }

      await Notifications.setNotificationCategoryAsync(DELIVERY_NOTIFICATION_CATEGORY, [
        {
          identifier: RETURN_TO_APP_ACTION,
          buttonTitle: "↩️ Voltar ao RotaSync",
          options: {
            opensAppToForeground: true,
          },
        },
      ]).catch(() => undefined);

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
      ? `🏪 Retorno à Base • ${stop.customerName || "Empresa"}`
      : `${statusIcon} ${progressLabel} • ${stop.payment.badgeLabel}`;

    const lines: string[] = [];
    if (!stop.isStoreReturn && stop.customerName) {
      lines.push(`👤 ${stop.customerName}`);
    }
    lines.push(`📍 ${stop.address.fullDisplay}`);
    if (!stop.isStoreReturn && !stop.payment.isPaid) {
      lines.push(`💵 ${stop.payment.detailLabel}`);
    }
    lines.push(`🍕 ${stop.itemsSummary.join(" • ")}`);
    if (stop.notes && !stop.isStoreReturn) {
      lines.push(`📝 Obs: ${stop.notes}`);
    }
    lines.push("↩️ Toque aqui para voltar ao RotaSync e confirmar");

    await Notifications.scheduleNotificationAsync({
      identifier: ACTIVE_NOTIFICATION_ID,
      content: {
        title,
        body: lines.join("\n"),
        sticky: true,
        autoDismiss: false,
        color: "#F59E0B",
        categoryIdentifier: DELIVERY_NOTIFICATION_CATEGORY,
        data: { route: "/active-delivery", stopId: stop.id },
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
