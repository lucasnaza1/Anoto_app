import { env } from "../../env.js";
import type { ExtractionProvider } from "./types.js";
import { ExtractionConfigError } from "./types.js";
import {
  PROMPT,
  modelOutputSchema,
  parseJson,
  toDraft,
} from "./shared.js";

/** Esquema de resposta no formato JSON Schema (modo estrito). */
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

interface VisionExtractorOptions {
  name: string;
  apiKey: string;
  /** Base da API, sem barra final (ex.: "https://openrouter.ai/api/v1"). */
  baseUrl: string;
  model: string;
}

/**
 * Cria um extrator multimodal sobre a API Chat Completions, o protocolo
 * compartilhado por OpenRouter e OpenAI: a imagem vai como data URL e a
 * resposta volta em JSON estruturado. Nenhuma chave sai do servidor.
 */
function createVisionExtractor({
  name,
  apiKey,
  baseUrl,
  model,
}: VisionExtractorOptions): ExtractionProvider {
  return {
    name,
    async extract(input) {
      if (!apiKey) {
        throw new ExtractionConfigError(
          "Serviço de IA não configurado no servidor.",
        );
      }

      const dataUrl = `data:${input.mimeType};base64,${input.data.toString("base64")}`;

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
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
        throw new Error(
          `${name} respondeu ${res.status}: ${detail.slice(0, 200)}`,
        );
      }

      const json = (await res.json()) as OpenAiChatResponse;
      const text = json.choices?.[0]?.message?.content ?? "";

      const parsed = modelOutputSchema.parse(parseJson(text));
      return parsed.items.map(toDraft);
    },
  };
}

/** Leitura de cardápio via OpenRouter (modelos de vários provedores). */
export const openrouterExtractionProvider = createVisionExtractor({
  name: `openrouter:${env.openrouterModel}`,
  apiKey: env.openrouterApiKey,
  baseUrl: env.openrouterBaseUrl,
  model: env.openrouterModel,
});

/** Leitura de cardápio via API da OpenAI. */
export const openaiExtractionProvider = createVisionExtractor({
  name: `openai:${env.openaiModel}`,
  apiKey: env.openaiApiKey,
  baseUrl: "https://api.openai.com/v1",
  model: env.openaiModel,
});
