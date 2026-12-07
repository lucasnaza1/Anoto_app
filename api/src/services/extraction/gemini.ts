import { z } from "zod";
import { env } from "../../env.js";
import {
  measureUnitSchema,
  priceBasisSchema,
  type ExtractedProductDraft,
} from "../../schemas/extraction.js";
import type { ExtractionProvider } from "./types.js";
import { ExtractionConfigError } from "./types.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Instrução enviada ao modelo junto com a foto do cardápio. */
const PROMPT = `Você recebe a foto de um cardápio, encarte, catálogo ou lista de compras.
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

/** Esquema de resposta do Gemini (subset OpenAPI). */
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          category: { type: "STRING", nullable: true },
          price: { type: "NUMBER", nullable: true },
          unit: {
            type: "STRING",
            enum: ["un", "kg", "g", "l", "ml", "package", "unknown"],
          },
          priceBasis: {
            type: "STRING",
            enum: [
              "per_unit",
              "per_kg",
              "per_g",
              "per_liter",
              "per_package",
              "total",
              "unknown",
            ],
          },
          packageAmount: { type: "NUMBER", nullable: true },
        },
        required: ["name"],
      },
    },
  },
  required: ["items"],
};

/** Validação do JSON devolvido pelo modelo. */
const modelOutputSchema = z.object({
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

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/** Remove cercas de código e converte o texto do modelo em JSON. */
function parseJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

function toDraft(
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

/**
 * Provider multimodal: envia a imagem direto ao Gemini e recebe os itens
 * em JSON estruturado. Nenhuma chave sai do servidor.
 */
export const geminiExtractionProvider: ExtractionProvider = {
  name: `gemini:${env.geminiModel}`,
  async extract(input) {
    if (!env.geminiApiKey) {
      throw new ExtractionConfigError(
        "Serviço de IA não configurado no servidor.",
      );
    }

    const url = `${ENDPOINT}/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`;
    const body = {
      contents: [
        {
          parts: [
            { text: PROMPT },
            {
              inline_data: {
                mime_type: input.mimeType,
                data: input.data.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Gemini respondeu ${res.status}: ${detail.slice(0, 200)}`,
      );
    }

    const json = (await res.json()) as GeminiResponse;
    const text =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";

    const parsed = modelOutputSchema.parse(parseJson(text));
    return parsed.items.map(toDraft);
  },
};
