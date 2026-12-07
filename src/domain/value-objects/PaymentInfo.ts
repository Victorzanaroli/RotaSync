export type PaymentMethodType = "CASH" | "CARD" | "PIX_ON_DELIVERY" | "ONLINE" | "OTHER";

export interface ChargePaymentParams {
  method: Exclude<PaymentMethodType, "ONLINE">;
  amountCents?: number | null;
  changeForCents?: number | null;
}

const METHOD_LABELS: Record<PaymentMethodType, string> = {
  CASH: "Dinheiro",
  CARD: "Cartão",
  PIX_ON_DELIVERY: "Pix na Entrega",
  ONLINE: "Pago Online",
  OTHER: "A Combinar",
};

export function formatBrlCents(cents: number): string {
  const reais = (cents / 100).toFixed(2).replace(".", ",");
  return `R$ ${reais}`;
}

export class PaymentInfo {
  private constructor(
    public readonly isPaid: boolean,
    public readonly method: PaymentMethodType,
    public readonly amountCents: number | null,
    public readonly changeForCents: number | null
  ) {}

  static paid(): PaymentInfo {
    return new PaymentInfo(true, "ONLINE", null, null);
  }

  static chargeOnDelivery(params: ChargePaymentParams): PaymentInfo {
    const amount =
      typeof params.amountCents === "number" && params.amountCents > 0
        ? Math.round(params.amountCents)
        : null;
    const changeFor =
      typeof params.changeForCents === "number" && params.changeForCents > 0
        ? Math.round(params.changeForCents)
        : null;

    return new PaymentInfo(false, params.method, amount, changeFor);
  }

  get methodLabel(): string {
    return METHOD_LABELS[this.method];
  }

  /**
   * Regra estrita SPEC 4.2.3:
   * - Se JÁ ESTIVER PAGO: exibir apenas "PAGO" (sem necessidade de mostrar o valor).
   * - Se NÃO ESTIVER PAGO: destacar COBRAR + forma + valor.
   */
  get badgeLabel(): string {
    if (this.isPaid) {
      return "PAGO";
    }
    const methodText = this.methodLabel;
    if (this.amountCents) {
      return `COBRAR • ${methodText} • ${formatBrlCents(this.amountCents)}`;
    }
    return `COBRAR • ${methodText}`;
  }

  get detailLabel(): string {
    if (this.isPaid) {
      return "Pedido já está pago";
    }
    const parts: string[] = [`Cobrar no ${this.methodLabel}`];
    if (this.amountCents) {
      parts.push(formatBrlCents(this.amountCents));
    }
    if (this.method === "CASH" && this.changeForCents) {
      const changeReturn =
        this.amountCents && this.changeForCents > this.amountCents
          ? ` — Levar ${formatBrlCents(this.changeForCents - this.amountCents)} de troco`
          : "";
      parts.push(`(Troco p/ ${formatBrlCents(this.changeForCents)}${changeReturn})`);
    }
    return parts.join(" • ");
  }
}
