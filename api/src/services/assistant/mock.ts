import { staticMeta } from "../../ai/gateway.js";
import type { AssistantInput, AssistantProvider } from "./types.js";

/** Formata um número como moeda brasileira. */
function money(value: number): string {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

/**
 * Assistente de demonstração: responde sem chave de API, resumindo a
 * lista ativa e o teto de gastos. Serve de fallback quando a IA não
 * está configurada no servidor.
 */
export const mockAssistantProvider: AssistantProvider = {
  name: "mock",
  async ask({ context }: AssistantInput) {
    const startedAt = Date.now();
    const lines: string[] = [];
    lines.push(`(modo demonstração) Sobre "${context.listName}":`);
    lines.push(
      `- ${context.itemCount} itens na lista, ${context.doneCount} já registrados.`,
    );
    lines.push(`- Total previsto: ${money(context.total)}.`);
    lines.push(`- Gasto parcial: ${money(context.spent)}.`);

    if (context.budget !== null && context.budget > 0) {
      const pct = Math.round((context.spent / context.budget) * 100);
      const rest = context.budget - context.spent;
      lines.push(`- Teto: ${money(context.budget)} (${pct}% usado).`);
      if (pct >= 100) {
        lines.push(`⚠️ Você ultrapassou o teto em ${money(-rest)}.`);
      } else if (pct >= 80) {
        lines.push(`⚠️ Atenção: restam apenas ${money(rest)} até o teto.`);
      } else {
        lines.push(`Ainda restam ${money(rest)} até o teto.`);
      }
    } else {
      lines.push("- Sem teto de gastos definido. Toque em “Definir teto” para começar.");
    }

    lines.push("");
    lines.push(
      "Configure GEMINI_API_KEY no servidor para eu responder dúvidas e fazer contas de verdade.",
    );
    return {
      reply: lines.join("\n"),
      meta: staticMeta("chat", "mock", "mock", startedAt),
    };
  },
};
