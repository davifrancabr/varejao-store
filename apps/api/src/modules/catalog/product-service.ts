import { and, desc, eq, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { productCategories, products, type Database } from '@varejao-store/db';
import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput
} from '@varejao-store/contracts/catalog';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, conflict, notFound } from '../../lib/errors';

type ProductRow = typeof products.$inferSelect;

function toProduct(row: ProductRow) {
  return {
    id: row.id,
    brandId: row.brandId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    status: row.status,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null
  };
}

function isPgError(error: unknown): error is { code?: string; constraint?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

function mapProductWriteError(error: unknown): never {
  if (isPgError(error) && error.code === '23505') {
    throw conflict('A product with this slug already exists');
  }
  if (isPgError(error) && error.code === '23503') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid brand or category reference');
  }
  throw error;
}

export async function listProducts(db: Database, query: ProductListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');

  const conditions: SQL[] = [];
  if (!query.includeDeleted) conditions.push(isNull(products.deletedAt));
  if (query.status) conditions.push(eq(products.status, query.status));
  if (query.brandId) conditions.push(eq(products.brandId, query.brandId));
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(sql`(${products.name} ilike ${pattern} or ${products.slug} ilike ${pattern})`);
  }
  if (query.categoryId) {
    conditions.push(
      sql`exists (select 1 from ${productCategories} pc where pc.product_id = ${products.id} and pc.category_id = ${query.categoryId})`
    );
  }
  if (cursor) {
    conditions.push(
      or(
        lt(products.createdAt, new Date(cursor.createdAt)),
        and(eq(products.createdAt, new Date(cursor.createdAt)), lt(products.id, cursor.id))
      )!
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const rows = await db
    .select()
    .from(products)
    .where(where)
    .orderBy(desc(products.createdAt), desc(products.id))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toProduct);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null
  };
}

export async function getProduct(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .limit(1);
  if (!row) throw notFound('Product not found');

  const categories = await db
    .select({ categoryId: productCategories.categoryId })
    .from(productCategories)
    .where(eq(productCategories.productId, id));

  return { ...toProduct(row), categoryIds: categories.map(c => c.categoryId) };
}

export async function createProduct(db: Database, input: CreateProductInput) {
  try {
    return await db.transaction(async tx => {
      const [row] = await tx
        .insert(products)
        .values({
          brandId: input.brandId ?? null,
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          status: input.status ?? 'draft',
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null
        })
        .returning();

      const categoryIds = [...new Set(input.categoryIds ?? [])];
      if (categoryIds.length > 0) {
        await tx
          .insert(productCategories)
          .values(categoryIds.map(categoryId => ({ productId: row!.id, categoryId })));
      }

      return { ...toProduct(row!), categoryIds };
    });
  } catch (error) {
    mapProductWriteError(error);
  }
}

export async function updateProduct(db: Database, id: string, input: UpdateProductInput) {
  try {
    return await db.transaction(async tx => {
      const [current] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, id), isNull(products.deletedAt)))
        .limit(1);
      if (!current) throw notFound('Product not found');
      if (current.version !== input.version) {
        throw new AppError(409, 'CONFLICT', 'Product version conflict');
      }

      const [row] = await tx
        .update(products)
        .set({
          ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
          version: current.version + 1
        })
        .where(
          and(eq(products.id, id), eq(products.version, input.version), isNull(products.deletedAt))
        )
        .returning();
      if (!row) throw new AppError(409, 'CONFLICT', 'Product version conflict');

      if (input.categoryIds !== undefined) {
        await tx.delete(productCategories).where(eq(productCategories.productId, id));
        const categoryIds = [...new Set(input.categoryIds)];
        if (categoryIds.length > 0) {
          await tx
            .insert(productCategories)
            .values(categoryIds.map(categoryId => ({ productId: id, categoryId })));
        }
      }

      const categories = await tx
        .select({ categoryId: productCategories.categoryId })
        .from(productCategories)
        .where(eq(productCategories.productId, id));

      return { ...toProduct(row), categoryIds: categories.map(c => c.categoryId) };
    });
  } catch (error) {
    mapProductWriteError(error);
  }
}

export async function archiveProduct(db: Database, id: string) {
  const [row] = await db
    .update(products)
    .set({ deletedAt: new Date(), status: 'archived' })
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .returning();
  if (!row) throw notFound('Product not found');
  return toProduct(row);
}
