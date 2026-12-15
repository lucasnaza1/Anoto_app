import { env } from "../../env.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";
import { SYSTEM_PROMPT, formatContext } from "./prompt.js";

const ENDPOINT = "https://api.openai.com/v1/chat/completions";

interface OpenAiChatResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

/**
 * Assistente conversacional: envia o histórico e o contexto da lista para a
 * API da OpenAI (Chat Completions) e recebe a resposta em texto. Nenhuma
 * chave sai do servidor.
 */
export const openaiAssistantProvider: AssistantProvider = {
  name: `openai:${env.openaiModel}`,
  async ask({ question, history, context }) {
    if (!env.openaiApiKey) {
      throw new AssistantConfigError("Serviço de IA não configurado no servidor.");
    }

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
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
      throw new Error(`OpenAI respondeu ${res.status}: ${detail.slice(0, 200)}`);
    }

    const json = (await res.json()) as OpenAiChatResponse;
    const reply = json.choices?.[0]?.message?.content?.trim() ?? "";

    if (!reply) throw new Error("O assistente não retornou resposta.");
    return reply;
  },
};
