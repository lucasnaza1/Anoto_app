import type {
  AssistantContext,
  AssistantMessage,
} from "../../schemas/assistant.js";

/** Entrada do assistente: pergunta, histórico e contexto da lista ativa. */
export interface AssistantInput {
  question: string;
  history: AssistantMessage[];
  context: AssistantContext;
}

/**
 * Assistente de ponta a ponta: recebe a pergunta com o contexto da lista
 * e devolve uma resposta em texto. A rota não conhece qual IA responde.
 */
export interface AssistantProvider {
  name: string;
  ask(input: AssistantInput): Promise<string>;
}

/** Falha de configuração do serviço (ex.: chave de IA ausente). */
export class AssistantConfigError extends Error {}
