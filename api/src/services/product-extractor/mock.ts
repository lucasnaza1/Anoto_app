import type {
  ExtractedProductDraft,
  MeasureUnit,
  PriceBasis,
} from "../../schemas/extraction.js";
import type { OcrResult } from "../ocr/types.js";
import type { ProductExtractor } from "./types.js";

/** Preço no fim da linha: "24,90", "1.234,56" ou "9.90". */
const PRICE_AT_END = /(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})\s*$/;

/** Tamanho de embalagem no nome: "5kg", "900ml", "1L", "500g". */
const PACKAGE = /(\d[\d.,]*)\s*(kg|g|ml|l)\b/i;

/**
 * Interpreta uma linha de encarte em uma sugestão de produto.
 * Não inventa dados: o que o texto não sustentar fica null/unknown.
 */
function parseLine(line: string, index: number): ExtractedProductDraft | null {
  const match = line.match(PRICE_AT_END);
  if (!match || match.index === undefined) return null;

  const name = line
    .slice(0, match.index)
    .replace(/[.\u2026\s]+$/u, "")
    .trim();
  if (!name) return null;

  const price = Number(match[1].replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(price) || price <= 0) return null;

  let measureUnit: MeasureUnit = "un";
  let priceBasis: PriceBasis = "per_unit";
  let packageAmount: number | null = null;

  if (/\(\s*kg\s*\)/i.test(name)) {
    measureUnit = "kg";
    priceBasis = "per_kg";
  } else {
    const pkg = name.match(PACKAGE);
    if (pkg) {
      const amount = Number(pkg[1].replace(/\./g, "").replace(",", "."));
      const raw = pkg[2].toLowerCase();
      measureUnit = raw === "kg" ? "kg" : raw === "g" ? "g" : raw === "ml" ? "ml" : "l";
      priceBasis = "per_package";
      packageAmount = Number.isFinite(amount) && amount > 0 ? amount : null;
    }
  }

  return {
    id: `mock-${index + 1}`,
    name,
    category: null,
    measureUnit,
    price,
    priceBasis,
    packageAmount,
    suggestedListQty: null,
    confidence: {
      name: 0.9,
      category: null,
      unit: 0.8,
      price: 0.95,
    },
    source: { page: 1, text: line.trim() },
    reviewStatus: "pending",
  };
}

/**
 * Extrator simulado: aplica um parsing determinístico de linhas
 * "nome ... preço". Serve de referência para o adaptador real de IA.
 */
export const mockProductExtractor: ProductExtractor = {
  name: "mock-extractor",
  async extractProducts(ocr: OcrResult): Promise<ExtractedProductDraft[]> {
    const lines = ocr.pages.flatMap((page) =>
      page.text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    );

    const drafts: ExtractedProductDraft[] = [];
    for (const [index, line] of lines.entries()) {
      const draft = parseLine(line, index);
      if (draft) drafts.push(draft);
    }
    return drafts;
  },
};
