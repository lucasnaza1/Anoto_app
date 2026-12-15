import type { AssistantContext } from "../../schemas/assistant.js";

/** Instrução fixa que define o papel e o tom do AnotoAi. */
export const SYSTEM_PROMPT = `Você é o AnotoAi, assistente do Anoto, um app de lista de compras em português do Brasil.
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
export function money(value: number): string {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

/** Converte o retrato da lista em um bloco de texto legível pelo modelo. */
export function formatContext(ctx: AssistantContext): string {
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
