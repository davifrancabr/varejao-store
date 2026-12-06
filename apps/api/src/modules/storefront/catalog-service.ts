import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import {
  brands,
  categories,
  productCategories,
  productImages,
  productVariants,
  products,
  stockLevels,
  type Database
} from '@varejao-store/db';
import type { StorefrontProductListQuery } from '@varejao-store/contracts/storefront';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, notFound } from '../../lib/errors';

function mapImageUrl(storageKey: string): string {
  // Placeholder mapping until object storage/CDN is configured.
  if (storageKey.startsWith('http://') || storageKey.startsWith('https://')) return storageKey;
  return `/images/${storageKey.replace(/^\/+/, '')}`;
}

async function getCategoryIdBySlug(db: Database, slug: string): Promise<string | null> {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(eq(categories.slug, slug), eq(categories.isActive, true), isNull(categories.deletedAt))
    )
    .limit(1);
  return row?.id ?? null;
}

async function getBrandIdBySlug(db: Database, slug: string): Promise<string | null> {
  const [row] = await db
    .select({ id: brands.id })
    .from(brands)
    .where(and(eq(brands.slug, slug), eq(brands.isActive, true), isNull(brands.deletedAt)))
    .limit(1);
  return row?.id ?? null;
}

export async function listStorefrontCategories(db: Database) {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      position: categories.position
    })
    .from(categories)
    .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)))
    .orderBy(asc(categories.position), asc(categories.name));
  return rows;
}

