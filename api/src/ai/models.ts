/**
 * Model Registry do AnotoAI.
 *
 * Registro central dos modelos por tipo de tarefa. A seleção acontece no
 * backend: o PWA nunca envia nem conhece IDs de modelo. Trocar de modelo é
 * editar só este mapa ou definir as variáveis `OPENROUTER_MODEL_<TAREFA>`.
 */
export const AI_TASKS = ["vision", "chat", "extraction", "reasoning"] as const;

/** Tarefas reconhecidas pelo gateway. */
export type AiTask = (typeof AI_TASKS)[number];

/** Modelo primário e alternativa de uma tarefa. */
export interface TaskModels {
  primary: string;
  fallback: string;
}

/**
 * Seleção inicial recomendada pelo guia (modelos gratuitos do OpenRouter).
 * Antes de publicar, confirmar disponibilidade e limites na página de cada
 * modelo. Reservamos os modelos de texto para tarefas textuais e o modelo
 * de visão para imagens.
 */
export const DEFAULT_AI_MODELS: Record<AiTask, TaskModels> = {
  vision: {
    primary: "nvidia/nemotron-3.5-super-vl:free",
    fallback: "google/gemma-4-26b-a4b-it:free",
  },
  chat: {
    primary: "meta/muse-ember-1.1:free",
    fallback: "nvidia/nemotron-3-ultra-550b-a55b:free",
  },
  extraction: {
    primary: "meta/muse-ember-1.1:free",
    fallback: "google/gemma-4-26b-a4b-it:free",
  },
  reasoning: {
    primary: "nvidia/nemotron-3-ultra-550b-a55b:free",
    fallback: "meta/muse-ember-1.1:free",
  },
};
