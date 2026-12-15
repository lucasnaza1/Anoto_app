import { useEffect, useState } from "react";
import type { AssistantContext, Item, Mode, ShoppingList } from "./types";
import { brl, qtyLabel, subtotal } from "./lib/format";
import {
  addList,
  archiveList,
  createList,
  deleteArchive,
  deleteList,
  exportToJson,
  importFromJson,
  load,
  renameListIfNeeded,
  restoreArchive,
  save,
} from "./lib/storage";
import { applyTheme, loadTheme, type Theme } from "./lib/theme";
import PriceTag from "./components/PriceTag";
import Sheet from "./components/Sheet";
import Logo from "./components/Logo";
import Dialog from "./components/Dialog";
import ListMenu from "./components/ListMenu";
import ListPrompt from "./components/ListPrompt";
import ImportSheet from "./components/ImportSheet";
import BudgetAlert from "./components/BudgetAlert";
import BudgetPrompt from "./components/BudgetPrompt";
import AssistantChat from "./components/AssistantChat";
import MainMenu from "./components/MainMenu";

export default function App() {
  const [state, setState] = useState(load);
  const [sheetItem, setSheetItem] = useState<Item | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [prompt, setPrompt] = useState<
    | { kind: "create"; suggested: string }
    | { kind: "rename"; list: ShoppingList }
    | null
  >(null);
  const [confirmDeleteList, setConfirmDeleteList] = useState<ShoppingList | null>(null);
  const [finishDialog, setFinishDialog] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [budgetPrompt, setBudgetPrompt] = useState(false);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(loadTheme);

  useEffect(() => {
    save(state);
  }, [state]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const active =
    state.lists.find((l) => l.id === state.activeId) ?? state.lists[0];
  const { mode, items } = active;
  const total = items.reduce((s, i) => s + subtotal(i), 0);
  const inCart = items.filter((i) => i.done);
  const cartTotal = inCart.reduce((s, i) => s + subtotal(i), 0);
  const pending = items.length - inCart.length;
  const shopping = mode === "shop";
  const budget = active.budget ?? null;
  const assistantContext: AssistantContext = {
    listName: active.name,
    mode,
    budget,
    spent: cartTotal,
    total,
    itemCount: items.length,
    doneCount: inCart.length,
    items: items.slice(0, 60).map((i) => ({
      name: i.name,
      unit: i.unit,
      price: i.price,
      qty: i.qty,
      done: i.done,
    })),
  };

  /** Atualiza a lista ativa preservando as demais. */
  function patchActive(patch: Partial<ShoppingList> | ((l: ShoppingList) => ShoppingList)) {
    setState((s) => ({
      ...s,
      lists: s.lists.map((l) =>
        l.id === s.activeId
          ? typeof patch === "function"
            ? patch(l)
            : { ...l, ...patch }
          : l,
      ),
    }));
  }

  function setMode(mode: Mode) {
    patchActive({ mode });
  }

  function addItem(data: Omit<Item, "id" | "done">) {
    patchActive((l) => ({
      ...l,
      items: [...l.items, { ...data, id: Date.now(), done: false }],
    }));
  }

  /** Guarda a lista importada em "Minhas listas" sem trocar a ativa. */
  function importList(name: string, data: Array<Omit<Item, "id" | "done">>) {
    const base = Date.now();
    setState((s) =>
      addList(
        s,
        name,
        data.map((d, i) => ({ ...d, id: base + i, done: false })),
      ),
    );
  }

  function updateItem(id: number, data: Partial<Omit<Item, "id">>) {
    patchActive((l) => ({
      ...l,
      items: l.items.map((i) => (i.id === id ? { ...i, ...data } : i)),
    }));
  }

  function removeItem(id: number) {
    patchActive((l) => ({ ...l, items: l.items.filter((i) => i.id !== id) }));
  }

  function toggleDone(id: number) {
    patchActive((l) => ({
      ...l,
      items: l.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)),
    }));
  }

  function clearList() {
    patchActive({ items: [] });
    setConfirmClear(false);
  }

  function openSheet(item: Item | null) {
    setSheetItem(item);
    setSheetOpen(true);
  }

  /** Opções do diálogo de conclusão: arquivar e manter / só zerar. */
  function finishKeep() {
    setState((s) => archiveList(s, s.activeId));
    setFinishDialog(false);
  }

  /** Concluir apagando a lista por completo. */
  function finishDelete() {
    setState((s) => deleteList(s, s.activeId));
    setFinishDialog(false);
  }

  /** Baixa um arquivo JSON com todas as listas e compras arquivadas. */
  function exportBackup() {
    const blob = new Blob([exportToJson(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `anoto-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /** Substitui o estado atual pelo backup lido; devolve false se inválido. */
  function importBackup(text: string): boolean {
    const parsed = importFromJson(text);
    if (!parsed) return false;
    setState(parsed);
    return true;
  }

  return (
    <div className="app" data-mode={mode}>
      <header className="topbar">
        <button
          type="button"
          className="brand list-switch"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <img src="/marca.svg" alt="" width="28" height="28" />
          <span className="brand-titles">
            <span className="brand-app">Anoto</span>
            <span className="brand-list">
              {active.name}
              {shopping ? " · no mercado" : ""}
            </span>
          </span>
          <span className="brand-caret" aria-hidden="true">
            ▾
          </span>
        </button>

        {shopping ? (
          <button
            type="button"
            className="link"
            onClick={() => setMode("plan")}
          >
            Voltar à lista
          </button>
        ) : (
          <span className="topbar-actions">
            <button
              type="button"
              className="link"
              onClick={() => setImportOpen(true)}
            >
              Importar
            </button>
            {items.length > 0 && (
              <button
                type="button"
                className="link danger-text"
                onClick={() => setConfirmClear(true)}
              >
                Limpar
              </button>
            )}
          </span>
        )}
      </header>

      {menuOpen && (
        <ListMenu
          state={state}
          onSwitch={(id) => {
            setState((s) => ({ ...s, activeId: id }));
            setMenuOpen(false);
          }}
          onCreate={() => {
            setPrompt({ kind: "create", suggested: `Lista ${state.lists.length + 1}` });
            setMenuOpen(false);
          }}
          onRename={(list) => {
            setPrompt({ kind: "rename", list });
            setMenuOpen(false);
          }}
          onDelete={(list) => {
            setConfirmDeleteList(list);
            setMenuOpen(false);
          }}
          onRestoreArchive={(id) => {
            setState((s) => restoreArchive(s, id));
            setMenuOpen(false);
          }}
          onDeleteArchive={(id) => {
            setState((s) => deleteArchive(s, id));
          }}
          onClose={() => setMenuOpen(false)}
        />
      )}

      <BudgetAlert
        budget={budget}
        spent={cartTotal}
        onEdit={() => setBudgetPrompt(true)}
      />

      <div className="menubar">
        <button
          type="button"
          className="menu-btn"
          aria-haspopup="dialog"
          aria-expanded={mainMenuOpen}
          onClick={() => setMainMenuOpen(true)}
        >
          <span className="bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          Menu
        </button>
      </div>

      <main className="list" aria-label="Itens da lista">
        {items.length === 0 ? (
          <div className="empty">
            <Logo className="empty-logo" />
            <p>
              {shopping
                ? "Nada para comprar."
                : `“${active.name}” está vazia. Toque em + para adicionar o primeiro item.`}
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item) => {
              const st = subtotal(item);
              const row = (
                <>
                  <span
                    className={
                      item.done ? "item-name done-text" : "item-name"
                    }
                  >
                    {item.name}
                  </span>
                  <span className="item-detail">
                    {brl(item.price)} · {qtyLabel(item)}
                  </span>
                  <span className="item-subtotal">{brl(st)}</span>
                </>
              );

              return shopping ? (
                <li key={item.id}>
                  <button
                    type="button"
                    className="item item-check"
                    role="checkbox"
                    aria-checked={item.done}
                    onClick={() => toggleDone(item.id)}
                  >
                    <span className="check" aria-hidden="true">
                      {item.done ? "✓" : ""}
                    </span>
                    {row}
                  </button>
                  <button
                    type="button"
                    className="item-edit"
                    onClick={() => openSheet(item)}
                  >
                    editar
                  </button>
                </li>
              ) : (
                <li key={item.id}>
                  <button
                    type="button"
                    className="item"
                    onClick={() => openSheet(item)}
                  >
                    {row}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {shopping && items.length > 0 && (
        <div className="progress-wrap">
          <div className="progress-info">
            <span>
              {inCart.length} de {items.length} no carrinho
            </span>
            <span>{brl(cartTotal)}</span>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={items.length}
            aria-valuenow={inCart.length}
          >
            <span
              style={{ width: `${(inCart.length / items.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      <footer className="dock">
        <PriceTag
          label={shopping ? "No carrinho" : "Total"}
          value={shopping ? cartTotal : total}
        />
        {shopping ? (
          <button
            type="button"
            className="btn primary"
            disabled={items.length === 0}
            onClick={() => setFinishDialog(true)}
          >
            {pending > 0
              ? `Concluir · ${pending} pendente${pending > 1 ? "s" : ""}`
              : "Concluir compra"}
          </button>
        ) : (
          <button
            type="button"
            className="btn primary tagged"
            disabled={items.length === 0}
            onClick={() => setMode("shop")}
          >
            Iniciar Registros
          </button>
        )}
        <button
          type="button"
          className="fab"
          aria-label="Adicionar item"
          onClick={() => openSheet(null)}
        >
          +
        </button>
      </footer>

      <button
        type="button"
        className="ai-fab"
        aria-label="Falar com o AnotoAi"
        onClick={() => setAssistantOpen(true)}
      >
        AnotoAi
      </button>

      {confirmClear && (
        <Dialog label="Limpar lista" onClose={() => setConfirmClear(false)}>
          <p>Apagar todos os itens de “{active.name}”? Isso não pode ser desfeito.</p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => setConfirmClear(false)}
            >
              Cancelar
            </button>
            <button type="button" className="btn danger" onClick={clearList}>
              Apagar
            </button>
          </div>
        </Dialog>
      )}

      {confirmDeleteList && (
        <Dialog
          label="Excluir lista"
          onClose={() => setConfirmDeleteList(null)}
        >
          <p>
            Excluir a lista “{confirmDeleteList.name}” com{" "}
            {confirmDeleteList.items.length} itens? Isso não pode ser desfeito.
          </p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => setConfirmDeleteList(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setState((s) => deleteList(s, confirmDeleteList.id));
                setConfirmDeleteList(null);
              }}
            >
              Excluir
            </button>
          </div>
        </Dialog>
      )}

      {prompt && (
        <ListPrompt
          title={prompt.kind === "create" ? "Nova lista" : "Renomear lista"}
          initial={prompt.kind === "rename" ? prompt.list.name : prompt.suggested}
          confirmLabel={prompt.kind === "create" ? "Criar" : "Salvar"}
          onClose={() => setPrompt(null)}
          onConfirm={(name) => {
            setState((s) =>
              prompt.kind === "create"
                ? createList(s, name)
                : renameListIfNeeded(s, prompt.list.id, name),
            );
            setPrompt(null);
          }}
        />
      )}

      {finishDialog && (
        <Dialog label="Concluir compra" onClose={() => setFinishDialog(false)}>
          <p>
            {pending > 0
              ? `Ainda faltam ${pending} item${pending > 1 ? "s" : ""} no carrinho. Concluir mesmo assim? O que fazer com “${active.name}”?`
              : `Compra concluída! O que fazer com “${active.name}”?`}
          </p>
          <div className="sheet-actions column">
            <button
              type="button"
              className="btn primary full"
              onClick={finishKeep}
            >
              Arquivar compra e manter lista
            </button>
            <button
              type="button"
              className="btn ghost full"
              onClick={() => {
                patchActive((l) => ({
                  ...l,
                  mode: "plan",
                  items: l.items.map((i) => ({ ...i, done: false })),
                }));
                setFinishDialog(false);
              }}
            >
              Só zerar os itens marcados
            </button>
            <button
              type="button"
              className="btn ghost danger-text full"
              onClick={finishDelete}
            >
              Apagar esta lista
            </button>
          </div>
        </Dialog>
      )}

      {sheetOpen && (
        <Sheet
          item={sheetItem}
          onClose={() => setSheetOpen(false)}
          onDelete={() => {
            if (sheetItem) removeItem(sheetItem.id);
            setSheetOpen(false);
          }}
          onSave={(data) => {
            if (sheetItem) updateItem(sheetItem.id, data);
            else addItem(data);
            setSheetOpen(false);
          }}
        />
      )}

      {importOpen && (
        <ImportSheet
          onClose={() => setImportOpen(false)}
          onImport={(name, items) => {
            importList(name, items);
            setImportOpen(false);
          }}
        />
      )}

      {mainMenuOpen && (
        <MainMenu
          theme={theme}
          onTheme={setTheme}
          budget={budget}
          onEditBudget={() => {
            setMainMenuOpen(false);
            setBudgetPrompt(true);
          }}
          lists={state.lists}
          activeId={state.activeId}
          onSwitch={(id) => {
            setState((s) => ({ ...s, activeId: id }));
            setMainMenuOpen(false);
          }}
          onCreate={() => {
            setPrompt({ kind: "create", suggested: `Lista ${state.lists.length + 1}` });
            setMainMenuOpen(false);
          }}
          onRename={(list) => {
            setPrompt({ kind: "rename", list });
            setMainMenuOpen(false);
          }}
          onDelete={(list) => {
            setConfirmDeleteList(list);
            setMainMenuOpen(false);
          }}
          onExport={exportBackup}
          onImport={importBackup}
          onClose={() => setMainMenuOpen(false)}
        />
      )}

      {assistantOpen && (
        <AssistantChat
          context={assistantContext}
          onClose={() => setAssistantOpen(false)}
        />
      )}

      {budgetPrompt && (
        <BudgetPrompt
          initial={budget}
          onClose={() => setBudgetPrompt(false)}
          onClear={() => {
            patchActive({ budget: undefined });
            setBudgetPrompt(false);
          }}
          onConfirm={(value) => {
            patchActive({ budget: value });
            setBudgetPrompt(false);
          }}
        />
      )}
    </div>
  );
}
