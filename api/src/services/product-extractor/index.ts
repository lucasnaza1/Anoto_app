import { mockProductExtractor } from "./mock.js";
import type { ProductExtractor } from "./types.js";

/**
 * Resolve o extrator de produtos. Hoje apenas o mock; o provedor real
 * de IA será adicionado aqui sem alterar a rota.
 */
export function getProductExtractor(): ProductExtractor {
  return mockProductExtractor;
}
