import { z } from 'zod';
import { idSchema } from './common';

const dimensionSchema = z.number().int().min(0).nullable().optional();

export const productVariantSchema = z.object({
  id: idSchema,
  productId: idSchema,
  sku: z.string().min(1).max(80),
  barcode: z.string().min(1).max(80).nullable(),
  name: z.string().min(1).max(200),
  priceCents: z.number().int().min(0),
  compareAtPriceCents: z.number().int().min(0).nullable(),
  costCents: z.number().int().min(0).nullable(),
  currency: z.string().length(3),
  weightGrams: z.number().int().min(0).nullable(),
  widthMm: z.number().int().min(0).nullable(),
  heightMm: z.number().int().min(0).nullable(),
  depthMm: z.number().int().min(0).nullable(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable()
});
export type ProductVariant = z.infer<typeof productVariantSchema>;

export const createProductVariantSchema = z.object({
  sku: z.string().min(1).max(80),
  barcode: z.string().min(1).max(80).nullable().optional(),
  name: z.string().min(1).max(200),
  priceCents: z.number().int().min(0),
  compareAtPriceCents: z.number().int().min(0).nullable().optional(),
  costCents: z.number().int().min(0).nullable().optional(),
  currency: z.string().length(3).default('BRL').optional(),
  weightGrams: dimensionSchema,
  widthMm: dimensionSchema,
  heightMm: dimensionSchema,
  depthMm: dimensionSchema,
  isActive: z.boolean().optional()
});
export type CreateProductVariantInput = z.infer<typeof createProductVariantSchema>;

export const updateProductVariantSchema = createProductVariantSchema
  .partial()
  .refine(v => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateProductVariantInput = z.infer<typeof updateProductVariantSchema>;

export const variantListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  productId: idSchema.optional(),
  isActive: z.coerce.boolean().optional(),
  search: z.string().min(1).max(120).optional()
});
export type VariantListQuery = z.infer<typeof variantListQuerySchema>;
