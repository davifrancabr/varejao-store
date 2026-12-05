import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core';

import { users } from './auth';
import { timestamps, uuidPrimaryKey } from './columns';

export const productStatusEnum = pgEnum('product_status', ['draft', 'active', 'archived']);
export const stockMovementReasonEnum = pgEnum('stock_movement_reason', [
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
export const stockReservationStatusEnum = pgEnum('stock_reservation_status', [
  'active',
  'confirmed',
  'released',
  'expired'
]);

export const categories = pgTable(
  'categories',
  {
    id: uuidPrimaryKey(),
    parentId: uuid('parent_id'),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    position: integer('position').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  table => [
    uniqueIndex('categories_slug_uq').on(table.slug),
    index('categories_parent_id_idx').on(table.parentId),
    index('categories_active_idx').on(table.isActive),
    foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id],
      name: 'categories_parent_id_fk'
    }).onDelete('restrict')
  ]
);

export const brands = pgTable(
  'brands',
  {
    id: uuidPrimaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  table => [
    uniqueIndex('brands_slug_uq').on(table.slug),
    uniqueIndex('brands_name_uq').on(table.name)
  ]
);

export const products = pgTable(
  'products',
  {
    id: uuidPrimaryKey(),
    brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    status: productStatusEnum('status').notNull().default('draft'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    version: integer('version').notNull().default(1),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  table => [
    uniqueIndex('products_slug_uq').on(table.slug),
    index('products_brand_id_idx').on(table.brandId),
    index('products_status_idx').on(table.status),
    index('products_deleted_at_idx').on(table.deletedAt),
    check('products_version_positive', sql`${table.version} >= 1`)
  ]
);

export const productCategories = pgTable(
  'product_categories',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' })
  },
  table => [
    primaryKey({ columns: [table.productId, table.categoryId], name: 'product_categories_pk' }),
    index('product_categories_category_id_idx').on(table.categoryId)
  ]
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuidPrimaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    sku: text('sku').notNull(),
    barcode: text('barcode'),
    name: text('name').notNull(),
    priceCents: bigint('price_cents', { mode: 'number' }).notNull(),
    compareAtPriceCents: bigint('compare_at_price_cents', { mode: 'number' }),
    costCents: bigint('cost_cents', { mode: 'number' }),
    currency: char('currency', { length: 3 }).notNull().default('BRL'),
    weightGrams: integer('weight_grams'),
    widthMm: integer('width_mm'),
    heightMm: integer('height_mm'),
    depthMm: integer('depth_mm'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  table => [
    uniqueIndex('product_variants_sku_uq').on(table.sku),
    uniqueIndex('product_variants_barcode_uq')
      .on(table.barcode)
      .where(sql`${table.barcode} is not null`),
    index('product_variants_product_id_idx').on(table.productId),
    index('product_variants_active_idx').on(table.isActive),
    check('product_variants_price_non_negative', sql`${table.priceCents} >= 0`),
    check(
      'product_variants_compare_at_non_negative',
      sql`${table.compareAtPriceCents} is null or ${table.compareAtPriceCents} >= 0`
    ),
    check(
      'product_variants_cost_non_negative',
      sql`${table.costCents} is null or ${table.costCents} >= 0`
    ),
    check(
      'product_variants_weight_non_negative',
      sql`${table.weightGrams} is null or ${table.weightGrams} >= 0`
    )
  ]
);

export const productOptions = pgTable(
  'product_options',
  {
    id: uuidPrimaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    uniqueIndex('product_options_product_name_uq').on(table.productId, table.name),
    index('product_options_product_id_idx').on(table.productId)
  ]
);

export const productOptionValues = pgTable(
  'product_option_values',
  {
    id: uuidPrimaryKey(),
    optionId: uuid('option_id')
      .notNull()
      .references(() => productOptions.id, { onDelete: 'cascade' }),
    value: text('value').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    uniqueIndex('product_option_values_option_value_uq').on(table.optionId, table.value),
    index('product_option_values_option_id_idx').on(table.optionId)
  ]
);

export const variantOptionValues = pgTable(
  'variant_option_values',
  {
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    optionValueId: uuid('option_value_id')
      .notNull()
      .references(() => productOptionValues.id, { onDelete: 'restrict' })
  },
  table => [
    primaryKey({
      columns: [table.variantId, table.optionValueId],
      name: 'variant_option_values_pk'
    }),
    index('variant_option_values_option_value_id_idx').on(table.optionValueId)
  ]
);

export const productImages = pgTable(
  'product_images',
  {
    id: uuidPrimaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    storageKey: text('storage_key').notNull(),
    altText: text('alt_text'),
    position: integer('position').notNull().default(0),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    index('product_images_product_id_idx').on(table.productId),
    index('product_images_variant_id_idx').on(table.variantId)
  ]
);

export const warehouses = pgTable(
  'warehouses',
  {
    id: uuidPrimaryKey(),
    name: text('name').notNull(),
    code: text('code').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [uniqueIndex('warehouses_code_uq').on(table.code)]
);

export const stockLevels = pgTable(
  'stock_levels',
  {
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    reorderPoint: integer('reorder_point').notNull().default(0),
    updatedAt: timestamps.updatedAt
  },
  table => [
    primaryKey({ columns: [table.variantId, table.warehouseId], name: 'stock_levels_pk' }),
    index('stock_levels_warehouse_id_idx').on(table.warehouseId),
    check('stock_levels_on_hand_non_negative', sql`${table.onHand} >= 0`),
    check('stock_levels_reserved_non_negative', sql`${table.reserved} >= 0`),
    check('stock_levels_reserved_lte_on_hand', sql`${table.reserved} <= ${table.onHand}`),
    check('stock_levels_reorder_non_negative', sql`${table.reorderPoint} >= 0`)
  ]
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuidPrimaryKey(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    quantityDelta: integer('quantity_delta').notNull(),
    reason: stockMovementReasonEnum('reason').notNull(),
    referenceType: text('reference_type'),
    referenceId: text('reference_id'),
    actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
    note: text('note'),
    createdAt: timestamps.createdAt
  },
  table => [
    index('stock_movements_variant_warehouse_created_idx').on(
      table.variantId,
      table.warehouseId,
      table.createdAt
    ),
    index('stock_movements_reference_idx').on(table.referenceType, table.referenceId),
    index('stock_movements_actor_id_idx').on(table.actorId),
    check('stock_movements_quantity_not_zero', sql`${table.quantityDelta} <> 0`)
  ]
);

export const stockReservations = pgTable(
  'stock_reservations',
  {
    id: uuidPrimaryKey(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    // order_id FK will be added when orders table exists (phase 3).
    orderId: uuid('order_id'),
    quantity: integer('quantity').notNull(),
    status: stockReservationStatusEnum('status').notNull().default('active'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    index('stock_reservations_variant_warehouse_status_idx').on(
      table.variantId,
      table.warehouseId,
      table.status
    ),
    index('stock_reservations_order_id_idx').on(table.orderId),
    index('stock_reservations_expires_at_idx').on(table.expiresAt),
    check('stock_reservations_quantity_positive', sql`${table.quantity} > 0`)
  ]
);
