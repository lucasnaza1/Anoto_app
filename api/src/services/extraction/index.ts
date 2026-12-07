import { env } from "../../env.js";
import { geminiExtractionProvider } from "./gemini.js";
import { mockExtractionProvider } from "./mock.js";
import type { ExtractionProvider } from "./types.js";

/**
 * Resolve o provider de extração configurado. A rota recebe apenas o
 * contrato `ExtractionProvider`, sem saber qual IA está por trás.
 */
export function getExtractionProvider(): ExtractionProvider {
  switch (env.extractionProvider) {
    case "gemini":
      return geminiExtractionProvider;
    case "mock":
      return mockExtractionProvider;
    default:
      throw new Error(
        `Provider de extração desconhecido: ${env.extractionProvider}`,
      );
  }
}
