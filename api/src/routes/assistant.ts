import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import {
  assistantDataSchema,
  assistantRequestSchema,
} from "../schemas/assistant.js";
import { getAssistantProvider } from "../services/assistant/index.js";
import { AssistantConfigError } from "../services/assistant/types.js";
import { AiTaskError } from "../ai/gateway.js";
import { ProviderError } from "../ai/client.js";
import { fail, ok } from "../ai/envelope.js";
import { aiRateLimit } from "../ai/rate-limit.js";

/**
 * POST /api/assistant — recebe a pergunta e o contexto da lista ativa e
 * devolve a resposta do AnotoAi no envelope padrão. A rota não conhece o
 * fornecedor de IA: só orquestra o assistente e garante o contrato.
 */
export async function assistantRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/api/assistant",
    { preHandler: aiRateLimit },
    async (request, reply) => {
      const requestId = randomUUID();

      const parsed = assistantRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .code(400)
          .send(fail("INVALID_REQUEST", "Pergunta inválida.", { requestId }));
      }

      const { question, history, context } = parsed.data;

      try {
        const provider = getAssistantProvider();
        const { reply: answer, meta } = await provider.ask({
          question,
          history,
          context,
        });

        // Garante o contrato de resposta antes de enviar ao cliente.
        const data = assistantDataSchema.parse({ reply: answer });
        return reply.send(ok(data, meta));
      } catch (error) {
        if (error instanceof AssistantConfigError) {
          return reply
            .code(503)
            .send(fail("NOT_CONFIGURED", error.message, { requestId }));
        }
        if (error instanceof AiTaskError) {
          request.log.error(
            { requestId: error.meta.requestId, task: error.meta.task },
            "assistente: todos os modelos falharam",
          );
          return reply.code(502).send(
            fail(
              "MODEL_UNAVAILABLE",
              "Não foi possível responder agora. Tente novamente.",
              { requestId: error.meta.requestId },
            ),
          );
        }
        if (error instanceof ProviderError) {
          request.log.error(
            { requestId, status: error.status },
            "assistente: provedor de IA falhou",
          );
          if (error.status === 401 || error.status === 403) {
            return reply.code(503).send(
              fail(
                "NOT_CONFIGURED",
                "Serviço de IA não configurado no servidor.",
                { requestId },
              ),
            );
          }
          return reply.code(502).send(
            fail(
              "MODEL_UNAVAILABLE",
              "Não foi possível responder agora. Tente novamente.",
              { requestId },
            ),
          );
        }
        throw error;
      }
    },
  );
}
