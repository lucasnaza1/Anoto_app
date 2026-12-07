import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { env } from "./env.js";
import { assistantRoutes } from "./routes/assistant.js";
import { extractionRoutes } from "./routes/extractions.js";

const app = Fastify({ logger: true });

// CORS restrito ao domínio do app (configurável por ambiente).
await app.register(cors, { origin: env.corsOrigin });

// Upload único, com limite de tamanho. O excesso vira 413 no handler.
await app.register(multipart, {
  limits: { fileSize: env.maxUploadBytes, files: 1 },
});

app.get("/api/health", async () => ({ status: "ok" }));

await app.register(extractionRoutes);
await app.register(assistantRoutes);

app.setErrorHandler((error, _request, reply) => {
  const err = error as { code?: string; statusCode?: number };
  if (err.code === "FST_REQ_FILE_TOO_LARGE") {
    return reply
      .code(413)
      .send({ error: "A imagem excede o limite de tamanho." });
  }
  if (err.code === "FST_FILES_LIMIT" || err.code === "FST_FIELDS_LIMIT") {
    return reply.code(400).send({ error: "Envie apenas uma imagem." });
  }
  app.log.error(error);
  return reply
    .code(err.statusCode ?? 500)
    .send({ error: "Erro ao processar a solicitação." });
});

await app.listen({ port: env.port, host: "0.0.0.0" });
