import { env } from "../../env.js";
import type { ExtractionProvider } from "./types.js";
import { ExtractionConfigError } from "./types.js";
import {
  PROMPT,
  modelOutputSchema,
  parseJson,
  toDraft,
} from "./shared.js";

const ENDPOINT = "https://api.openai.com/v1/chat/completions";

/** Esquema de resposta da OpenAI (JSON Schema, modo estrito). */
const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          category: { type: ["string", "null"] },
          price: { type: ["number", "null"] },
          unit: {
            type: "string",
            enum: ["un", "kg", "g", "l", "ml", "package", "unknown"],
          },
          priceBasis: {
            type: "string",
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
          packageAmount: { type: ["number", "null"] },
        },
        required: [
          "name",
          "category",
          "price",
          "unit",
          "priceBasis",
          "packageAmount",
        ],
      },
    },
  },
  required: ["items"],
};

interface OpenAiChatResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

/**
 * Provider multimodal: envia a imagem direto para a API da OpenAI e recebe
 * os itens em JSON estruturado. Nenhuma chave sai do servidor.
 */
export const openaiExtractionProvider: ExtractionProvider = {
  name: `openai:${env.openaiModel}`,
  async extract(input) {
    if (!env.openaiApiKey) {
      throw new ExtractionConfigError(
        "Serviço de IA não configurado no servidor.",
      );
    }

    const dataUrl = `data:${input.mimeType};base64,${input.data.toString("base64")}`;

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
        messages: [
          { role: "system", content: PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "Extraia os itens deste documento." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        temperature: 0.1,
        max_completion_tokens: 4096,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "menu_items",
            strict: true,
            schema: RESPONSE_SCHEMA,
          },
        },
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`OpenAI respondeu ${res.status}: ${detail.slice(0, 200)}`);
    }

    const json = (await res.json()) as OpenAiChatResponse;
    const text = json.choices?.[0]?.message?.content ?? "";

    const parsed = modelOutputSchema.parse(parseJson(text));
    return parsed.items.map(toDraft);
  },
};
