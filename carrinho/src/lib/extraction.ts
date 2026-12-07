import type { ExtractedProductDraft, ExtractionResponse, Unit } from "../types";

/**
 * Base da API. Vazio por padrão: o cliente chama `/api/*` no próprio
 * domínio (proxy no dev e reverse proxy em produção). Nunca expõe chaves.
 */
const API_BASE = import.meta.env.VITE_API_BASE ?? "";

/** Falha de extração com mensagem pronta para exibir à pessoa usuária. */
export class ExtractionError extends Error {}

/** Extrai a mensagem de erro da resposta, com fallback genérico. */
async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return body.error;
  } catch {
    /* corpo não-JSON */
  }
  if (res.status === 413) return "A imagem é grande demais para o serviço.";
  if (res.status === 415) return "Formato de arquivo não suportado.";
  return "Não foi possível processar a imagem agora.";
}

/**
 * Envia uma imagem para extração. Retorna as sugestões ainda não
 * confirmadas — nada é inserido na lista por esta chamada.
 */
export async function extractFromImage(
  file: File,
  opts: { signal?: AbortSignal } = {},
): Promise<ExtractionResponse> {
  const body = new FormData();
  body.append("file", file);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/extractions`, {
      method: "POST",
      body,
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ExtractionError(
      "Não foi possível falar com o serviço. Verifique a conexão.",
    );
  }

  if (!res.ok) throw new ExtractionError(await errorMessage(res));

  try {
    return (await res.json()) as ExtractionResponse;
  } catch {
    throw new ExtractionError("Resposta inesperada do serviço.");
  }
}

/**
 * Unidade sugerida para a lista. Só `un` e `kg` são representáveis hoje;
 * preço por kg/grama indica peso.
 */
export function draftSuggestedUnit(draft: ExtractedProductDraft): Unit {
  if (draft.priceBasis === "per_kg" || draft.priceBasis === "per_g") return "kg";
  if (draft.measureUnit === "kg" || draft.measureUnit === "g") return "kg";
  return "un";
}

/**
 * Indica se a base de preço não é diretamente representável no `Item`
 * atual (`un`/`kg`). Nesses casos a revisão exige conversão explícita.
 */
export function draftNeedsConversion(draft: ExtractedProductDraft): boolean {
  return draft.priceBasis !== "per_unit" && draft.priceBasis !== "per_kg";
}
