/** Entrada de imagem entregue ao provedor de OCR. */
export interface OcrInput {
  data: Buffer;
  mimeType: string;
  filename?: string;
}

/** Bloco de texto reconhecido, com posição opcional na página. */
export interface OcrBlock {
  text: string;
  confidence: number | null;
  box?: number[];
}

/** Página reconhecida (índice base 1). */
export interface OcrPage {
  page: number;
  text: string;
  blocks: OcrBlock[];
}

/** Resultado bruto do OCR, pronto para a extração semântica. */
export interface OcrResult {
  provider: string;
  pages: OcrPage[];
}

/** Contrato de provedor de OCR. Trocar de fornecedor não afeta a rota. */
export interface OcrProvider {
  name: string;
  recognize(input: OcrInput): Promise<OcrResult>;
}
