import { env } from "../../env.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";
import { SYSTEM_PROMPT, formatContext } from "./prompt.js";

interface OpenAiChatResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

interface ChatAssistantOptions {
  name: string;
  apiKey: string;
  /** Base da API, sem barra final (ex.: "https://openrouter.ai/api/v1"). */
  baseUrl: string;
  model: string;
}

/**
 * Cria um assistente conversacional sobre a API Chat Completions, o
 * protocolo compartilhado por OpenRouter e OpenAI. Nenhuma chave sai do
 * servidor.
 */
function createChatAssistant({
  name,
  apiKey,
  baseUrl,
  model,
}: ChatAssistantOptions): AssistantProvider {
  return {
    name,
    async ask({ question, history, context }) {
      if (!apiKey) {
        throw new AssistantConfigError(
          "Serviço de IA não configurado no servidor.",
        );
      }

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `${SYSTEM_PROMPT}\n\nDados atuais da lista:\n${formatContext(context)}`,
            },
            ...history.map((m) => ({ role: m.role, content: m.text })),
            { role: "user", content: question },
          ],
          temperature: 0.4,
          max_completion_tokens: 512,
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(
          `${name} respondeu ${res.status}: ${detail.slice(0, 200)}`,
        );
      }

      const json = (await res.json()) as OpenAiChatResponse;
      const reply = json.choices?.[0]?.message?.content?.trim() ?? "";

      if (!reply) throw new Error("O assistente não retornou resposta.");
      return reply;
    },
  };
}

/** AnotoAi via OpenRouter (modelos de vários provedores). */
export const openrouterAssistantProvider = createChatAssistant({
  name: `openrouter:${env.openrouterModel}`,
  apiKey: env.openrouterApiKey,
  baseUrl: env.openrouterBaseUrl,
  model: env.openrouterModel,
});

/** AnotoAi via API da OpenAI. */
export const openaiAssistantProvider = createChatAssistant({
  name: `openai:${env.openaiModel}`,
  apiKey: env.openaiApiKey,
  baseUrl: "https://api.openai.com/v1",
  model: env.openaiModel,
});
