import { PaymentInfo, PaymentMethodType } from "../value-objects/PaymentInfo";

export interface ParsedReceiptData {
  orderNumber: string;
  customerName: string;
  addressRaw: string;
  complement: string;
  items: string[];
  notes: string;
  payment: PaymentInfo;
}

function parseBrlToCents(raw: string): number | null {
  const match = raw.match(/(?:R\$\s*)?(\d{1,4}(?:[.,]\d{3})*[.,]\d{2})/i);
  if (!match) return null;
  const normalized = match[1].replace(/\.(?=\d{3})/g, "").replace(",", ".");
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null;
}

export class ThermalReceiptParser {
  static parse(rawText: string, ignoreBaseAddressRaw?: string): ParsedReceiptData {
    const lines = rawText
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) => line.length > 0 && !/^[-=_*]{3,}$/.test(line));

    const normalizedBaseHint = (ignoreBaseAddressRaw ?? "")
      .toLowerCase()
      .split(",")[0]
      ?.trim();

    let orderNumber = "";
    let customerName = "";
    let addressRaw = "";
    let complement = "";
    const items: string[] = [];
    const notesList: string[] = [];

    let totalCents: number | null = null;
    let changeForCents: number | null = null;
    let explicitPaid = false;
    let explicitUnpaid = false;
    let detectedMethod: Exclude<PaymentMethodType, "ONLINE"> = "OTHER";

    const fullText = lines.join("\n");

    // 1. Detectar número do pedido
    const orderMatch = fullText.match(/(?:pedido|ped|comanda|venda|cupom)\s*[#nº°:]*\s*(\d{1,6})/i);
    if (orderMatch) {
      orderNumber = orderMatch[1];
    }

    // 2. Detectar status de pagamento e valores
    if (
      /\b(pago\s+online|j[aá]\s+pago|pago\s+via\s+pix|pix\s+pago|ifood\s+pago|pagamento\s*:\s*pago|status\s*:\s*pago|pedido\s+pago)\b/i.test(
        fullText
      ) &&
      !/\b(n[aã]o\s+pago|cobrar|receber\s+na\s+entrega)\b/i.test(fullText)
    ) {
      explicitPaid = true;
    }

    if (
      /\b(cobrar|receber|pagar\s+na\s+entrega|pagamento\s+na\s+entrega|levar\s+maquininha|troco\s+para|troco\s+p\/|a\s+receber|n[aã]o\s+pago)\b/i.test(
        fullText
      )
    ) {
      explicitUnpaid = true;
    }

    if (/\b(dinheiro|esp[eé]cie|troco\s+para|troco\s+p\/)\b/i.test(fullText)) {
      detectedMethod = "CASH";
    } else if (/\b(cart[aã]o|cr[eé]dito|d[eé]bito|maquininha|master|visa|elo)\b/i.test(fullText)) {
      detectedMethod = "CARD";
    } else if (/\b(pix\s+na\s+entrega|cobrar\s+pix|pix\s+presencial|pix\s+motoboy)\b/i.test(fullText)) {
      detectedMethod = "PIX_ON_DELIVERY";
    }

    for (const line of lines) {
      // Cliente
      if (!customerName && /^(?:cliente|nome|destinat[aá]rio)\s*[:\-]\s*(.+)/i.test(line)) {
        const m = line.match(/^(?:cliente|nome|destinat[aá]rio)\s*[:\-]\s*(.+)/i);
        if (m) customerName = m[1].trim();
        continue;
      }

      // Endereço explícito
      if (!addressRaw && /^(?:end(?:ere[cç]o)?|entrega|local)\s*[:\-]\s*(.+)/i.test(line)) {
        const m = line.match(/^(?:end(?:ere[cç]o)?|entrega|local)\s*[:\-]\s*(.+)/i);
        if (m) addressRaw = m[1].trim();
        continue;
      }

      // Endereço começando direto com logradouro (ignorando endereço base da própria empresa se estiver no cabeçalho)
      if (
        !addressRaw &&
        /^(?:rua|r\.|av\.|avenida|travessa|alameda|pra[cç]a|estrada|rodovia)\s+.+\d+/i.test(line) &&
        !(normalizedBaseHint && normalizedBaseHint.length >= 5 && line.toLowerCase().includes(normalizedBaseHint))
      ) {
        addressRaw = line;
        continue;
      }

      // Bairro separado na linha seguinte ao endereço
      if (addressRaw && !addressRaw.includes("-") && /^(?:bairro|jd\.?|jardim|vila)\s*[:\-]?\s*(.+)/i.test(line)) {
        const m = line.match(/^(?:bairro|jd\.?|jardim|vila)\s*[:\-]?\s*(.+)/i);
        if (m) addressRaw = `${addressRaw} - ${m[1].trim()}`;
        continue;
      }

      // Complemento / Referência
      if (/^(?:comp(?:lemento)?|ref(?:er[eê]ncia)?|apto|bloco)\s*[:\-]\s*(.+)/i.test(line)) {
        const m = line.match(/^(?:comp(?:lemento)?|ref(?:er[eê]ncia)?|apto|bloco)\s*[:\-]\s*(.+)/i);
        if (m) complement = complement ? `${complement} • ${m[1].trim()}` : m[1].trim();
        continue;
      }

      // Total
      if (/^(?:total|valor\s+total|total\s+a\s+pagar|a\s+cobrar|valor)\b/i.test(line)) {
        const cents = parseBrlToCents(line);
        if (cents) totalCents = cents;
        continue;
      }

      // Troco
      if (/\b(?:troco\s+para|troco\s+p\/|levar\s+troco)\b/i.test(line)) {
        const cents = parseBrlToCents(line);
        if (cents) {
          changeForCents = cents;
          detectedMethod = "CASH";
          explicitUnpaid = true;
        }
        continue;
      }

      // Observação isolada
      if (/^(?:obs(?:erva[cç][aã]o)?)\s*[:\-]\s*(.+)/i.test(line)) {
        const m = line.match(/^(?:obs(?:erva[cç][aã]o)?)\s*[:\-]\s*(.+)/i);
        if (m) notesList.push(m[1].trim());
        continue;
      }

      // Itens de pedido (ex.: "1x Pizza...", "2 X-Bacon", "1 UN Coca-Cola", "1/2 Calabresa")
      if (
        /^(?:\d+\s*[xX]|\d+\s*(?:un|und)\b|\d+\/\d+|\d+\s+[A-Za-zÀ-ÿ])/i.test(line) &&
        !/^(?:pedido|tel|fone|cep|cnpj|cpf|data|hora|total|subtotal|taxa|entrega|troco|pag)/i.test(line)
      ) {
        // Limpa eventual preço no fim da linha do item para deixar leitura limpa na moto
        const cleanItem = line.replace(/\s+R\$\s*\d+[.,]\d{2}\s*$/i, "").trim();
        items.push(cleanItem);
      }
    }

    const isPaid = explicitPaid && !explicitUnpaid;
    const payment = isPaid
      ? PaymentInfo.paid()
      : PaymentInfo.chargeOnDelivery({
          method: detectedMethod === "OTHER" && changeForCents ? "CASH" : detectedMethod,
          amountCents: totalCents,
          changeForCents,
        });

    return {
      orderNumber,
      customerName,
      addressRaw,
      complement,
      items,
      notes: notesList.join(" | "),
      payment,
    };
  }
}
