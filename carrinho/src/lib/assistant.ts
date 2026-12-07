import type { AssistantContext, AssistantMessage } from "../types";

/**
 * Base da API. Vazio por padrão: o cliente chama `/api/*` no próprio
 * domínio (proxy no dev e reverse proxy em produção). Nunca expõe chaves.
 */
const API_BASE = import.meta.env.VITE_API_BASE ?? "";

/** Falha do AnotoAi com mensagem pronta para exibir à pessoa usuária. */
export class AssistantError extends Error {}

/** Extrai a mensagem de erro da resposta, com fallback genérico. */
async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return body.error;
  } catch {
    /* corpo não-JSON */
  }
  if (res.status === 503) return "O AnotoAi não está configurado no servidor.";
  return "O AnotoAi não conseguiu responder agora.";
}

/**
 * Envia uma pergunta ao AnotoAi junto do contexto da lista ativa.
 * Retorna apenas o texto da resposta.
 */
export async function askAnotoAi(
  question: string,
  context: AssistantContext,
  history: AssistantMessage[],
  opts: { signal?: AbortSignal } = {},
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/assistant`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, context, history }),
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new AssistantError(
      "Não foi possível falar com o AnotoAi. Verifique a conexão.",
    );
  }

  if (!res.ok) throw new AssistantError(await errorMessage(res));

  try {
    const body = (await res.json()) as { reply?: string };
    if (!body.reply) throw new Error("resposta vazia");
    return body.reply;
  } catch {
    throw new AssistantError("Resposta inesperada do AnotoAi.");
  }
}
