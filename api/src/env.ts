import { existsSync } from "node:fs";
import {
  DEFAULT_AI_MODELS,
  type AiTask,
  type TaskModels,
} from "./ai/models.js";

// Carrega um .env local, se existir, sem dependências externas.
// Variáveis já presentes no ambiente têm precedência sobre o arquivo.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const hasOpenRouterKey = Boolean(process.env.OPENROUTER_API_KEY);
const hasOpenAiKey = Boolean(process.env.OPENAI_API_KEY);
const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

/** Provider de IA padrão: primeira chave configurada, senão mock. */
function defaultProvider(): "openrouter" | "openai" | "gemini" | "mock" {
  if (hasOpenRouterKey) return "openrouter";
  if (hasOpenAiKey) return "openai";
  if (hasGeminiKey) return "gemini";
  return "mock";
}

/** Modelo de uma tarefa: variável `OPENROUTER_MODEL_<TAREFA>` ou padrão. */
function modelFor(task: AiTask, role: keyof TaskModels): string {
  const suffix = role === "fallback" ? "_FALLBACK" : "";
  return (
    process.env[`OPENROUTER_MODEL_${task.toUpperCase()}${suffix}`] ??
    DEFAULT_AI_MODELS[task][role]
  );
}

/** Configuração do serviço, lida do ambiente com padrões seguros. */
export const env = {
  port: Number(process.env.PORT ?? 8787),

  /** Pipeline de OCR (usado pelo provider mock). */
  ocrProvider: process.env.OCR_PROVIDER ?? "mock",

  /**
   * Provider de extração: "openrouter", "openai" ou "gemini" (IA
   * multimodal) ou "mock". Sem configuração explícita, usa a IA que tiver chave.
   */
  extractionProvider: process.env.EXTRACTION_PROVIDER ?? defaultProvider(),

  /**
   * Provider do assistente AnotoAi: "openrouter", "openai" ou "gemini"
   * (chat) ou "mock". Sem configuração explícita, usa a IA que tiver chave.
   */
  assistantProvider: process.env.ASSISTANT_PROVIDER ?? defaultProvider(),

  /** OpenRouter: gateway compatível com a API da OpenAI. */
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? "",
  openrouterBaseUrl: (
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"
  ).replace(/\/+$/, ""),

  /**
   * Model Registry: modelo primário e alternativa por tarefa. Padrões em
   * ai/models.ts; sobrescreva por `OPENROUTER_MODEL_<TAREFA>[_FALLBACK]`.
   */
  aiModels: {
    vision: {
      primary: modelFor("vision", "primary"),
      fallback: modelFor("vision", "fallback"),
    },
    chat: {
      primary: modelFor("chat", "primary"),
      fallback: modelFor("chat", "fallback"),
    },
    extraction: {
      primary: modelFor("extraction", "primary"),
      fallback: modelFor("extraction", "fallback"),
    },
    reasoning: {
      primary: modelFor("reasoning", "primary"),
      fallback: modelFor("reasoning", "fallback"),
    },
  } satisfies Record<AiTask, TaskModels>,

  /** Limite de chamadas de IA por minuto e por IP. */
  aiRateLimitPerMinute: Number(process.env.AI_RATE_LIMIT_PER_MIN ?? 20),

  /** OpenAI direta (alternativa ao OpenRouter). */
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",

  /** Google Gemini (alternativa aos providers compatíveis com OpenAI). */
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",

  /**
   * Origens permitidas no CORS (domínio do app em produção). Aceita uma
   * lista separada por vírgula para cobrir produção e previews.
   */
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
};
