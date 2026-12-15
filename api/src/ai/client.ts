/** Uma parte de conteúdo enviada ao modelo (texto ou imagem). */
export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

/** Uma mensagem no formato Chat Completions. */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ChatContentPart[];
}

/** Requisição de chat já resolvida com modelo e sinal de timeout. */
export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseSchema?: { name: string; schema: Record<string, unknown> };
  signal: AbortSignal;
}

/** Chamada de chat: recebe a requisição e devolve o texto do modelo. */
export type ChatCompletionFn = (req: ChatRequest) => Promise<string>;

/** Falha de HTTP do provedor, com o status para a política de fallback. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

interface OpenAiCompatibleClientOptions {
  /** Base da API, sem barra final (ex.: "https://openrouter.ai/api/v1"). */
  baseUrl: string;
  apiKey: string;
  /** Cabeçalhos extras de identificação (ex.: HTTP-Referer, X-Title). */
  headers?: Record<string, string>;
}

/**
 * Cliente de Chat Completions compatível com a API da OpenAI, protocolo
 * compartilhado por OpenRouter e OpenAI. A chave nunca sai do servidor.
 */
export function createOpenAiCompatibleClient({
  baseUrl,
  apiKey,
  headers,
}: OpenAiCompatibleClientOptions): ChatCompletionFn {
  return async (req) => {
    const body: Record<string, unknown> = {
      model: req.model,
      messages: req.messages,
    };
    if (req.temperature !== undefined) body.temperature = req.temperature;
    if (req.maxTokens !== undefined) body.max_completion_tokens = req.maxTokens;
    if (req.responseSchema) {
      body.response_format = {
        type: "json_schema",
        json_schema: {
          name: req.responseSchema.name,
          strict: true,
          schema: req.responseSchema.schema,
        },
      };
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
        ...headers,
      },
      body: JSON.stringify(body),
      signal: req.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new ProviderError(
        `provedor respondeu ${res.status}: ${detail.slice(0, 200)}`,
        res.status,
      );
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    return json.choices?.[0]?.message?.content ?? "";
  };
}
