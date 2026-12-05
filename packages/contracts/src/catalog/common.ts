import { z } from 'zod';

export const productStatusSchema = z.enum(['draft', 'active', 'archived']);
export type ProductStatus = z.infer<typeof productStatusSchema>;

export const stockMovementReasonSchema = z.enum([
  'initial_count',
  'purchase_receipt',
  'sale',
  'sale_cancelation',
  'return',
  'adjustment',
  'transfer_in',
  'transfer_out',
  'damage',
  'loss',
  'correction'
]);
export type StockMovementReason = z.infer<typeof stockMovementReasonSchema>;

export const stockReservationStatusSchema = z.enum(['active', 'confirmed', 'released', 'expired']);
export type StockReservationStatus = z.infer<typeof stockReservationStatusSchema>;

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case');

export const idSchema = z.string().uuid();
export type Id = z.infer<typeof idSchema>;
