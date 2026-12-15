import type { AiEnvelope, AiMeta } from "./types.js";

/** Meta mínimo do envelope: sempre inclui o requestId. */
type EnvelopeMeta = Partial<AiMeta> & { requestId: string };

/** Resposta bem-sucedida no envelope padrão. */
export function ok<T>(data: T, meta: EnvelopeMeta): AiEnvelope<T> {
  return { success: true, data, meta, error: null };
}

/**
 * Resposta de erro no envelope padrão. Nunca inclui detalhes internos,
 * stack traces ou a API Key.
 */
export function fail(
  code: string,
  message: string,
  meta: EnvelopeMeta,
): AiEnvelope<never> {
  return { success: false, data: null, meta, error: { code, message } };
}
