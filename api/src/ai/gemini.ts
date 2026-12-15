import { ProviderError } from "./client.js";

/** Resposta mínima do Gemini (generateContent). */
interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/** Uma retentativa extra para falhas transitórias do provedor. */
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 800;

/** Falhas que valem nova tentativa: limite de uso (429) e indisponibilidade. */
function isTransient(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Chama o endpoint generateContent do Gemini e devolve o texto do primeiro
 * candidato. A chave nunca sai do servidor. Em falha transitória tenta uma
 * vez mais; qualquer erro HTTP vira ProviderError para a rota responder de
 * forma amigável (sem expor detalhes do provedor).
 */
export async function geminiGenerate(
  url: string,
  body: unknown,
  timeoutMs: number,
): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const json = (await res.json()) as GeminiResponse;
      return (
        json.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("") ?? ""
      );
    }

    const detail = await res.text().catch(() => "");
    const error = new ProviderError(
      `Gemini respondeu ${res.status}: ${detail.slice(0, 200)}`,
      res.status,
    );
    if (!isTransient(res.status) || attempt >= MAX_ATTEMPTS) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
}
