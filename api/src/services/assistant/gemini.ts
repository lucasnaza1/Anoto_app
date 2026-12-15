import { env } from "../../env.js";
import { staticMeta } from "../../ai/gateway.js";
import { geminiGenerate } from "../../ai/gemini.js";
import { ProviderError } from "../../ai/client.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";
import { SYSTEM_PROMPT, formatContext } from "./prompt.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Assistente conversacional: envia o histórico e o contexto da lista ao
 * Gemini e recebe a resposta em texto. Nenhuma chave sai do servidor.
 */
export const geminiAssistantProvider: AssistantProvider = {
  name: `gemini:${env.geminiModel}`,
  async ask({ question, history, context }) {
    const startedAt = Date.now();
    if (!env.geminiApiKey) {
      throw new AssistantConfigError("Serviço de IA não configurado no servidor.");
    }

    const url = `${ENDPOINT}/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`;
    const body = {
      systemInstruction: {
        parts: [{ text: `${SYSTEM_PROMPT}\n\nDados atuais da lista:\n${formatContext(context)}` }],
      },
      contents: [
        ...history.map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [{ text: m.text }],
        })),
        { role: "user", parts: [{ text: question }] },
      ],
      generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
    };

    const reply = (await geminiGenerate(url, body, 30_000)).trim();

    if (!reply) {
      throw new ProviderError("O assistente não retornou resposta.", 502);
    }
    return {
      reply,
      meta: staticMeta("chat", env.geminiModel, "gemini", startedAt),
    };
  },
};
