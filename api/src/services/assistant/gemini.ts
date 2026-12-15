import { env } from "../../env.js";
import { staticMeta } from "../../ai/gateway.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";
import { SYSTEM_PROMPT, formatContext } from "./prompt.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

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

    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Gemini respondeu ${res.status}: ${detail.slice(0, 200)}`);
    }

    const json = (await res.json()) as GeminiResponse;
    const reply =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim() ?? "";

    if (!reply) throw new Error("O assistente não retornou resposta.");
    return {
      reply,
      meta: staticMeta("chat", env.geminiModel, "gemini", startedAt),
    };
  },
};
