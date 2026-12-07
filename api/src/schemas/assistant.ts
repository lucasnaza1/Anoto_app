import { z } from "zod";

/** Uma fala no histórico do chat do AnotoAi. */
export const assistantMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1).max(4000),
});

/** Item resumido enviado como contexto (sem dados sensíveis). */
export const assistantItemSchema = z.object({
  name: z.string().min(1).max(120),
  unit: z.enum(["un", "kg"]),
  price: z.number().nonnegative(),
  qty: z.number().nonnegative(),
  done: z.boolean(),
});

/**
 * Retrato da lista ativa no momento da pergunta. Dá ao AnotoAi o que ele
 * precisa para responder dúvidas do app, fazer contas e avisar do teto.
 */
export const assistantContextSchema = z.object({
  listName: z.string().max(120),
  mode: z.enum(["plan", "shop"]),
  budget: z.number().nonnegative().nullable(),
  spent: z.number().nonnegative(),
  total: z.number().nonnegative(),
  itemCount: z.number().int().nonnegative(),
  doneCount: z.number().int().nonnegative(),
  items: z.array(assistantItemSchema).max(200),
});

/** Corpo aceito por POST /api/assistant. */
export const assistantRequestSchema = z.object({
  question: z.string().min(1).max(1000),
  history: z.array(assistantMessageSchema).max(20).default([]),
  context: assistantContextSchema,
});

/** Contrato de resposta do assistente. */
export const assistantResponseSchema = z.object({
  provider: z.string().min(1),
  reply: z.string().min(1),
});

export type AssistantMessage = z.infer<typeof assistantMessageSchema>;
export type AssistantContext = z.infer<typeof assistantContextSchema>;
export type AssistantResponse = z.infer<typeof assistantResponseSchema>;
