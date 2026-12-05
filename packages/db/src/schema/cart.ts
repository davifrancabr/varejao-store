import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core';

import { users } from './auth';
import { productVariants } from './catalog';
import { timestamps, uuidPrimaryKey } from './columns';

export const cartStatusEnum = pgEnum('cart_status', [
  'active',
  'abandoned',
  'converted',
  'expired'
]);

export const carts = pgTable(
  'carts',
  {
    id: uuidPrimaryKey(),
    customerId: text('customer_id').references(() => users.id, { onDelete: 'set null' }),
    guestTokenHash: text('guest_token_hash'),
    status: cartStatusEnum('status').notNull().default('active'),
    currency: text('currency').notNull().default('BRL'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    index('carts_customer_id_idx').on(table.customerId),
    index('carts_status_idx').on(table.status),
    index('carts_expires_at_idx').on(table.expiresAt),
    uniqueIndex('carts_active_customer_uq')
      .on(table.customerId)
      .where(sql`${table.status} = 'active' and ${table.customerId} is not null`),
    uniqueIndex('carts_guest_token_hash_uq')
      .on(table.guestTokenHash)
      .where(sql`${table.guestTokenHash} is not null`)
  ]
);

export const cartItems = pgTable(
  'cart_items',
  {
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt
  },
  table => [
    primaryKey({ columns: [table.cartId, table.variantId], name: 'cart_items_pk' }),
    index('cart_items_variant_id_idx').on(table.variantId),
    check('cart_items_quantity_positive', sql`${table.quantity} > 0`)
  ]
);
