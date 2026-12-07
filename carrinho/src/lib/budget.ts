import { brl } from "./format";

/** Faixa de alerta do teto de gastos. */
export type BudgetBand = "none" | "ok" | "warn" | "over";

/** A partir desta fração do teto, o AnotoAi avisa que está perto do limite. */
export const WARN_RATIO = 0.8;

/** Faixa do gasto em relação ao teto da lista. */
export function budgetBand(budget: number | null, spent: number): BudgetBand {
  if (!budget || budget <= 0) return "none";
  const ratio = spent / budget;
  if (ratio >= 1) return "over";
  if (ratio >= WARN_RATIO) return "warn";
  return "ok";
}

/** Mensagem curta do AnotoAi para a faixa atual. */
export function budgetMessage(
  budget: number,
  spent: number,
  band: BudgetBand,
): string {
  const rest = budget - spent;
  const pct = Math.round((spent / budget) * 100);
  if (band === "over") {
    return `Limite ultrapassado em ${brl(-rest)} (${pct}% do teto).`;
  }
  if (band === "warn") {
    return `Perto do limite: restam ${brl(rest)} (${pct}% do teto).`;
  }
  return `Dentro do teto: restam ${brl(rest)} (${pct}% do teto).`;
}
