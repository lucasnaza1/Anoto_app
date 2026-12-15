import type { ExtractedProductDraft } from "../../schemas/extraction.js";
import type { AiMeta } from "../../ai/types.js";
import type { OcrInput } from "../ocr/types.js";

/** Resultado da extração: sugestões mais os metadados de execução. */
export interface ExtractionResult {
  drafts: ExtractedProductDraft[];
  meta: AiMeta;
}

/**
 * Extração de ponta a ponta: recebe a imagem e devolve sugestões.
 * Cobre tanto o pipeline OCR + extrator quanto a leitura multimodal
 * direta pela IA, sem que a rota conheça a diferença.
 */
export interface ExtractionProvider {
  name: string;
  extract(input: OcrInput): Promise<ExtractionResult>;
}

/** Falha de configuração do serviço (ex.: chave de IA ausente). */
export class ExtractionConfigError extends Error {}
