import { and, desc, eq, gt, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { categories, type Database } from '@varejao-store/db';
import type {
  CategoryListQuery,
  CreateCategoryInput,
  UpdateCategoryInput
} from '@varejao-store/contracts/catalog';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, conflict, notFound } from '../../lib/errors';

type CategoryRow = typeof categories.$inferSelect;

function toCategory(row: CategoryRow) {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    position: row.position,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  };
}

function isPgError(error: unknown): error is { code?: string; constraint?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

function mapCategoryWriteError(error: unknown): never {
  if (isPgError(error) && error.code === '23505') {
    throw conflict('A category with this slug already exists');
  }
  if (isPgError(error) && error.code === '23503') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid parent category');
  }
  throw error;
}

export async function listCategories(db: Database, query: CategoryListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');
  }

  const conditions: SQL[] = [isNull(categories.deletedAt)];
  if (query.parentId) conditions.push(eq(categories.parentId, query.parentId));
  if (query.isActive !== undefined) conditions.push(eq(categories.isActive, query.isActive));
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      sql`(${categories.name} ilike ${pattern} or ${categories.slug} ilike ${pattern})`
    );
  }
  if (cursor) {
    conditions.push(
      or(
        lt(categories.createdAt, new Date(cursor.createdAt)),
        and(eq(categories.createdAt, new Date(cursor.createdAt)), lt(categories.id, cursor.id))
      )!
    );
  }

  const rows = await db
    .select()
    .from(categories)
    .where(and(...conditions))
    .orderBy(desc(categories.createdAt), desc(categories.id))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toCategory);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null
  };
}

export async function getCategory(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Category not found');
  return toCategory(row);
}

export async function createCategory(db: Database, input: CreateCategoryInput) {
  try {
    const [row] = await db
      .insert(categories)
      .values({
        parentId: input.parentId ?? null,
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        position: input.position ?? 0,
        isActive: input.isActive ?? true
      })
      .returning();
    return toCategory(row!);
  } catch (error) {
    mapCategoryWriteError(error);
  }
}

export async function updateCategory(db: Database, id: string, input: UpdateCategoryInput) {
  try {
    const [row] = await db
      .update(categories)
      .set({
        ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();
    if (!row) throw notFound('Category not found');
    return toCategory(row);
  } catch (error) {
    mapCategoryWriteError(error);
  }
}

export async function archiveCategory(db: Database, id: string) {
  const [row] = await db
    .update(categories)
    .set({ deletedAt: new Date(), isActive: false })
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .returning();
  if (!row) throw notFound('Category not found');
  return toCategory(row);
}
