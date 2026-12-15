import { env } from "../../env.js";
import { staticMeta } from "../../ai/gateway.js";
import type { ExtractionProvider } from "./types.js";
import { ExtractionConfigError } from "./types.js";
import {
  PROMPT,
  modelOutputSchema,
  parseJson,
  toDraft,
} from "./shared.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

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

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/**
 * Provider multimodal: envia a imagem direto ao Gemini e recebe os itens
 * em JSON estruturado. Nenhuma chave sai do servidor.
 */
export const geminiExtractionProvider: ExtractionProvider = {
  name: `gemini:${env.geminiModel}`,
  async extract(input) {
    const startedAt = Date.now();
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
    return {
      drafts: parsed.items.map(toDraft),
      meta: staticMeta("vision", env.geminiModel, "gemini", startedAt),
    };
  },
};
