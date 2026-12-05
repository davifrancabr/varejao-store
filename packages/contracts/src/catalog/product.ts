import { z } from 'zod';
import { idSchema, productStatusSchema, slugSchema } from './common';

export const productSchema = z.object({
  id: idSchema,
  brandId: idSchema.nullable(),
  name: z.string().min(1).max(200),
  slug: slugSchema,
  description: z.string().max(10000).nullable(),
  status: productStatusSchema,
  seoTitle: z.string().max(200).nullable(),
  seoDescription: z.string().max(500).nullable(),
  version: z.number().int().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable()
});
export type Product = z.infer<typeof productSchema>;

export const createProductSchema = z.object({
  brandId: idSchema.nullable().optional(),
  name: z.string().min(1).max(200),
  slug: slugSchema,
  description: z.string().max(10000).nullable().optional(),
  status: productStatusSchema.optional(),
  seoTitle: z.string().max(200).nullable().optional(),
  seoDescription: z.string().max(500).nullable().optional(),
  categoryIds: z.array(idSchema).max(50).optional()
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = createProductSchema
  .partial()
  .extend({ version: z.number().int().min(1) })
  .refine(v => Object.keys(v).some(k => k !== 'version'), {
    message: 'At least one field must be provided'
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const productListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: productStatusSchema.optional(),
  brandId: idSchema.optional(),
  categoryId: idSchema.optional(),
  search: z.string().min(1).max(120).optional(),
  includeDeleted: z.coerce.boolean().optional()
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
