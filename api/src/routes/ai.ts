import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { env } from "../env.js";
import { AI_TASKS } from "../ai/models.js";
import { ok } from "../ai/envelope.js";

/**
 * GET /api/ai/status — informa quais provedores estão configurados e quais
 * modelos cada tarefa usa, sem revelar segredos.
 */
export async function aiRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/ai/status", async () => {
    const configured = {
      openrouter: Boolean(env.openrouterApiKey),
      openai: Boolean(env.openaiApiKey),
      gemini: Boolean(env.geminiApiKey),
    };

    const tasks = Object.fromEntries(
      AI_TASKS.map((task) => [task, env.aiModels[task]]),
    );

    return ok(
      {
        providers: {
          assistant: env.assistantProvider,
          extraction: env.extractionProvider,
        },
        configured,
        tasks,
        rateLimitPerMinute: env.aiRateLimitPerMinute,
      },
      { requestId: randomUUID() },
    );
  });
}
