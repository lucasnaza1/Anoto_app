import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../env.js";
import { fail } from "./envelope.js";

/**
 * Limitador de janela deslizante simples, em memória (por instância).
 * Usado como preHandler das rotas de IA.
 */
function createRateLimiter({
  limit,
  windowMs,
}: {
  limit: number;
  windowMs: number;
}) {
  const hits = new Map<string, number[]>();
  return function allow(key: string): boolean {
    const now = Date.now();

    // Poda oportunista para o mapa não crescer sem limite.
    if (hits.size > 5000) {
      for (const [k, times] of hits) {
        if (times.every((t) => now - t >= windowMs)) hits.delete(k);
      }
    }

    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}

const allowRequest = createRateLimiter({
  limit: env.aiRateLimitPerMinute,
  windowMs: 60_000,
});

/**
 * preHandler das rotas de IA: bloqueia com 429 quando o cliente excede o
 * limite por minuto. Sem contas de usuário, a chave é o IP do solicitante.
 */
export async function aiRateLimit(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (allowRequest(request.ip)) return;
  reply
    .code(429)
    .send(
      fail("RATE_LIMITED", "Muitas solicitações. Tente novamente em instantes.", {
        requestId: randomUUID(),
      }),
    );
}
