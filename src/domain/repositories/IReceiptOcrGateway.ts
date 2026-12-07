import { ParsedReceiptData } from "../services/ThermalReceiptParser";

export interface OcrExtractionResult {
  parsed: ParsedReceiptData;
  rawText: string;
  provider: "gemini" | "ocr_space" | "manual_fallback";
  confidence: "high" | "medium" | "low";
}

export interface IReceiptOcrGateway {
  extractReceiptFromImage(imageUri: string): Promise<OcrExtractionResult>;
}
