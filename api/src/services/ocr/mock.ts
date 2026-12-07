import type { OcrBlock, OcrInput, OcrProvider, OcrResult } from "./types.js";

/**
 * Texto simulado de um encarte, usado pelo provider mock. Mantém o
 * formato real (nome + preço alinhado à direita) para exercitar todo o
 * pipeline sem depender de credenciais externas.
 */
const SAMPLE_FLYER = `OFERTAS DA SEMANA

Arroz Branco Tipo 1 5kg .......... 24,90
Feijão Carioca 1kg .............. 8,49
Açúcar Refinado 1kg ............. 4,29
Óleo de Soja 900ml .............. 6,79
Leite Integral 1L ............... 5,49
Banana Prata (kg) ............... 6,99
Tomate Italiano (kg) ............ 9,90
Pão de Forma 500g ............... 7,25
Detergente Neutro 500ml ......... 3,49`;

/** Constrói blocos de texto a partir das linhas não vazias do encarte. */
function toBlocks(text: string): OcrBlock[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => ({ text: line, confidence: 0.9 }));
}

/**
 * Provider de OCR simulado. Ignora a imagem e devolve um texto de
 * encarte fixo — suficiente para desenvolver e testar o fluxo completo.
 */
export const mockOcrProvider: OcrProvider = {
  name: "mock-ocr",
  async recognize(_input: OcrInput): Promise<OcrResult> {
    return {
      provider: "mock-ocr",
      pages: [{ page: 1, text: SAMPLE_FLYER, blocks: toBlocks(SAMPLE_FLYER) }],
    };
  },
};
