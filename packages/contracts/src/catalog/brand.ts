import { z } from 'zod';
import { idSchema, slugSchema } from './common';

export const brandSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  slug: slugSchema,
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable()
});
export type Brand = z.infer<typeof brandSchema>;

export const createBrandSchema = z.object({
  name: z.string().min(1).max(120),
  slug: slugSchema,
  isActive: z.boolean().optional()
});
export type CreateBrandInput = z.infer<typeof createBrandSchema>;

export const updateBrandSchema = createBrandSchema
  .partial()
  .refine(v => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;

export const brandListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  isActive: z.coerce.boolean().optional(),
  search: z.string().min(1).max(120).optional()
});
export type BrandListQuery = z.infer<typeof brandListQuerySchema>;
