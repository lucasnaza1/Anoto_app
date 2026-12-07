import { useEffect, useRef, useState } from "react";
import type {
  ExtractedProductDraft,
  Item,
  PriceBasis,
  Unit,
} from "../types";
import { brl, num, priceLabel, qtyFieldLabel } from "../lib/format";
import {
  ExtractionError,
  draftNeedsConversion,
  draftSuggestedUnit,
  extractFromImage,
} from "../lib/extraction";

type Step = "pick" | "loading" | "review" | "error";

/** Linha editável de revisão, derivada de um rascunho extraído. */
interface ReviewRow {
  draft: ExtractedProductDraft;
  accepted: boolean;
  name: string;
  price: string;
  qty: string;
  unit: Unit;
}

const BASIS_LABEL: Record<PriceBasis, string> = {
  per_unit: "por unidade",
  per_kg: "por kg",
  per_g: "por grama",
  per_liter: "por litro",
  per_package: "por embalagem",
  total: "valor total",
  unknown: "indefinido",
};

/** Constrói as linhas de revisão a partir das sugestões recebidas. */
function buildRows(drafts: ExtractedProductDraft[]): ReviewRow[] {
  return drafts.map((draft) => ({
    draft,
    // Entra marcado quando há um nome legível; o preço é referência e a
    // quantidade começa zerada (o usuário preenche conforme pede).
    accepted: draft.name !== null,
    name: draft.name ?? "",
    price: draft.price !== null ? String(draft.price).replace(".", ",") : "",
    qty: String(draft.suggestedListQty ?? 0).replace(".", ","),
    unit: draftSuggestedUnit(draft),
  }));
}

/**
 * Folha de importação por OCR/IA. Fluxo: escolher/capturar imagem →
 * processar → revisar sugestões → criar uma nova lista guardada em
 * "Minhas listas". Nada é salvo antes do usuário confirmar e a folha só
 * fecha quando o usuário pedir.
 */
