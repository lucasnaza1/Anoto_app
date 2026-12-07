import { useEffect, useRef, useState } from "react";
import Dialog from "./Dialog";
import { brl, num } from "../lib/format";
import { WARN_RATIO } from "../lib/budget";

/** Diálogo numérico para definir ou remover o teto de gastos da lista. */
export default function BudgetPrompt({
  initial,
  onConfirm,
  onClear,
  onClose,
}: {
  initial: number | null;
  onConfirm: (budget: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(
    initial && initial > 0 ? String(initial).replace(".", ",") : "",
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const parsed = num(value);
  const valid = parsed > 0;

  return (
    <Dialog label="Teto de gastos" onClose={onClose}>
      <p>Teto de gastos desta lista</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onConfirm(parsed);
        }}
      >
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          aria-label="Valor do teto"
        />
        <p className="budget-hint">
          {valid
            ? `O AnotoAi avisa ao chegar em ${brl(parsed * WARN_RATIO)} (80% do teto).`
            : "Informe um valor maior que zero."}
        </p>
        <div className="sheet-actions">
          {initial && initial > 0 ? (
            <button
              type="button"
              className="btn ghost danger-text"
              onClick={onClear}
            >
              Remover teto
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn primary" disabled={!valid}>
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
