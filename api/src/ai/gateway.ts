import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import type { ChatCompletionFn, ChatRequest } from "./client.js";
import { ProviderError } from "./client.js";
import type { AiTask, TaskModels } from "./models.js";
import type { AiMeta } from "./types.js";

/** Requisição sem modelo/sinal: o roteador injeta ambos. */
type BuiltRequest = Omit<ChatRequest, "model" | "signal">;

export interface RunTaskOptions<T> {
  task: AiTask;
  /** Nome do provedor exibido em `meta.provider`. */
  provider: string;
  /** Modelo primário e alternativa da tarefa (Model Registry). */
  models: Pick<TaskModels, "primary"> & Partial<TaskModels>;
  /** Chamada HTTP do provedor (OpenRouter/OpenAI). */
  client: ChatCompletionFn;
  /** Monta a requisição; o modelo é injetado pelo roteador. */
  buildRequest: () => BuiltRequest;
  /** Valida e converte o texto do modelo (entrada não confiável). */
  parse: (text: string) => T;
  timeoutMs: number;
}

export interface RunTaskResult<T> {
  data: T;
  meta: AiMeta;
}

/** Falha do gateway quando todos os modelos da tarefa falharam. */
export class AiTaskError extends Error {
  constructor(
    message: string,
    readonly meta: { requestId: string; task: AiTask; provider: string },
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "AiTaskError";
  }
}

/**
 * Erros de validação, JSON inválido e requisições malformadas (4xx que não
 * seja 429) não devem consumir a alternativa — só falhas transitórias.
 */
function isRetryable(error: unknown): boolean {
  if (error instanceof ZodError || error instanceof SyntaxError) return false;
  if (error instanceof ProviderError) {
    return error.status === 429 || error.status >= 500;
  }
  // Timeout (AbortError) e falhas de rede são transitórias.
  return true;
}

/**
 * Task Router + política de fallback: chama o modelo primário e, apenas em
 * falha transitória, tenta uma única alternativa. Registra o modelo usado
 * sem expor chave, imagem ou conteúdo.
 */
export async function runTask<T>({
  task,
  provider,
  models,
  client,
  buildRequest,
  parse,
  timeoutMs,
}: RunTaskOptions<T>): Promise<RunTaskResult<T>> {
  const { primary, fallback } = models;
  const candidates =
    fallback && fallback !== primary ? [primary, fallback] : [primary];
  const requestId = randomUUID();
  const startedAt = Date.now();

  let lastError: unknown;

  for (let index = 0; index < candidates.length; index++) {
    const model = candidates[index];
    try {
      const text = await client({
        model,
        ...buildRequest(),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = parse(text);
      const meta: AiMeta = {
        task,
        model,
        provider,
        requestId,
        durationMs: Date.now() - startedAt,
        attempts: index + 1,
        fallbackUsed: index > 0,
      };
      return { data, meta };
    } catch (error) {
      lastError = error;
      const isLast = index === candidates.length - 1;
      if (!isRetryable(error) || isLast) break;
    }
  }

  throw new AiTaskError(
    "Todos os modelos da tarefa falharam.",
    { requestId, task, provider },
    { cause: lastError },
  );
}

/** Meta para provedores que não usam o roteador (mock, Gemini). */
export function staticMeta(
  task: AiTask,
  model: string,
  provider: string,
  startedAt: number,
): AiMeta {
  return {
    task,
    model,
    provider,
    requestId: randomUUID(),
    durationMs: Date.now() - startedAt,
    attempts: 1,
    fallbackUsed: false,
  };
}