export async function listStorefrontProducts(db: Database, query: StorefrontProductListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');
  if (cursor && cursor.sort !== query.sort) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Cursor does not match sort');
  }

  const conditions: SQL[] = [eq(products.status, 'active'), isNull(products.deletedAt)];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      sql`(${products.name} ilike ${pattern} or coalesce(${products.description}, '') ilike ${pattern})`
    );
  }

  if (query.brand) {
    const brandId = await getBrandIdBySlug(db, query.brand);
    if (!brandId) return { items: [], nextCursor: null };
    conditions.push(eq(products.brandId, brandId));
  }

  if (query.category) {
    const categoryId = await getCategoryIdBySlug(db, query.category);
    if (!categoryId) return { items: [], nextCursor: null };
    conditions.push(
      sql`exists (select 1 from ${productCategories} pc where pc.product_id = ${products.id} and pc.category_id = ${categoryId})`
    );
  }

  const minPrice = sql<number>`min(${productVariants.priceCents})`;
  const havingConditions: SQL[] = [];

  if (cursor) {
    const cursorDate = new Date(cursor.createdAt);
    if (query.sort === 'newest') {
      conditions.push(
        sql`(${products.createdAt} < ${cursorDate} or (${products.createdAt} = ${cursorDate} and ${products.id} < ${cursor.id}))`
      );
    } else if (query.sort === 'name_asc' && typeof cursor.name === 'string') {
      conditions.push(
        sql`(${products.name} > ${cursor.name} or (${products.name} = ${cursor.name} and ${products.createdAt} < ${cursorDate}) or (${products.name} = ${cursor.name} and ${products.createdAt} = ${cursorDate} and ${products.id} < ${cursor.id}))`
      );
    } else if (
      (query.sort === 'price_asc' || query.sort === 'price_desc') &&
      typeof cursor.priceCents === 'number'
    ) {
      const cmp = query.sort === 'price_asc' ? sql`>` : sql`<`;
      havingConditions.push(
        sql`(${minPrice} ${cmp} ${cursor.priceCents} or (${minPrice} = ${cursor.priceCents} and ${products.createdAt} < ${cursorDate}) or (${minPrice} = ${cursor.priceCents} and ${products.createdAt} = ${cursorDate} and ${products.id} < ${cursor.id}))`
      );
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');
    }
  }

  const baseQuery = db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      description: products.description,
      createdAt: products.createdAt,
      brandId: brands.id,
      brandName: brands.name,
      brandSlug: brands.slug,
      minPriceCents: sql<number | null>`min(${productVariants.priceCents})`.mapWith(Number),
      maxPriceCents: sql<number | null>`max(${productVariants.priceCents})`.mapWith(Number),
      compareAtPriceCents: sql<number | null>`max(${productVariants.compareAtPriceCents})`.mapWith(
        Number
      ),
      currency: sql<string>`coalesce(min(${productVariants.currency}), 'BRL')`,
      availableQuantity:
        sql<number>`coalesce(sum(greatest(${stockLevels.onHand} - ${stockLevels.reserved}, 0)), 0)`.mapWith(
          Number
        )
    })
    .from(products)
    .leftJoin(brands, and(eq(brands.id, products.brandId), isNull(brands.deletedAt)))
    .innerJoin(
      productVariants,
      and(
        eq(productVariants.productId, products.id),
        eq(productVariants.isActive, true),
        isNull(productVariants.deletedAt)
      )
    )
    .leftJoin(stockLevels, eq(stockLevels.variantId, productVariants.id))
    .where(and(...conditions))
    .groupBy(
      products.id,
      products.name,
      products.slug,
      products.description,
      products.createdAt,
      brands.id,
      brands.name,
      brands.slug
    );

  const filteredQuery =
    havingConditions.length > 0 ? baseQuery.having(and(...havingConditions)) : baseQuery;

  const rows = await filteredQuery
    .orderBy(
      ...(query.sort === 'name_asc'
        ? [asc(products.name), desc(products.createdAt), desc(products.id)]
        : query.sort === 'price_asc'
          ? [asc(minPrice), desc(products.createdAt), desc(products.id)]
          : query.sort === 'price_desc'
            ? [desc(minPrice), desc(products.createdAt), desc(products.id)]
            : [desc(products.createdAt), desc(products.id)])
    )
    .limit(query.limit + 1);

  const pageRows = rows.slice(0, query.limit);
  const productIds = pageRows.map(r => r.id);

  const categoryRows =
    productIds.length === 0
      ? []
      : await db
          .select({
            productId: productCategories.productId,
            id: categories.id,
            name: categories.name,
            slug: categories.slug
          })
          .from(productCategories)
          .innerJoin(
            categories,
            and(
              eq(categories.id, productCategories.categoryId),
              eq(categories.isActive, true),
              isNull(categories.deletedAt)
            )
          )
          .where(inArray(productCategories.productId, productIds));

  const imageRows =
    productIds.length === 0
      ? []
      : await db
          .select({
            id: productImages.id,
            productId: productImages.productId,
            variantId: productImages.variantId,
            storageKey: productImages.storageKey,
            altText: productImages.altText,
            position: productImages.position
          })
          .from(productImages)
          .where(and(inArray(productImages.productId, productIds), isNull(productImages.variantId)))
          .orderBy(asc(productImages.position), asc(productImages.createdAt));

  const categoriesByProduct = new Map<string, { id: string; name: string; slug: string }[]>();
  for (const row of categoryRows) {
    const list = categoriesByProduct.get(row.productId) ?? [];
    list.push({ id: row.id, name: row.name, slug: row.slug });
    categoriesByProduct.set(row.productId, list);
  }

  const imageByProduct = new Map<string, (typeof imageRows)[number]>();
  for (const row of imageRows) {
    if (!imageByProduct.has(row.productId)) imageByProduct.set(row.productId, row);
  }

  const items = pageRows.map(row => {
    const image = imageByProduct.get(row.id);
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      brand:
        row.brandId && row.brandName && row.brandSlug
          ? { id: row.brandId, name: row.brandName, slug: row.brandSlug }
          : null,
      categories: categoriesByProduct.get(row.id) ?? [],
      minPriceCents: row.minPriceCents,
      maxPriceCents: row.maxPriceCents,
      compareAtPriceCents: row.compareAtPriceCents,
      currency: row.currency,
      primaryImage: image
        ? {
            id: image.id,
            variantId: image.variantId,
            url: mapImageUrl(image.storageKey),
            altText: image.altText,
            position: image.position
          }
        : null,
      available: row.availableQuantity > 0
    };
  });

  const last = rows.length > query.limit ? pageRows[pageRows.length - 1] : null;
  return {
    items,
    nextCursor: last
      ? encodeCursor({
          sort: query.sort,
          createdAt: last.createdAt.toISOString(),
          id: last.id,
          ...(query.sort === 'name_asc' ? { name: last.name } : {}),
          ...(query.sort === 'price_asc' || query.sort === 'price_desc'
            ? { priceCents: last.minPriceCents ?? 0 }
            : {})
        })
      : null
  };
}

