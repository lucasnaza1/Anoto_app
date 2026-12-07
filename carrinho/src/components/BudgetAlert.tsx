import { brl } from "../lib/format";
import { budgetBand, budgetMessage } from "../lib/budget";

/**
 * Faixa do AnotoAi sob a barra superior. Sem teto definido, vira um
 * convite para definir; com teto, mostra o consumo e muda de cor quando
 * o gasto se aproxima (amarelo) ou passa (vermelho) do limite.
 */
export default function BudgetAlert({
  budget,
  spent,
  onEdit,
}: {
  budget: number | null;
  spent: number;
  onEdit: () => void;
}) {
  if (!budget || budget <= 0) {
    return (
      <button type="button" className="budget budget-empty" onClick={onEdit}>
        <span className="budget-ai">AnotoAi</span>
        <span className="budget-msg">Definir teto de gastos</span>
      </button>
    );
  }

  const band = budgetBand(budget, spent);
  const pct = Math.min(100, Math.round((spent / budget) * 100));

  return (
    <div className="budget" data-band={band}>
      <div className="budget-info">
        <span className="budget-ai">AnotoAi</span>
        <span className="budget-msg">{budgetMessage(budget, spent, band)}</span>
        <button type="button" className="budget-edit" onClick={onEdit}>
          editar
        </button>
      </div>
      <div
        className="budget-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={Math.min(spent, budget)}
        aria-label={`Teto ${brl(budget)}`}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
