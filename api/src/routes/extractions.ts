import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { sniffImage } from "../lib/image.js";
import { extractionDataSchema } from "../schemas/extraction.js";
import { getExtractionProvider } from "../services/extraction/index.js";
import { ExtractionConfigError } from "../services/extraction/types.js";
import { AiTaskError } from "../ai/gateway.js";
import { ProviderError } from "../ai/client.js";
import { fail, ok } from "../ai/envelope.js";
import { aiRateLimit } from "../ai/rate-limit.js";

/**
 * POST /api/extractions — recebe uma imagem e devolve sugestões de itens
 * no envelope padrão. A rota não conhece o fornecedor de IA: só orquestra
 * o provider de extração e garante o contrato.
 */
export async function extractionRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/api/extractions",
    { preHandler: aiRateLimit },
    async (request, reply) => {
      const requestId = randomUUID();

      const file = await request.file();
      if (!file) {
        return reply
          .code(400)
          .send(fail("NO_FILE", "Envie uma imagem no campo 'file'.", { requestId }));
      }

      const data = await file.toBuffer();
      if (data.length === 0) {
        return reply
          .code(400)
          .send(fail("EMPTY_FILE", "O arquivo está vazio.", { requestId }));
      }

      // Valida o tipo real pelos bytes, não pelo MIME declarado.
      const mimeType = sniffImage(data);
      if (!mimeType) {
        return reply
          .code(415)
          .send(
            fail(
              "UNSUPPORTED_MEDIA",
              "Formato de imagem não suportado.",
              { requestId },
            ),
          );
      }

      try {
        const provider = getExtractionProvider();
        const { drafts, meta } = await provider.extract({
          data,
          mimeType,
          filename: file.filename,
        });

        const warnings: string[] = [];
        if (drafts.length === 0) {
          warnings.push("Nenhum item legível foi encontrado no documento.");
        }

        // Garante o contrato antes de enviar ao cliente.
        const payload = extractionDataSchema.parse({ drafts, warnings });
        return reply.send(ok(payload, meta));
      } catch (error) {
        if (error instanceof ExtractionConfigError) {
          return reply
            .code(503)
            .send(fail("NOT_CONFIGURED", error.message, { requestId }));
        }
        if (error instanceof AiTaskError) {
          request.log.error(
            { requestId: error.meta.requestId, task: error.meta.task },
            "extração: todos os modelos falharam",
          );
          return reply.code(502).send(
            fail(
              "MODEL_UNAVAILABLE",
              "Não foi possível processar a solicitação agora.",
              { requestId: error.meta.requestId },
            ),
          );
        }
        if (error instanceof ProviderError) {
          request.log.error(
            { requestId, status: error.status },
            "extração: provedor de IA falhou",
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
              "Não foi possível ler a imagem agora. Tente novamente.",
              { requestId },
            ),
          );
        }
        if (error instanceof ZodError) {
          request.log.error({ requestId, error }, "resposta de extração inválida");
          return reply
            .code(502)
            .send(
              fail(
                "INVALID_MODEL_OUTPUT",
                "A extração retornou dados inválidos.",
                { requestId },
              ),
            );
        }
        throw error;
      }
    },
  );
}
