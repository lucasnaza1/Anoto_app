import type {
  AssistantContext,
  AssistantMessage,
} from "../../schemas/assistant.js";
import type { AiMeta } from "../../ai/types.js";

/** Entrada do assistente: pergunta, histórico e contexto da lista ativa. */
export interface AssistantInput {
  question: string;
  history: AssistantMessage[];
  context: AssistantContext;
}

/** Resposta do assistente: o texto mais os metadados de execução. */
export interface AssistantAnswer {
  reply: string;
  meta: AiMeta;
}

/**
 * Assistente de ponta a ponta: recebe a pergunta com o contexto da lista
 * e devolve uma resposta em texto. A rota não conhece qual IA responde.
 */
export interface AssistantProvider {
  name: string;
  ask(input: AssistantInput): Promise<AssistantAnswer>;
}

/** Falha de configuração do serviço (ex.: chave de IA ausente). */
export class AssistantConfigError extends Error {}
