import type { ExtractedProductDraft } from "../../schemas/extraction.js";
import type { OcrResult } from "../ocr/types.js";

/**
 * Contrato de extração semântica: transforma o texto do OCR em
 * sugestões de produto previsíveis. Trocar o provedor de IA não afeta
 * a rota nem o modelo de revisão do frontend.
 */
export interface ProductExtractor {
  name: string;
  extractProducts(ocr: OcrResult): Promise<ExtractedProductDraft[]>;
}
