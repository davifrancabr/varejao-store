import { z } from 'zod';

import { idSchema, slugSchema } from '../catalog/common';

export const storefrontCategorySchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  name: z.string(),
  slug: slugSchema,
  description: z.string().nullable(),
  position: z.number().int()
});
export type StorefrontCategory = z.infer<typeof storefrontCategorySchema>;

export const storefrontBrandSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: slugSchema
});
export type StorefrontBrand = z.infer<typeof storefrontBrandSchema>;

export const storefrontVariantSchema = z.object({
  id: idSchema,
  productId: idSchema,
  sku: z.string(),
  name: z.string(),
  priceCents: z.number().int().min(0),
  compareAtPriceCents: z.number().int().min(0).nullable(),
  currency: z.string().length(3),
  weightGrams: z.number().int().min(0).nullable(),
  widthMm: z.number().int().min(0).nullable(),
  heightMm: z.number().int().min(0).nullable(),
  depthMm: z.number().int().min(0).nullable(),
  availableQuantity: z.number().int().min(0),
  isActive: z.boolean()
});
export type StorefrontVariant = z.infer<typeof storefrontVariantSchema>;

export const storefrontImageSchema = z.object({
  id: idSchema,
  variantId: idSchema.nullable(),
  url: z.string().min(1),
  altText: z.string().nullable(),
  position: z.number().int()
});
export type StorefrontImage = z.infer<typeof storefrontImageSchema>;

export const storefrontProductListItemSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: slugSchema,
  description: z.string().nullable(),
  brand: storefrontBrandSchema.nullable(),
  categories: z.array(z.object({ id: idSchema, name: z.string(), slug: slugSchema })),
  minPriceCents: z.number().int().min(0).nullable(),
  maxPriceCents: z.number().int().min(0).nullable(),
  compareAtPriceCents: z.number().int().min(0).nullable(),
  currency: z.string().length(3),
  primaryImage: storefrontImageSchema.nullable(),
  available: z.boolean()
});
export type StorefrontProductListItem = z.infer<typeof storefrontProductListItemSchema>;

export const storefrontProductDetailSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: slugSchema,
  description: z.string().nullable(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  brand: storefrontBrandSchema.nullable(),
  categories: z.array(storefrontCategorySchema.pick({ id: true, name: true, slug: true })),
  images: z.array(storefrontImageSchema),
  variants: z.array(storefrontVariantSchema),
  available: z.boolean()
});
export type StorefrontProductDetail = z.infer<typeof storefrontProductDetailSchema>;

export const storefrontProductListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(48).default(24),
  category: slugSchema.optional(),
  brand: slugSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc']).default('newest')
});
export type StorefrontProductListQuery = z.infer<typeof storefrontProductListQuerySchema>;

export const storefrontCategoryListQuerySchema = z.object({
  parentId: idSchema.optional()
});
export type StorefrontCategoryListQuery = z.infer<typeof storefrontCategoryListQuerySchema>;
