import * as ImageManipulator from "expo-image-manipulator";
import {
  IReceiptOcrGateway,
  OcrExtractionResult,
} from "../../domain/repositories/IReceiptOcrGateway";
import { ThermalReceiptParser } from "../../domain/services/ThermalReceiptParser";
import { PaymentInfo, PaymentMethodType } from "../../domain/value-objects/PaymentInfo";

interface GeminiStructuredReceipt {
  orderNumber?: string;
  customerName?: string;
  addressRaw?: string;
  complement?: string;
  items?: string[];
  notes?: string;
  isPaid?: boolean;
  paymentMethod?: "CASH" | "CARD" | "PIX_ON_DELIVERY" | "ONLINE" | "OTHER";
  amountCents?: number | null;
  changeForCents?: number | null;
}

/**
 * Gateway gratuito de leitura de notinhas (SPEC 4.2):
 * 1. Comprime a foto para ~200KB (compatível com Expo Go e rápido no 4G/chuva).
 * 2. Se EXPO_PUBLIC_GEMINI_API_KEY estiver definida (Google AI Studio Free Tier), extrai JSON estruturado direto da foto.
 * 3. Caso contrário, usa OCR.space Free API (EXPO_PUBLIC_OCR_SPACE_API_KEY ou chave pública gratuita) + ThermalReceiptParser.
 * 4. Se não houver internet no momento da foto, retorna rascunho editável mantendo a foto anexada sem travar o fluxo!
 */
export class FreeReceiptOcrGateway implements IReceiptOcrGateway {
  private async compressToBase64(imageUri: string): Promise<string> {
    const manipulated = await ImageManipulator.manipulateAsync(
      imageUri,
      [{ resize: { width: 1100 } }],
      {
        compress: 0.72,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );
    if (!manipulated.base64) {
      throw new Error("Falha ao processar imagem da notinha.");
    }
    return manipulated.base64;
  }

  private async tryGeminiFreeVision(base64Jpeg: string): Promise<OcrExtractionResult | null> {
    const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim();
    if (!apiKey) return null;

    const prompt = `Você é um leitor especialista em notinhas térmicas de delivery da pizzaria e lanchonete Divino Sabor (Varginha - MG).
Extraia os dados da foto da notinha e retorne APENAS um JSON válido com as chaves:
- "orderNumber": string (número do pedido, se houver)
- "customerName": string (nome do cliente, se houver)
- "addressRaw": string (rua, número e bairro de entrega; NÃO use o endereço da própria loja Rua Noruega 310)
- "complement": string (apto, bloco, referência)
- "items": string[] (lista detalhada de pizzas, sabores, bordas, lanches, refrigerantes e observações de preparo)
- "notes": string (observações gerais de entrega)
- "isPaid": boolean (true SE já estiver pago online/Pix pago/iFood pago; false SE precisar cobrar na entrega)
- "paymentMethod": "CASH" | "CARD" | "PIX_ON_DELIVERY" | "ONLINE" | "OTHER"
- "amountCents": number | null (valor total em centavos, ex: R$ 65,50 = 6550)
- "changeForCents": number | null (valor para troco em centavos, ex: Troco p/ R$ 100,00 = 10000)`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: "image/jpeg",
                      data: base64Jpeg,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.1,
            },
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) return null;
      const payload = await response.json();
      const rawJsonText: string | undefined =
        payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawJsonText) return null;

      const data = JSON.parse(rawJsonText) as GeminiStructuredReceipt;
      const isPaid = Boolean(data.isPaid);
      const rawMethod = (data.paymentMethod ?? "OTHER") as PaymentMethodType;
      const chargeMethod: Exclude<PaymentMethodType, "ONLINE"> =
        rawMethod === "ONLINE" ? "OTHER" : rawMethod;

      const payment = isPaid
        ? PaymentInfo.paid()
        : PaymentInfo.chargeOnDelivery({
            method: chargeMethod,
            amountCents: data.amountCents ?? null,
            changeForCents: data.changeForCents ?? null,
          });

      return {
        parsed: {
          orderNumber: (data.orderNumber ?? "").trim(),
          customerName: (data.customerName ?? "").trim(),
          addressRaw: (data.addressRaw ?? "").trim(),
          complement: (data.complement ?? "").trim(),
          items: Array.isArray(data.items) && data.items.length > 0 ? data.items : [],
          notes: (data.notes ?? "").trim(),
          payment,
        },
        rawText: rawJsonText,
        provider: "gemini",
        confidence: data.addressRaw ? "high" : "medium",
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryOcrSpaceFree(base64Jpeg: string): Promise<OcrExtractionResult | null> {
    const apiKey = process.env.EXPO_PUBLIC_OCR_SPACE_API_KEY?.trim() || "helloworld";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);

    try {
      const formBody = new URLSearchParams();
      formBody.append("apikey", apiKey);
      formBody.append("base64Image", `data:image/jpeg;base64,${base64Jpeg}`);
      formBody.append("language", "por");
      formBody.append("isOverlayRequired", "false");
      formBody.append("isTable", "true");
      formBody.append("scale", "true");
      formBody.append("OCREngine", "2");

      const response = await fetch("https://api.ocr.space/parse/image", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody.toString(),
        signal: controller.signal,
      });

      if (!response.ok) return null;
      const result = await response.json();
      const parsedText: string =
        result?.ParsedResults?.[0]?.ParsedText?.trim() ?? "";

      if (!parsedText) return null;

      const parsed = ThermalReceiptParser.parse(parsedText);
      return {
        parsed,
        rawText: parsedText,
        provider: "ocr_space",
        confidence: parsed.addressRaw ? "medium" : "low",
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async extractReceiptFromImage(imageUri: string): Promise<OcrExtractionResult> {
    try {
      const base64Jpeg = await this.compressToBase64(imageUri);

      const geminiResult = await this.tryGeminiFreeVision(base64Jpeg);
      if (geminiResult) return geminiResult;

      const ocrSpaceResult = await this.tryOcrSpaceFree(base64Jpeg);
      if (ocrSpaceResult) return ocrSpaceResult;
    } catch {
      // Cai para fallback manual mantendo a foto anexada
    }

    return {
      parsed: {
        orderNumber: "",
        customerName: "",
        addressRaw: "",
        complement: "",
        items: [],
        notes: "",
        payment: PaymentInfo.chargeOnDelivery({ method: "CARD" }),
      },
      rawText: "",
      provider: "manual_fallback",
      confidence: "low",
    };
  }
}
