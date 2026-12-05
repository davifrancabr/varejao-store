import { and, desc, eq, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { productVariants, products, type Database } from '@varejao-store/db';
import type {
  CreateProductVariantInput,
  UpdateProductVariantInput,
  VariantListQuery
} from '@varejao-store/contracts/catalog';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, conflict, notFound } from '../../lib/errors';

type VariantRow = typeof productVariants.$inferSelect;

function toVariant(row: VariantRow) {
  return {
    id: row.id,
    productId: row.productId,
    sku: row.sku,
    barcode: row.barcode,
    name: row.name,
    priceCents: Number(row.priceCents),
    compareAtPriceCents: row.compareAtPriceCents === null ? null : Number(row.compareAtPriceCents),
    costCents: row.costCents === null ? null : Number(row.costCents),
    currency: row.currency,
    weightGrams: row.weightGrams,
    widthMm: row.widthMm,
    heightMm: row.heightMm,
    depthMm: row.depthMm,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  };
}

function isPgError(error: unknown): error is { code?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

function mapVariantWriteError(error: unknown): never {
  if (isPgError(error) && error.code === '23505') {
    throw conflict('A variant with this SKU or barcode already exists');
  }
  if (isPgError(error) && error.code === '23503') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product reference');
  }
  throw error;
}

async function assertProductExists(db: Database, productId: string) {
  const [row] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.id, productId), isNull(products.deletedAt)))
    .limit(1);
  if (!row) throw new AppError(400, 'VALIDATION_ERROR', 'Product not found');
}

export async function listVariants(db: Database, query: VariantListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');
  const conditions: SQL[] = [isNull(productVariants.deletedAt)];
  if (query.productId) conditions.push(eq(productVariants.productId, query.productId));
  if (query.isActive !== undefined) conditions.push(eq(productVariants.isActive, query.isActive));
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      sql`(${productVariants.name} ilike ${pattern} or ${productVariants.sku} ilike ${pattern})`
    );
  }
  if (cursor) {
    conditions.push(
      or(
        lt(productVariants.createdAt, new Date(cursor.createdAt)),
        and(
          eq(productVariants.createdAt, new Date(cursor.createdAt)),
          lt(productVariants.id, cursor.id)
        )
      )!
    );
  }

  const rows = await db
    .select()
    .from(productVariants)
    .where(and(...conditions))
    .orderBy(desc(productVariants.createdAt), desc(productVariants.id))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toVariant);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null
  };
}

export async function getVariant(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(productVariants)
    .where(and(eq(productVariants.id, id), isNull(productVariants.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Variant not found');
  return toVariant(row);
}

export async function createVariant(
  db: Database,
  productId: string,
  input: CreateProductVariantInput
) {
  await assertProductExists(db, productId);
  try {
    const [row] = await db
      .insert(productVariants)
      .values({
        productId,
        sku: input.sku,
        barcode: input.barcode ?? null,
        name: input.name,
        priceCents: input.priceCents,
        compareAtPriceCents: input.compareAtPriceCents ?? null,
        costCents: input.costCents ?? null,
        currency: input.currency ?? 'BRL',
        weightGrams: input.weightGrams ?? null,
        widthMm: input.widthMm ?? null,
        heightMm: input.heightMm ?? null,
        depthMm: input.depthMm ?? null,
        isActive: input.isActive ?? true
      })
      .returning();
    return toVariant(row!);
  } catch (error) {
    mapVariantWriteError(error);
  }
}

export async function updateVariant(db: Database, id: string, input: UpdateProductVariantInput) {
  try {
    const [row] = await db
      .update(productVariants)
      .set({
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
        ...(input.compareAtPriceCents !== undefined
          ? { compareAtPriceCents: input.compareAtPriceCents }
          : {}),
        ...(input.costCents !== undefined ? { costCents: input.costCents } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
        ...(input.widthMm !== undefined ? { widthMm: input.widthMm } : {}),
        ...(input.heightMm !== undefined ? { heightMm: input.heightMm } : {}),
        ...(input.depthMm !== undefined ? { depthMm: input.depthMm } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      })
      .where(and(eq(productVariants.id, id), isNull(productVariants.deletedAt)))
      .returning();
    if (!row) throw notFound('Variant not found');
    return toVariant(row);
  } catch (error) {
    mapVariantWriteError(error);
  }
}

export async function archiveVariant(db: Database, id: string) {
  const [row] = await db
    .update(productVariants)
    .set({ deletedAt: new Date(), isActive: false })
    .where(and(eq(productVariants.id, id), isNull(productVariants.deletedAt)))
    .returning();
  if (!row) throw notFound('Variant not found');
  return toVariant(row);
}
