import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { ShoppingList } from "../types";
import type { Theme } from "../lib/theme";
import { brl, subtotal } from "../lib/format";

const THEMES: Array<{ value: Theme; label: string }> = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
  { value: "auto", label: "Automático" },
];

/**
 * Menu principal (bottom sheet) aberto pelas "3 barrinhas" abaixo da lista:
 * aparência, teto de gastos, minhas listas e backup.
 */
export default function MainMenu({
  theme,
  onTheme,
  budget,
  onEditBudget,
  lists,
  activeId,
  onSwitch,
  onCreate,
  onRename,
  onDelete,
  onExport,
  onImport,
  onClose,
}: {
  theme: Theme;
  onTheme: (theme: Theme) => void;
  budget: number | null;
  onEditBudget: () => void;
  lists: ShoppingList[];
  activeId: number;
  onSwitch: (id: number) => void;
  onCreate: () => void;
  onRename: (list: ShoppingList) => void;
  onDelete: (list: ShoppingList) => void;
  onExport: () => void;
  onImport: (text: string) => boolean;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite reescolher o mesmo arquivo
    if (!file) return;
    setError(false);
    setPending(await file.text());
  }

  function confirmImport() {
    if (pending === null) return;
    if (onImport(pending)) {
      setPending(null);
      onClose();
    } else {
      setError(true);
      setPending(null);
    }
  }

  const hasBudget = budget !== null && budget > 0;

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="sheet menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="sheet-grip" aria-hidden="true" />
        <p className="menu-title">Menu</p>

        <section className="menu-sec">
          <p className="menu-head">Aparência</p>
          <div className="segmented three" role="radiogroup" aria-label="Aparência">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={theme === t.value}
                className={theme === t.value ? "on" : ""}
                onClick={() => onTheme(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className="menu-sec">
          <p className="menu-head">Limite de gastos</p>
          <button type="button" className="menu-row" onClick={onEditBudget}>
            <span>{hasBudget ? `Teto: ${brl(budget)}` : "Definir teto de gastos"}</span>
            <span className="menu-row-act">{hasBudget ? "editar" : "definir"}</span>
          </button>
        </section>

        <section className="menu-sec">
          <p className="menu-head">Minhas listas</p>
          <ul className="menu-lists">
            {lists.map((l) => (
              <li key={l.id} className={l.id === activeId ? "on" : ""}>
                <button
                  type="button"
                  className="menu-list"
                  role="menuitemradio"
                  aria-checked={l.id === activeId}
                  onClick={() => onSwitch(l.id)}
                >
                  <span className="menu-list-name">{l.name}</span>
                  <span className="menu-list-meta">
                    {l.items.length} itens ·{" "}
                    {brl(l.items.reduce((s, i) => s + subtotal(i), 0))}
                  </span>
                </button>
                <button
                  type="button"
                  className="menu-act"
                  aria-label={`Renomear ${l.name}`}
                  onClick={() => onRename(l)}
                >
                  renomear
                </button>
                <button
                  type="button"
                  className="menu-act danger-text"
                  aria-label={`Excluir ${l.name}`}
                  onClick={() => onDelete(l)}
                >
                  excluir
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="menu-new" onClick={onCreate}>
            + Nova lista
          </button>
        </section>

        <section className="menu-sec">
          <p className="menu-head">Backup</p>
          {pending !== null ? (
            <>
              <p className="menu-note">
                Importar substitui suas listas e o histórico de compras atuais.
                Continuar?
              </p>
              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setPending(null)}
                >
                  Cancelar
                </button>
                <button type="button" className="btn primary" onClick={confirmImport}>
                  Importar
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sheet-actions">
                <button type="button" className="btn ghost" onClick={onExport}>
                  Exportar listas
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => fileRef.current?.click()}
                >
                  Importar listas
                </button>
              </div>
              {error && (
                <p className="menu-note danger-text">
                  Arquivo inválido. Selecione um backup feito pelo Anoto.
                </p>
              )}
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={pick}
          />
        </section>
      </div>
    </div>
  );
}
