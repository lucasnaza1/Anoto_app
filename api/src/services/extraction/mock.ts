import { getOcrProvider } from "../ocr/index.js";
import { getProductExtractor } from "../product-extractor/index.js";
import type { ExtractionProvider } from "./types.js";

/**
 * Provider simulado: compõe o OCR mock com o extrator mock. Serve para
 * desenvolver e testar sem credenciais externas.
 */
export const mockExtractionProvider: ExtractionProvider = {
  name: "mock",
  async extract(input) {
    const ocr = await getOcrProvider().recognize(input);
    return getProductExtractor().extractProducts(ocr);
  },
};
