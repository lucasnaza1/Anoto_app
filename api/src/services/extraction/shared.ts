import { z } from "zod";
import {
  measureUnitSchema,
  priceBasisSchema,
  type ExtractedProductDraft,
} from "../../schemas/extraction.js";

/** Instrução enviada ao modelo junto com a foto do cardápio. */
export const PROMPT = `Você recebe a foto de um cardápio, encarte, catálogo ou lista de compras.
Extraia TODOS os itens visíveis e responda apenas com o JSON pedido.
Para cada item:
- name: nome do item, limpo de preços e pontilhados;
- category: seção do cardápio (ex.: "Entradas", "Bebidas") ou null;
- price: preço em reais como número (ex.: 24.9) ou null se não houver;
- unit: "un" quando vendido por unidade, "kg" quando o preço é por quilo,
  "package" para embalagem, senão "unknown";
- priceBasis: "per_unit", "per_kg", "per_package" ou "unknown";
- packageAmount: tamanho da embalagem quando indicado (ex.: 500 para "500g"), senão null.
Nunca invente dados: use null quando o documento não sustentar o valor.`;

/** Validação do JSON devolvido pelo modelo. */
export const modelOutputSchema = z.object({
  items: z.array(
    z.object({
      name: z.string().min(1),
      category: z.string().nullable().optional(),
      price: z.number().nonnegative().nullable().optional(),
      unit: measureUnitSchema.optional(),
      priceBasis: priceBasisSchema.optional(),
      packageAmount: z.number().positive().nullable().optional(),
    }),
  ),
});

/** Remove cercas de código e converte o texto do modelo em JSON. */
export function parseJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

/** Converte um item validado do modelo no rascunho usado pelo app. */
export function toDraft(
  item: z.infer<typeof modelOutputSchema>["items"][number],
  index: number,
): ExtractedProductDraft {
  const measureUnit = item.unit ?? "un";
  const price = item.price ?? null;
  return {
    id: `ai-${index + 1}`,
    name: item.name.trim(),
    category: item.category ?? null,
    measureUnit,
    price,
    priceBasis:
      item.priceBasis ?? (measureUnit === "kg" ? "per_kg" : "per_unit"),
    packageAmount: item.packageAmount ?? null,
    suggestedListQty: null,
    confidence: {
      name: 0.9,
      category: item.category ? 0.8 : null,
      unit: 0.8,
      price: price !== null ? 0.9 : null,
    },
    source: { page: 1, text: item.name.trim() },
    reviewStatus: "pending",
  };
}
