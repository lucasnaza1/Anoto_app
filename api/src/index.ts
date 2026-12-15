import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { env } from "./env.js";
import { fail } from "./ai/envelope.js";
import { aiRoutes } from "./routes/ai.js";
import { assistantRoutes } from "./routes/assistant.js";
import { extractionRoutes } from "./routes/extractions.js";

const app = Fastify({ logger: true });

// Handler global de erros no envelope padrão. Precisa ser definido antes
// de registrar as rotas: o Fastify resolve o handler no registro da rota.
app.setErrorHandler((error, _request, reply) => {
  const err = error as { code?: string; statusCode?: number };
  const requestId = randomUUID();
  if (err.code === "FST_REQ_FILE_TOO_LARGE") {
    return reply
      .code(413)
      .send(
        fail("FILE_TOO_LARGE", "A imagem excede o limite de tamanho.", {
          requestId,
        }),
      );
  }
  if (err.code === "FST_FILES_LIMIT" || err.code === "FST_FIELDS_LIMIT") {
    return reply
      .code(400)
      .send(fail("INVALID_UPLOAD", "Envie apenas uma imagem.", { requestId }));
  }
  if (err.code === "FST_INVALID_MULTIPART_CONTENT_TYPE") {
    return reply.code(400).send(
      fail("INVALID_UPLOAD", "Envie a imagem como multipart/form-data.", {
        requestId,
      }),
    );
  }
  app.log.error(error);
  return reply
    .code(err.statusCode ?? 500)
    .send(fail("INTERNAL", "Erro ao processar a solicitação.", { requestId }));
});

// CORS restrito ao domínio do app (configurável por ambiente).
await app.register(cors, { origin: env.corsOrigin });

// Upload único, com limite de tamanho. O excesso vira 413 no handler.
await app.register(multipart, {
  limits: { fileSize: env.maxUploadBytes, files: 1 },
});

app.get("/api/health", async () => ({ status: "ok" }));

await app.register(extractionRoutes);
await app.register(assistantRoutes);
await app.register(aiRoutes);

await app.listen({ port: env.port, host: "0.0.0.0" });
