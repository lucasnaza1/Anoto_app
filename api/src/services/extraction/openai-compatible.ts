import { env } from "../../env.js";
import { createOpenAiCompatibleClient } from "../../ai/client.js";
import { runTask } from "../../ai/gateway.js";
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

interface VisionExtractorOptions {
  name: string;
  provider: string;
  apiKey: string;
  /** Base da API, sem barra final (ex.: "https://openrouter.ai/api/v1"). */
  baseUrl: string;
  /** Modelo primário e alternativa da tarefa de visão. */
  models: { primary: string; fallback?: string };
  headers?: Record<string, string>;
}

/**
 * Cria um extrator multimodal sobre a API Chat Completions, o protocolo
 * compartilhado por OpenRouter e OpenAI: a imagem vai como data URL e a
 * resposta volta em JSON estruturado, validado pelo gateway. Nenhuma
 * chave sai do servidor.
 */
function createVisionExtractor({
  name,
  provider,
  apiKey,
  baseUrl,
  models,
  headers,
}: VisionExtractorOptions): ExtractionProvider {
  const client = createOpenAiCompatibleClient({ baseUrl, apiKey, headers });

  return {
    name,
    async extract(input) {
      if (!apiKey) {
        throw new ExtractionConfigError(
          "Serviço de IA não configurado no servidor.",
        );
      }

      const dataUrl = `data:${input.mimeType};base64,${input.data.toString("base64")}`;

      const { data, meta } = await runTask({
        task: "vision",
        provider,
        models,
        client,
        timeoutMs: 45_000,
        buildRequest: () => ({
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
          maxTokens: 4096,
          responseSchema: { name: "menu_items", schema: RESPONSE_SCHEMA },
        }),
        parse: (text) => modelOutputSchema.parse(parseJson(text)).items.map(toDraft),
      });

      return { drafts: data, meta };
    },
  };
}

/** Leitura de cardápio via OpenRouter (modelos de vários provedores). */
export const openrouterExtractionProvider = createVisionExtractor({
  name: "openrouter",
  provider: "openrouter",
  apiKey: env.openrouterApiKey,
  baseUrl: env.openrouterBaseUrl,
  models: env.aiModels.vision,
  headers: { "HTTP-Referer": "https://anoto.app", "X-Title": "Anoto" },
});

/** Leitura de cardápio via API da OpenAI. */
export const openaiExtractionProvider = createVisionExtractor({
  name: "openai",
  provider: "openai",
  apiKey: env.openaiApiKey,
  baseUrl: "https://api.openai.com/v1",
  models: { primary: env.openaiModel },
});
