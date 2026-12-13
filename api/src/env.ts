import { existsSync } from "node:fs";

// Carrega um .env local, se existir, sem dependências externas.
// Variáveis já presentes no ambiente têm precedência sobre o arquivo.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

/** Configuração do serviço, lida do ambiente com padrões seguros. */
export const env = {
  port: Number(process.env.PORT ?? 8787),

  /** Pipeline de OCR (usado pelo provider mock). */
  ocrProvider: process.env.OCR_PROVIDER ?? "mock",

  /**
   * Provider de extração: "gemini" (IA multimodal) ou "mock".
   * Sem configuração explícita, usa Gemini quando houver chave.
   */
  extractionProvider:
    process.env.EXTRACTION_PROVIDER ??
    (process.env.GEMINI_API_KEY ? "gemini" : "mock"),

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",

  /**
   * Provider do assistente AnotoAi: "gemini" (chat) ou "mock".
   * Sem configuração explícita, usa Gemini quando houver chave.
   */
  assistantProvider:
    process.env.ASSISTANT_PROVIDER ??
    (process.env.GEMINI_API_KEY ? "gemini" : "mock"),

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
