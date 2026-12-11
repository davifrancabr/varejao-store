import { sql } from 'drizzle-orm';
import type { Database } from '@varejao-store/db';

const TABLES = [
  'cart_items',
  'carts',
  'stock_reservations',
  'stock_movements',
  'stock_levels',
  'product_images',
  'variant_option_values',
  'product_option_values',
  'product_options',
  'product_variants',
  'product_categories',
  'products',
  'warehouses',
  'brands',
  'categories',
  'idempotency_keys',
  'audit_logs',
  'customer_addresses',
  'customer_profiles',
  'accounts',
  'sessions',
  'verifications',
  'users'
];

/**
 * Removes all application data while keeping the schema (and the Drizzle
 * migration bookkeeping) intact. The append-only row triggers do not fire for
 * TRUNCATE, so ledgers can be reset between test files.
 */
export async function truncateAll(db: Database): Promise<void> {
  await db.execute(sql.raw(`TRUNCATE TABLE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`));
}
