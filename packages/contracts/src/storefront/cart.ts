import { z } from 'zod';

import { idSchema } from '../catalog/common';

export const cartStatusSchema = z.enum(['active', 'abandoned', 'converted', 'expired']);
export type CartStatus = z.infer<typeof cartStatusSchema>;

export const addCartItemSchema = z.object({
  variantId: idSchema,
  quantity: z.number().int().min(1).max(99)
});
export type AddCartItemInput = z.infer<typeof addCartItemSchema>;

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(99)
});
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export const cartItemSchema = z.object({
  id: idSchema,
  variantId: idSchema,
  productId: idSchema,
  productSlug: z.string(),
  productName: z.string(),
  variantName: z.string(),
  sku: z.string(),
  quantity: z.number().int().min(1),
  unitPriceCents: z.number().int().min(0),
  lineTotalCents: z.number().int().min(0),
  currency: z.string().length(3),
  imageUrl: z.string().nullable(),
  availableQuantity: z.number().int().min(0),
  isAvailable: z.boolean()
});
export type CartItem = z.infer<typeof cartItemSchema>;

export const cartAdjustmentSchema = z.object({
  variantId: idSchema,
  requestedQuantity: z.number().int().min(1),
  appliedQuantity: z.number().int().min(0),
  reason: z.enum(['quantity_clamped', 'unavailable', 'merged'])
});
export type CartAdjustment = z.infer<typeof cartAdjustmentSchema>;

export const cartSchema = z.object({
  id: idSchema,
  status: cartStatusSchema,
  currency: z.string().length(3),
  items: z.array(cartItemSchema),
  itemCount: z.number().int().min(0),
  subtotalCents: z.number().int().min(0),
  updatedAt: z.string().datetime()
});
export type Cart = z.infer<typeof cartSchema>;

export const cartResponseSchema = z.object({
  cart: cartSchema,
  adjustments: z.array(cartAdjustmentSchema).optional()
});
export type CartResponse = z.infer<typeof cartResponseSchema>;
