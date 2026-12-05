import { z } from 'zod';
import { idSchema, stockMovementReasonSchema } from './common';

export const warehouseSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  code: z.string().min(1).max(40),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type Warehouse = z.infer<typeof warehouseSchema>;

export const createWarehouseSchema = z.object({
  name: z.string().min(1).max(120),
  code: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Code must be lowercase kebab-case'),
  isActive: z.boolean().optional()
});
export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;

export const updateWarehouseSchema = createWarehouseSchema
  .partial()
  .refine(v => Object.keys(v).length > 0, { message: 'At least one field must be provided' });
export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;

export const stockLevelSchema = z.object({
  variantId: idSchema,
  warehouseId: idSchema,
  onHand: z.number().int().min(0),
  reserved: z.number().int().min(0),
  available: z.number().int(),
  reorderPoint: z.number().int().min(0),
  updatedAt: z.string().datetime()
});
export type StockLevel = z.infer<typeof stockLevelSchema>;

export const adjustStockSchema = z.object({
  variantId: idSchema,
  warehouseId: idSchema,
  quantityDelta: z
    .number()
    .int()
    .refine(v => v !== 0, 'quantityDelta must not be zero'),
  reason: stockMovementReasonSchema,
  referenceType: z.string().min(1).max(60).optional(),
  referenceId: z.string().min(1).max(120).optional(),
  note: z.string().max(1000).optional()
});
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export const stockLevelListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  warehouseId: idSchema.optional(),
  variantId: idSchema.optional()
});
export type StockLevelListQuery = z.infer<typeof stockLevelListQuerySchema>;

export const stockMovementSchema = z.object({
  id: idSchema,
  variantId: idSchema,
  warehouseId: idSchema,
  quantityDelta: z.number().int(),
  reason: stockMovementReasonSchema,
  referenceType: z.string().nullable(),
  referenceId: z.string().nullable(),
  actorId: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string().datetime()
});
export type StockMovement = z.infer<typeof stockMovementSchema>;

export const stockMovementListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  warehouseId: idSchema.optional(),
  variantId: idSchema.optional(),
  reason: stockMovementReasonSchema.optional()
});
export type StockMovementListQuery = z.infer<typeof stockMovementListQuerySchema>;
