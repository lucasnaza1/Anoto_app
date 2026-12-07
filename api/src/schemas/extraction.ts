import { z } from "zod";

/** Base do preço identificada no documento. */
export const priceBasisSchema = z.enum([
  "per_unit",
  "per_kg",
  "per_g",
  "per_liter",
  "per_package",
  "total",
  "unknown",
]);

/** Unidade de medida identificada no documento. */
export const measureUnitSchema = z.enum([
  "un",
  "kg",
  "g",
  "l",
  "ml",
  "package",
  "unknown",
]);

/** Estado de revisão de uma sugestão. */
export const reviewStatusSchema = z.enum(["pending", "accepted", "rejected"]);

/** Confiança por campo (0–1) ou null quando desconhecida. */
export const fieldConfidenceSchema = z.object({
  name: z.number().min(0).max(1).nullable(),
  category: z.number().min(0).max(1).nullable(),
  unit: z.number().min(0).max(1).nullable(),
  price: z.number().min(0).max(1).nullable(),
});

/** Trecho de origem no documento, para conferência. */
export const extractSourceSchema = z.object({
  page: z.number().int().nullable(),
  text: z.string(),
  box: z.array(z.number()).optional(),
});

/**
 * Sugestão de produto extraída. Nunca entra na lista sem confirmação
 * explícita; campos sem sustentação no documento ficam null/unknown.
 */
export const extractedProductDraftSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  category: z.string().nullable(),
  measureUnit: measureUnitSchema,
  price: z.number().nonnegative().nullable(),
  priceBasis: priceBasisSchema,
  packageAmount: z.number().positive().nullable(),
  suggestedListQty: z.number().positive().nullable(),
  confidence: fieldConfidenceSchema,
  source: extractSourceSchema,
  reviewStatus: reviewStatusSchema,
});

/** Contrato de resposta do endpoint de extração. */
export const extractionResponseSchema = z.object({
  provider: z.string().min(1),
  drafts: z.array(extractedProductDraftSchema),
  warnings: z.array(z.string()),
});

export type PriceBasis = z.infer<typeof priceBasisSchema>;
export type MeasureUnit = z.infer<typeof measureUnitSchema>;
export type ExtractedProductDraft = z.infer<typeof extractedProductDraftSchema>;
export type ExtractionResponse = z.infer<typeof extractionResponseSchema>;
