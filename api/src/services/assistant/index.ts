import { env } from "../../env.js";
import { geminiAssistantProvider } from "./gemini.js";
import { mockAssistantProvider } from "./mock.js";
import {
  openaiAssistantProvider,
  openrouterAssistantProvider,
} from "./openai-compatible.js";
import type { AssistantProvider } from "./types.js";

/**
 * Resolve o assistente configurado. A rota recebe apenas o contrato
 * `AssistantProvider`, sem saber qual IA está por trás.
 */
export function getAssistantProvider(): AssistantProvider {
  switch (env.assistantProvider) {
    case "openrouter":
      return openrouterAssistantProvider;
    case "openai":
      return openaiAssistantProvider;
    case "gemini":
      return geminiAssistantProvider;
    case "mock":
      return mockAssistantProvider;
    default:
      throw new Error(
        `Provider de assistente desconhecido: ${env.assistantProvider}`,
      );
  }
}
