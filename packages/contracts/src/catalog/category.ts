import { z } from 'zod';
import { idSchema, slugSchema } from './common';

export const categorySchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  name: z.string().min(1).max(120),
  slug: slugSchema,
  description: z.string().max(2000).nullable(),
  position: z.number().int().min(0),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable()
});
export type Category = z.infer<typeof categorySchema>;

export const createCategorySchema = z.object({
  parentId: idSchema.nullable().optional(),
  name: z.string().min(1).max(120),
  slug: slugSchema,
  description: z.string().max(2000).nullable().optional(),
  position: z.number().int().min(0).optional(),
  isActive: z.boolean().optional()
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine(v => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const categoryListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  parentId: idSchema.optional(),
  isActive: z.coerce.boolean().optional(),
  search: z.string().min(1).max(120).optional()
});
export type CategoryListQuery = z.infer<typeof categoryListQuerySchema>;
