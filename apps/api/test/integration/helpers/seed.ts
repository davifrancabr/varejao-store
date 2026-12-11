import { randomUUID } from 'node:crypto';

import {
  brands,
  categories,
  productVariants,
  products,
  stockLevels,
  warehouses,
  type Database
} from '@varejao-store/db';

export type Fixtures = {
  categoryId: string;
  brandId: string;
  productId: string;
  productVersion: number;
  variantId: string;
  warehouseId: string;
};

let sequence = 0;

/** Produces lowercase kebab-case tokens accepted by slugs and warehouse codes. */
export function unique(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence}`;
}

/** Identifiers used by the authorization matrix (guards run before any lookup). */
export function placeholderFixtures(): Fixtures {
  return {
    categoryId: randomUUID(),
    brandId: randomUUID(),
    productId: randomUUID(),
    productVersion: 1,
    variantId: randomUUID(),
    warehouseId: randomUUID()
  };
}

export async function seedFixtures(db: Database): Promise<Fixtures> {
  const [category] = await db
    .insert(categories)
    .values({ name: `Category ${unique('c')}`, slug: unique('category') })
    .returning({ id: categories.id });

  const [brand] = await db
    .insert(brands)
    .values({ name: `Brand ${unique('b')}`, slug: unique('brand') })
    .returning({ id: brands.id });

  const [product] = await db
    .insert(products)
    .values({
      brandId: brand!.id,
      name: `Product ${unique('p')}`,
      slug: unique('product'),
      status: 'active'
    })
    .returning({ id: products.id, version: products.version });

  const [variant] = await db
    .insert(productVariants)
    .values({
      productId: product!.id,
      sku: unique('sku'),
      name: `Variant ${unique('v')}`,
      priceCents: 1999
    })
    .returning({ id: productVariants.id });

  const [warehouse] = await db
    .insert(warehouses)
    .values({ name: `Warehouse ${unique('w')}`, code: unique('warehouse') })
    .returning({ id: warehouses.id });

  return {
    categoryId: category!.id,
    brandId: brand!.id,
    productId: product!.id,
    productVersion: product!.version,
    variantId: variant!.id,
    warehouseId: warehouse!.id
  };
}

export async function seedStockLevel(
  db: Database,
  variantId: string,
  warehouseId: string,
  onHand: number
): Promise<void> {
  await db.insert(stockLevels).values({ variantId, warehouseId, onHand, reserved: 0 });
}