export default function ImportSheet({
  onImport,
  onClose,
}: {
  onImport: (name: string, items: Array<Omit<Item, "id" | "done">>) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("pick");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function setPreview(file: File) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setPreviewUrl(url);
  }

  async function runExtraction(file: File) {
    setStep("loading");
    setError(null);
    setFileName(file.name || "image");
    setPreview(file);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await extractFromImage(file, { signal: controller.signal });
      setRows(buildRows(res.drafts));
      setWarnings(res.warnings);
      setStep("review");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStep("pick");
        return;
      }
      setError(
        err instanceof ExtractionError
          ? err.message
          : "Falha inesperada ao processar a imagem.",
      );
      setStep("error");
    } finally {
      abortRef.current = null;
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    if (file) void runExtraction(file);
  }

  function cancelLoading() {
    abortRef.current?.abort();
  }

  /** Editar qualquer campo marca a sugestão como aceita (intenção explícita). */
  function updateRow(index: number, patch: Partial<ReviewRow>) {
    setRows((rs) =>
      rs.map((r, i) => (i === index ? { ...r, accepted: true, ...patch } : r)),
    );
  }

  function toggleRow(index: number) {
    setRows((rs) =>
      rs.map((r, i) => (i === index ? { ...r, accepted: !r.accepted } : r)),
    );
  }

  const selected = rows.filter((r) => r.accepted).length;

  /** Nome sugerido para a lista guardada (renomeável depois no menu). */
  const defaultName = `Importada ${new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  })}`;

  function confirm() {
    const items: Array<Omit<Item, "id" | "done">> = rows
      .filter((r) => r.accepted && r.name.trim())
      .map((r) => ({
        name: r.name.trim(),
        unit: r.unit,
        price: num(r.price),
        // A quantidade começa zerada; o usuário adiciona conforme pede.
        qty: num(r.qty),
      }));
    if (items.length === 0) return;
    onImport(defaultName, items);
  }

  return (
    <div className="sheet-backdrop">
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Importar cardápio"
      >
        <div className="sheet-grip" aria-hidden="true" />
        <button
          type="button"
          className="import-close"
          aria-label="Fechar"
          onClick={onClose}
        >
          ×
        </button>

        {step === "pick" && (
          <>
            <h2 className="import-title">Importar cardápio</h2>
            <p className="import-note">
              Fotografe um cardápio, encarte ou catálogo. A imagem é enviada
              para processamento online e vira uma nova lista, guardada em
              “Minhas listas”, com os itens desmarcados e a quantidade zerada.
            </p>
            <div className="sheet-actions column">
              <button
                type="button"
                className="btn primary full"
                onClick={() => cameraRef.current?.click()}
              >
                Tirar foto
              </button>
              <button
                type="button"
                className="btn ghost full"
                onClick={() => galleryRef.current?.click()}
              >
                Escolher da galeria
              </button>
              <button type="button" className="btn ghost full" onClick={onClose}>
                Cancelar
              </button>
            </div>
          </>
        )}

        {step === "loading" && (
          <>
            {previewUrl && (
              <img className="import-preview" src={previewUrl} alt="" />
            )}
            <p className="import-note" aria-live="polite">
              Processando “{fileName}”…
            </p>
            <div className="sheet-actions">
              <button
                type="button"
                className="btn ghost full"
                onClick={cancelLoading}
              >
                Cancelar
              </button>
            </div>
          </>
        )}

        {step === "error" && (
          <>
            <h2 className="import-title">Não deu para importar</h2>
            <p className="import-note" role="alert">
              {error}
            </p>
            <div className="sheet-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setStep("pick")}
              >
                Tentar de novo
              </button>
              <button type="button" className="btn primary" onClick={onClose}>
                Fechar
              </button>
            </div>
          </>
        )}

        {step === "review" && (
          <>
            <h2 className="import-title">
              Revisar sugestões
              <span className="import-count">{rows.length}</span>
            </h2>
            {warnings.map((w) => (
              <p className="import-warn" key={w}>
                {w}
              </p>
            ))}

            {rows.length === 0 ? (
              <p className="import-note">
                Nenhum produto legível foi encontrado. Tente uma foto mais
                nítida.
              </p>
            ) : (
              <ul className="import-rows">
                {rows.map((row, i) => (
                  <li
                    key={row.draft.id}
                    className={row.accepted ? "import-row" : "import-row off"}
                  >
                    <div className="import-row-head">
                      <button
                        type="button"
                        className="import-check"
                        role="checkbox"
                        aria-checked={row.accepted}
                        aria-label={
                          row.accepted ? "Descartar sugestão" : "Aceitar sugestão"
                        }
                        onClick={() => toggleRow(i)}
                      >
                        {row.accepted ? "✓" : ""}
                      </button>
                      <input
                        className="import-name"
                        value={row.name}
                        onChange={(e) =>
                          updateRow(i, { name: e.target.value })
                        }
                        placeholder="Nome do item"
                        maxLength={60}
                        aria-label="Nome do item"
                      />
                      <span className="import-subtotal">
                        {brl(num(row.price) * (num(row.qty) || 0))}
                      </span>
                    </div>

                    <div className="row-2">
                      <label className="field">
                        <span>{priceLabel(row.unit)}</span>
                        <input
                          value={row.price}
                          onChange={(e) =>
                            updateRow(i, { price: e.target.value })
                          }
                          inputMode="decimal"
                          placeholder="0,00"
                        />
                      </label>
                      <label className="field">
                        <span>{qtyFieldLabel(row.unit)}</span>
                        <input
                          value={row.qty}
                          onChange={(e) => updateRow(i, { qty: e.target.value })}
                          inputMode="decimal"
                          placeholder={row.unit === "kg" ? "0,500" : "1"}
                        />
                      </label>
                    </div>

                    <div className="field">
                      <span>Tipo de venda</span>
                      <div className="segmented">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={row.unit === "un"}
                          className={row.unit === "un" ? "on" : ""}
                          onClick={() => updateRow(i, { unit: "un" })}
                        >
                          Unidade
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={row.unit === "kg"}
                          className={row.unit === "kg" ? "on" : ""}
                          onClick={() => updateRow(i, { unit: "kg" })}
                        >
                          Quilo (kg)
                        </button>
                      </div>
                    </div>

                    {draftNeedsConversion(row.draft) && (
                      <p className="import-warn">
                        No documento o preço é {BASIS_LABEL[row.draft.priceBasis]}
                        {row.draft.packageAmount
                          ? ` (${row.draft.packageAmount})`
                          : ""}
                        . Confirme o tipo de venda antes de adicionar.
                      </p>
                    )}

                    {row.draft.source.text && (
                      <p className="import-source">
                        “{row.draft.source.text}”
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="sheet-actions">
              <button type="button" className="btn ghost" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={selected === 0}
                onClick={confirm}
              >
                Criar lista com {selected}
              </button>
            </div>
          </>
        )}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={onPick}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          hidden
          onChange={onPick}
        />
      </div>
    </div>
  );
}
