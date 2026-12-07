import { env } from "../../env.js";
import { mockOcrProvider } from "./mock.js";
import type { OcrProvider } from "./types.js";

/**
 * Resolve o provedor de OCR configurado. A rota nunca conhece detalhes
 * do fornecedor — apenas este contrato `OcrProvider`.
 */
export function getOcrProvider(): OcrProvider {
  switch (env.ocrProvider) {
    case "mock":
      return mockOcrProvider;
    default:
      throw new Error(`OCR provider desconhecido: ${env.ocrProvider}`);
  }
}
