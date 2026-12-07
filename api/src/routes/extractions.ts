import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { sniffImage } from "../lib/image.js";
import { extractionResponseSchema } from "../schemas/extraction.js";
import { getExtractionProvider } from "../services/extraction/index.js";
import { ExtractionConfigError } from "../services/extraction/types.js";

/**
 * POST /api/extractions — recebe uma imagem e devolve sugestões de
 * itens. A rota não conhece o fornecedor de IA: só orquestra o provider
 * de extração e garante o contrato de resposta.
 */
export async function extractionRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/extractions", async (request, reply) => {
    const file = await request.file();
    if (!file) {
      return reply.code(400).send({ error: "Envie uma imagem no campo 'file'." });
    }

    const data = await file.toBuffer();
    if (data.length === 0) {
      return reply.code(400).send({ error: "O arquivo está vazio." });
    }

    // Valida o tipo real pelos bytes, não pelo MIME declarado.
    const mimeType = sniffImage(data);
    if (!mimeType) {
      return reply.code(415).send({ error: "Formato de imagem não suportado." });
    }

    try {
      const provider = getExtractionProvider();
      const drafts = await provider.extract({
        data,
        mimeType,
        filename: file.filename,
      });

      const warnings: string[] = [];
      if (drafts.length === 0) {
        warnings.push("Nenhum item legível foi encontrado no documento.");
      }

      // Garante o contrato de resposta antes de enviar ao cliente.
      const payload = extractionResponseSchema.parse({
        provider: provider.name,
        drafts,
        warnings,
      });

      return reply.send(payload);
    } catch (error) {
      if (error instanceof ExtractionConfigError) {
        return reply.code(503).send({ error: error.message });
      }
      if (error instanceof ZodError) {
        request.log.error({ error }, "resposta de extração inválida");
        return reply
          .code(502)
          .send({ error: "A extração retornou dados inválidos." });
      }
      throw error;
    }
  });
}
