import type { FastifyInstance } from "fastify";
import {
  assistantRequestSchema,
  assistantResponseSchema,
} from "../schemas/assistant.js";
import { getAssistantProvider } from "../services/assistant/index.js";
import { AssistantConfigError } from "../services/assistant/types.js";

/**
 * POST /api/assistant — recebe a pergunta e o contexto da lista ativa e
 * devolve a resposta do AnotoAi. A rota não conhece o fornecedor de IA:
 * só orquestra o assistente e garante o contrato de resposta.
 */
export async function assistantRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/assistant", async (request, reply) => {
    const parsed = assistantRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Pergunta inválida." });
    }

    const { question, history, context } = parsed.data;

    try {
      const provider = getAssistantProvider();
      const answer = await provider.ask({ question, history, context });

      // Garante o contrato de resposta antes de enviar ao cliente.
      const payload = assistantResponseSchema.parse({
        provider: provider.name,
        reply: answer,
      });

      return reply.send(payload);
    } catch (error) {
      if (error instanceof AssistantConfigError) {
        return reply.code(503).send({ error: error.message });
      }
      throw error;
    }
  });
}
