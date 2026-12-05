import { and, desc, eq, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { brands, type Database } from '@varejao-store/db';
import type {
  BrandListQuery,
  CreateBrandInput,
  UpdateBrandInput
} from '@varejao-store/contracts/catalog';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, conflict, notFound } from '../../lib/errors';

type BrandRow = typeof brands.$inferSelect;

function toBrand(row: BrandRow) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  };
}

function isPgError(error: unknown): error is { code?: string; constraint?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

function mapBrandWriteError(error: unknown): never {
  if (isPgError(error) && error.code === '23505') {
    throw conflict('A brand with this slug or name already exists');
  }
  throw error;
}

export async function listBrands(db: Database, query: BrandListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');

  const conditions: SQL[] = [isNull(brands.deletedAt)];
  if (query.isActive !== undefined) conditions.push(eq(brands.isActive, query.isActive));
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(sql`(${brands.name} ilike ${pattern} or ${brands.slug} ilike ${pattern})`);
  }
  if (cursor) {
    conditions.push(
      or(
        lt(brands.createdAt, new Date(cursor.createdAt)),
        and(eq(brands.createdAt, new Date(cursor.createdAt)), lt(brands.id, cursor.id))
      )!
    );
  }

  const rows = await db
    .select()
    .from(brands)
    .where(and(...conditions))
    .orderBy(desc(brands.createdAt), desc(brands.id))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toBrand);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null
  };
}

export async function getBrand(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(brands)
    .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Brand not found');
  return toBrand(row);
}

export async function createBrand(db: Database, input: CreateBrandInput) {
  try {
    const [row] = await db
      .insert(brands)
      .values({ name: input.name, slug: input.slug, isActive: input.isActive ?? true })
      .returning();
    return toBrand(row!);
  } catch (error) {
    mapBrandWriteError(error);
  }
}

export async function updateBrand(db: Database, id: string, input: UpdateBrandInput) {
  try {
    const [row] = await db
      .update(brands)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      })
      .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
      .returning();
    if (!row) throw notFound('Brand not found');
    return toBrand(row);
  } catch (error) {
    mapBrandWriteError(error);
  }
}

export async function archiveBrand(db: Database, id: string) {
  const [row] = await db
    .update(brands)
    .set({ deletedAt: new Date(), isActive: false })
    .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
    .returning();
  if (!row) throw notFound('Brand not found');
  return toBrand(row);
}
