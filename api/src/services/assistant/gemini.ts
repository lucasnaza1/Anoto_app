import { env } from "../../env.js";
import type { AssistantContext } from "../../schemas/assistant.js";
import { AssistantConfigError } from "./types.js";
import type { AssistantProvider } from "./types.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Instrução fixa que define o papel e o tom do AnotoAi. */
const SYSTEM_PROMPT = `Você é o AnotoAi, assistente do Anoto, um app de lista de compras em português do Brasil.
Sua função:
- tirar dúvidas sobre o app (listas, itens, tipo de venda unidade/quilo, modo Registros, teto de gastos, importação);
- ajudar a fazer contas com os valores da lista (somar itens, quanto falta para o teto, médias, etc.);
- avisar sobre o teto de gastos quando o gasto se aproximar ou passar do limite.
Regras:
- responda em português, de forma direta e amigável, com no máximo 2 parágrafos curtos;
- use apenas os dados da lista ativa fornecidos abaixo; nunca invente itens nem valores;
- formate dinheiro em reais (ex.: R$ 12,90);
- se o gasto parcial estiver entre 80% e 99% do teto, avise que está perto do limite;
- se o gasto atingir ou passar de 100% do teto, alerte que o limite foi ultrapassado;
- quando não souber algo, diga o que sabe e ofereça ajuda com contas.`;

/** Formata um número como moeda brasileira. */
function money(value: number): string {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

/** Converte o retrato da lista em um bloco de texto legível pelo modelo. */
function formatContext(ctx: AssistantContext): string {
  const lines: string[] = [];
  lines.push(
    `Lista ativa: "${ctx.listName}" (modo ${ctx.mode === "shop" ? "Registros/compras" : "planejamento"}).`,
  );
  lines.push(`Itens: ${ctx.itemCount} no total, ${ctx.doneCount} já registrados.`);
  lines.push(`Total previsto da lista: ${money(ctx.total)}.`);
  lines.push(`Gasto parcial (itens registrados): ${money(ctx.spent)}.`);

  if (ctx.budget !== null && ctx.budget > 0) {
    const pct = Math.round((ctx.spent / ctx.budget) * 100);
    lines.push(`Teto de gastos: ${money(ctx.budget)} (gasto em ${pct}% do teto).`);
  } else {
    lines.push("Teto de gastos: não definido.");
  }

  if (ctx.items.length > 0) {
    lines.push("Itens (nome · preço · quantidade · situação):");
    for (const item of ctx.items.slice(0, 60)) {
      lines.push(
        `- ${item.name} · ${money(item.price)} · ${item.qty} ${item.unit} · ${
          item.done ? "registrado" : "pendente"
        }`,
      );
    }
  }
  return lines.join("\n");
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/**
 * Assistente conversacional: envia o histórico e o contexto da lista ao
 * Gemini e recebe a resposta em texto. Nenhuma chave sai do servidor.
 */
export const geminiAssistantProvider: AssistantProvider = {
  name: `gemini:${env.geminiModel}`,
  async ask({ question, history, context }) {
    if (!env.geminiApiKey) {
      throw new AssistantConfigError("Serviço de IA não configurado no servidor.");
    }

    const url = `${ENDPOINT}/${env.geminiModel}:generateContent?key=${env.geminiApiKey}`;
    const body = {
      systemInstruction: {
        parts: [{ text: `${SYSTEM_PROMPT}\n\nDados atuais da lista:\n${formatContext(context)}` }],
      },
      contents: [
        ...history.map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [{ text: m.text }],
        })),
        { role: "user", parts: [{ text: question }] },
      ],
      generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Gemini respondeu ${res.status}: ${detail.slice(0, 200)}`);
    }

    const json = (await res.json()) as GeminiResponse;
    const reply =
      json.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim() ?? "";

    if (!reply) throw new Error("O assistente não retornou resposta.");
    return reply;
  },
};
