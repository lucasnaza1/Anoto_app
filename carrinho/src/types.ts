export type Unit = "un" | "kg";
export type Mode = "plan" | "shop";

export interface Item {
  id: number;
  name: string;
  unit: Unit;
  /** Preço por unidade ou por kg */
  price: number;
  /** Quantidade (un) ou peso em kg */
  qty: number;
  /** Marcado no modo compras */
  done: boolean;
}

/** Uma lista de compras ativa, com seu próprio modo plan/shop. */
export interface ShoppingList {
  id: number;
  name: string;
  mode: Mode;
  items: Item[];
  /** Teto de gastos da lista em reais; ausente quando não definido. */
  budget?: number;
}

/** Cópia datada de uma compra concluída. */
export interface ArchivedList {
  id: number;
  name: string;
  /** Data da conclusão (epoch ms) */
  finishedAt: number;
  items: Item[];
}

export interface CarrinhoState {
  activeId: number;
  lists: ShoppingList[];
  archived: ArchivedList[];
}

/* ===== Importação por OCR/IA ===== */

/** Estado de revisão de uma sugestão extraída. */
export type ReviewStatus = "pending" | "accepted" | "rejected";

/** Base do preço extraído do documento. */
export type PriceBasis =
  | "per_unit"
  | "per_kg"
  | "per_g"
  | "per_liter"
  | "per_package"
  | "total"
  | "unknown";

/** Unidade de medida identificada no documento. */
export type MeasureUnit =
  | "un"
  | "kg"
  | "g"
  | "l"
  | "ml"
  | "package"
  | "unknown";

/** Confiança por campo (0–1) ou null quando desconhecida. */
export interface FieldConfidence {
  name: number | null;
  category: number | null;
  unit: number | null;
  price: number | null;
}

/** Trecho de origem no documento, para conferência. */
export interface ExtractSource {
  page: number | null;
  text: string;
  box?: number[];
}

/**
 * Sugestão de produto extraída, mantida separada de `Item`.
 * Nunca é inserida na lista sem confirmação explícita.
 */
export interface ExtractedProductDraft {
  id: string;
  name: string | null;
  category: string | null;
  measureUnit: MeasureUnit;
  price: number | null;
  priceBasis: PriceBasis;
  packageAmount: number | null;
  suggestedListQty: number | null;
  confidence: FieldConfidence;
  source: ExtractSource;
  reviewStatus: ReviewStatus;
}

/** Metadados de execução devolvidos pelo backend de IA. */
export interface AiMeta {
  task?: string;
  model?: string;
  provider?: string;
  requestId: string;
  durationMs?: number;
  attempts?: number;
  fallbackUsed?: boolean;
}

/** Erro padronizado do backend de IA. */
export interface AiError {
  code: string;
  message: string;
}

/** Envelope padrão de resposta das rotas de IA. */
export interface AiEnvelope<T> {
  success: boolean;
  data: T | null;
  meta: AiMeta;
  error: AiError | null;
}

/** Dados do endpoint de extração (corpo de `data`). */
export interface ExtractionData {
  drafts: ExtractedProductDraft[];
  warnings: string[];
}

/* ===== AnotoAi ===== */

/** Uma fala do chat do AnotoAi. */
export interface AssistantMessage {
  role: "user" | "assistant";
  text: string;
}

/** Retrato da lista ativa enviado ao AnotoAi como contexto. */
export interface AssistantContext {
  listName: string;
  mode: Mode;
  budget: number | null;
  spent: number;
  total: number;
  itemCount: number;
  doneCount: number;
  items: Array<Pick<Item, "name" | "unit" | "price" | "qty" | "done">>;
}
