import type { AiTask } from "./models.js";

/** Metadados de execução anexados a toda resposta do AI Gateway. */
export interface AiMeta {
  task: AiTask;
  model: string;
  provider: string;
  requestId: string;
  durationMs: number;
  attempts: number;
  fallbackUsed: boolean;
}

/** Envelope padrão de resposta das rotas de IA. */
export interface AiEnvelope<T> {
  success: boolean;
  data: T | null;
  meta: Partial<AiMeta> & { requestId: string };
  error: { code: string; message: string } | null;
}