export async function getStorefrontProductBySlug(db: Database, slug: string) {
  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      description: products.description,
      seoTitle: products.seoTitle,
      seoDescription: products.seoDescription,
      brandId: brands.id,
      brandName: brands.name,
      brandSlug: brands.slug
    })
    .from(products)
    .leftJoin(brands, and(eq(brands.id, products.brandId), isNull(brands.deletedAt)))
    .where(and(eq(products.slug, slug), eq(products.status, 'active'), isNull(products.deletedAt)))
    .limit(1);

  if (!product) throw notFound('Product not found');

  const [categoryRows, imageRows, variantRows] = await Promise.all([
    db
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(productCategories)
      .innerJoin(
        categories,
        and(
          eq(categories.id, productCategories.categoryId),
          eq(categories.isActive, true),
          isNull(categories.deletedAt)
        )
      )
      .where(eq(productCategories.productId, product.id))
      .orderBy(asc(categories.name)),
    db
      .select({
        id: productImages.id,
        variantId: productImages.variantId,
        storageKey: productImages.storageKey,
        altText: productImages.altText,
        position: productImages.position
      })
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.position), asc(productImages.createdAt)),
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        name: productVariants.name,
        priceCents: productVariants.priceCents,
        compareAtPriceCents: productVariants.compareAtPriceCents,
        currency: productVariants.currency,
        weightGrams: productVariants.weightGrams,
        widthMm: productVariants.widthMm,
        heightMm: productVariants.heightMm,
        depthMm: productVariants.depthMm,
        isActive: productVariants.isActive,
        availableQuantity:
          sql<number>`coalesce(sum(greatest(${stockLevels.onHand} - ${stockLevels.reserved}, 0)), 0)`.mapWith(
            Number
          )
      })
      .from(productVariants)
      .leftJoin(stockLevels, eq(stockLevels.variantId, productVariants.id))
      .where(
        and(
          eq(productVariants.productId, product.id),
          eq(productVariants.isActive, true),
          isNull(productVariants.deletedAt)
        )
      )
      .groupBy(productVariants.id)
      .orderBy(asc(productVariants.priceCents), asc(productVariants.name))
  ]);

  const variants = variantRows.map(v => ({
    id: v.id,
    productId: v.productId,
    sku: v.sku,
    name: v.name,
    priceCents: Number(v.priceCents),
    compareAtPriceCents: v.compareAtPriceCents === null ? null : Number(v.compareAtPriceCents),
    currency: v.currency,
    weightGrams: v.weightGrams,
    widthMm: v.widthMm,
    heightMm: v.heightMm,
    depthMm: v.depthMm,
    availableQuantity: v.availableQuantity,
    isActive: v.isActive
  }));

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    brand:
      product.brandId && product.brandName && product.brandSlug
        ? { id: product.brandId, name: product.brandName, slug: product.brandSlug }
        : null,
    categories: categoryRows,
    images: imageRows.map(img => ({
      id: img.id,
      variantId: img.variantId,
      url: mapImageUrl(img.storageKey),
      altText: img.altText,
      position: img.position
    })),
    variants,
    available: variants.some(v => v.availableQuantity > 0)
  };
}
