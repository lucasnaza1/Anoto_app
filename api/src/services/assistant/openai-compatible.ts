import { env } from "../../env.js";
import { createOpenAiCompatibleClient } from "../../ai/client.js";
import { runTask } from "../../ai/gateway.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";
import { SYSTEM_PROMPT, formatContext } from "./prompt.js";

interface ChatAssistantOptions {
  name: string;
  provider: string;
  apiKey: string;
  /** Base da API, sem barra final (ex.: "https://openrouter.ai/api/v1"). */
  baseUrl: string;
  /** Modelo primário e alternativa da tarefa de chat. */
  models: { primary: string; fallback?: string };
  headers?: Record<string, string>;
}

/**
 * Cria um assistente conversacional sobre a API Chat Completions, o
 * protocolo compartilhado por OpenRouter e OpenAI. Nenhuma chave sai do
 * servidor.
 */
function createChatAssistant({
  name,
  provider,
  apiKey,
  baseUrl,
  models,
  headers,
}: ChatAssistantOptions): AssistantProvider {
  const client = createOpenAiCompatibleClient({ baseUrl, apiKey, headers });

  return {
    name,
    async ask({ question, history, context }) {
      if (!apiKey) {
        throw new AssistantConfigError(
          "Serviço de IA não configurado no servidor.",
        );
      }

      const { data, meta } = await runTask({
        task: "chat",
        provider,
        models,
        client,
        timeoutMs: 30_000,
        buildRequest: () => ({
          messages: [
            {
              role: "system",
              content: `${SYSTEM_PROMPT}\n\nDados atuais da lista:\n${formatContext(context)}`,
            },
            ...history.map((m) => ({ role: m.role, content: m.text })),
            { role: "user", content: question },
          ],
          temperature: 0.4,
          maxTokens: 512,
        }),
        parse: (text) => {
          const reply = text.trim();
          if (!reply) throw new Error("O assistente não retornou resposta.");
          return reply;
        },
      });

      return { reply: data, meta };
    },
  };
}

/** AnotoAi via OpenRouter (modelos de vários provedores). */
export const openrouterAssistantProvider = createChatAssistant({
  name: "openrouter",
  provider: "openrouter",
  apiKey: env.openrouterApiKey,
  baseUrl: env.openrouterBaseUrl,
  models: env.aiModels.chat,
  headers: { "HTTP-Referer": "https://anoto.app", "X-Title": "Anoto" },
});

/** AnotoAi via API da OpenAI. */
export const openaiAssistantProvider = createChatAssistant({
  name: "openai",
  provider: "openai",
  apiKey: env.openaiApiKey,
  baseUrl: "https://api.openai.com/v1",
  models: { primary: env.openaiModel },
});
