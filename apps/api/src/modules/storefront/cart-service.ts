import { createHash, randomBytes } from 'node:crypto';

import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  cartItems,
  carts,
  productImages,
  productVariants,
  products,
  stockLevels,
  type Database
} from '@varejao-store/db';
import type { Cart, CartAdjustment } from '@varejao-store/contracts/storefront';

import { AppError, notFound } from '../../lib/errors';

type Db = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'transaction'>;

const CART_COOKIE_NAME = 'varejao_cart';
const CART_TTL_DAYS = 30;

type CartRow = typeof carts.$inferSelect;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newToken(): string {
  return randomBytes(32).toString('base64url');
}

function mapImageUrl(storageKey: string): string {
  if (storageKey.startsWith('http://') || storageKey.startsWith('https://')) return storageKey;
  return `/images/${storageKey.replace(/^\/+/, '')}`;
}

function expiresAt(): Date {
  return new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
}

async function getActiveCartByCustomer(db: Db, customerId: string) {
  const [row] = await db
    .select()
    .from(carts)
    .where(and(eq(carts.customerId, customerId), eq(carts.status, 'active')))
    .limit(1);
  return row ?? null;
}

async function getActiveCartByGuestToken(db: Db, token: string) {
  const tokenHash = hashToken(token);
  const [row] = await db
    .select()
    .from(carts)
    .where(and(eq(carts.guestTokenHash, tokenHash), eq(carts.status, 'active')))
    .limit(1);
  return row ?? null;
}

async function createGuestCart(db: Db) {
  const token = newToken();
  const [row] = await db
    .insert(carts)
    .values({
      guestTokenHash: hashToken(token),
      status: 'active',
      currency: 'BRL',
      expiresAt: expiresAt()
    })
    .returning();
  return { cart: row!, token };
}

async function createCustomerCart(db: Db, customerId: string) {
  const [row] = await db
    .insert(carts)
    .values({
      customerId,
      status: 'active',
      currency: 'BRL',
      expiresAt: expiresAt()
    })
    .returning();
  return row!;
}

async function loadCartResponse(db: Db, cart: CartRow): Promise<Cart> {
  const rows = await db
    .select({
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
      productId: products.id,
      productSlug: products.slug,
      productName: products.name,
      variantName: productVariants.name,
      sku: productVariants.sku,
      unitPriceCents: productVariants.priceCents,
      currency: productVariants.currency,
      variantActive: productVariants.isActive,
      variantDeletedAt: productVariants.deletedAt,
      productStatus: products.status,
      productDeletedAt: products.deletedAt,
      availableQuantity:
        sql<number>`coalesce(sum(greatest(${stockLevels.onHand} - ${stockLevels.reserved}, 0)), 0)`.mapWith(
          Number
        )
    })
    .from(cartItems)
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .leftJoin(stockLevels, eq(stockLevels.variantId, cartItems.variantId))
    .where(eq(cartItems.cartId, cart.id))
    .groupBy(
      cartItems.variantId,
      cartItems.quantity,
      products.id,
      products.slug,
      products.name,
      productVariants.name,
      productVariants.sku,
      productVariants.priceCents,
      productVariants.currency,
      productVariants.isActive,
      productVariants.deletedAt,
      products.status,
      products.deletedAt
    );

  const variantIds = rows.map(r => r.variantId);
  const productIds = rows.map(r => r.productId);
  const imageRows =
    variantIds.length === 0
      ? []
      : await db
          .select({
            id: productImages.id,
            productId: productImages.productId,
            variantId: productImages.variantId,
            storageKey: productImages.storageKey,
            position: productImages.position
          })
          .from(productImages)
          .where(
            or(
              inArray(productImages.variantId, variantIds),
              and(inArray(productImages.productId, productIds), isNull(productImages.variantId))
            )
          )
          .orderBy(productImages.position);

  const imageByVariant = new Map<string, string>();
  const imageByProduct = new Map<string, string>();
  for (const img of imageRows) {
    const url = mapImageUrl(img.storageKey);
    if (img.variantId && !imageByVariant.has(img.variantId)) imageByVariant.set(img.variantId, url);
    if (!img.variantId && !imageByProduct.has(img.productId))
      imageByProduct.set(img.productId, url);
  }

  const items = rows.map(row => {
    const isAvailable =
      row.variantActive &&
      !row.variantDeletedAt &&
      row.productStatus === 'active' &&
      !row.productDeletedAt &&
      row.availableQuantity > 0;
    const unitPriceCents = Number(row.unitPriceCents);
    return {
      id: row.variantId, // cart item identity is (cart, variant)
      variantId: row.variantId,
      productId: row.productId,
      productSlug: row.productSlug,
      productName: row.productName,
      variantName: row.variantName,
      sku: row.sku,
      quantity: row.quantity,
      unitPriceCents,
      lineTotalCents: unitPriceCents * row.quantity,
      currency: row.currency,
      imageUrl: imageByVariant.get(row.variantId) ?? imageByProduct.get(row.productId) ?? null,
      availableQuantity: row.availableQuantity,
      isAvailable
    };
  });

  const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: cart.id,
    status: cart.status,
    currency: cart.currency,
    items,
    itemCount,
    subtotalCents,
    updatedAt: cart.updatedAt.toISOString()
  };
}

export type CartContext = {
  customerId: string | null;
  guestToken: string | null;
};

export type CartResolution = {
  cart: Cart;
  guestToken?: string; // set when a new guest cart was created
  adjustments?: CartAdjustment[];
};

export async function getOrCreateCart(db: Db, ctx: CartContext): Promise<CartResolution> {
  if (ctx.customerId) {
    const existing = await getActiveCartByCustomer(db, ctx.customerId);
    const cart = existing ?? (await createCustomerCart(db, ctx.customerId));
    return { cart: await loadCartResponse(db, cart) };
  }

  if (ctx.guestToken) {
    const existing = await getActiveCartByGuestToken(db, ctx.guestToken);
    if (existing) return { cart: await loadCartResponse(db, existing) };
  }

  const created = await createGuestCart(db);
  return { cart: await loadCartResponse(db, created.cart), guestToken: created.token };
}

export async function getCart(db: Db, ctx: CartContext): Promise<CartResolution> {
  // Same as getOrCreate for now; keeps storefront simple.
  return getOrCreateCart(db, ctx);
}

async function ensureCartRow(db: Db, ctx: CartContext) {
  if (ctx.customerId) {
    const existing = await getActiveCartByCustomer(db, ctx.customerId);
    if (existing) return { cart: existing, guestToken: undefined as string | undefined };
    return { cart: await createCustomerCart(db, ctx.customerId), guestToken: undefined };
  }
  if (ctx.guestToken) {
    const existing = await getActiveCartByGuestToken(db, ctx.guestToken);
    if (existing) return { cart: existing, guestToken: undefined as string | undefined };
  }
  const created = await createGuestCart(db);
  return { cart: created.cart, guestToken: created.token };
}

async function getVariantAvailability(db: Db, variantId: string) {
  const [row] = await db
    .select({
      id: productVariants.id,
      isActive: productVariants.isActive,
      deletedAt: productVariants.deletedAt,
      productStatus: products.status,
      productDeletedAt: products.deletedAt,
      availableQuantity:
        sql<number>`coalesce(sum(greatest(${stockLevels.onHand} - ${stockLevels.reserved}, 0)), 0)`.mapWith(
          Number
        )
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .leftJoin(stockLevels, eq(stockLevels.variantId, productVariants.id))
    .where(eq(productVariants.id, variantId))
    .groupBy(
      productVariants.id,
      productVariants.isActive,
      productVariants.deletedAt,
      products.status,
      products.deletedAt
    )
    .limit(1);
  return row ?? null;
}

function assertVariantSellable(variant: Awaited<ReturnType<typeof getVariantAvailability>>) {
  if (
    !variant ||
    variant.deletedAt ||
    !variant.isActive ||
    variant.productDeletedAt ||
    variant.productStatus !== 'active'
  ) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Variant is not available');
  }
}

export async function addCartItem(
  db: Db,
  ctx: CartContext,
  input: { variantId: string; quantity: number }
): Promise<CartResolution> {
  return (db as Database).transaction(async tx => {
    const { cart, guestToken } = await ensureCartRow(tx, ctx);
    const variant = await getVariantAvailability(tx, input.variantId);
    assertVariantSellable(variant);

    if ((variant?.availableQuantity ?? 0) <= 0) {
      throw new AppError(409, 'CONFLICT', 'Variant is out of stock');
    }

    const [existingItem] = await tx
      .select({ quantity: cartItems.quantity })
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, input.variantId)))
      .limit(1);

    const nextQty = (existingItem?.quantity ?? 0) + input.quantity;
    const maxAllowed = Math.min(99, variant!.availableQuantity);
    if (nextQty > maxAllowed) {
      throw new AppError(409, 'CONFLICT', 'Requested quantity exceeds available stock', [
        {
          field: 'quantity',
          code: 'insufficient_stock',
          message: `Only ${variant!.availableQuantity} unit(s) available`
        }
      ]);
    }

    if (existingItem) {
      await tx
        .update(cartItems)
        .set({ quantity: nextQty })
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, input.variantId)));
    } else {
      await tx.insert(cartItems).values({
        cartId: cart.id,
        variantId: input.variantId,
        quantity: input.quantity
      });
    }

    await tx.update(carts).set({ expiresAt: expiresAt() }).where(eq(carts.id, cart.id));
    const [freshCart] = await tx.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return { cart: await loadCartResponse(tx, freshCart ?? cart), guestToken };
  });
}

export async function updateCartItem(
  db: Db,
  ctx: CartContext,
  variantId: string,
  quantity: number
): Promise<CartResolution> {
  return (db as Database).transaction(async tx => {
    const { cart, guestToken } = await ensureCartRow(tx, ctx);

    const [existingItem] = await tx
      .select({ quantity: cartItems.quantity })
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)))
      .limit(1);

    if (!existingItem) throw notFound('Cart item not found');

    if (quantity === 0) {
      await tx
        .delete(cartItems)
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)));
    } else {
      const variant = await getVariantAvailability(tx, variantId);
      assertVariantSellable(variant);
      if ((variant?.availableQuantity ?? 0) <= 0) {
        throw new AppError(409, 'CONFLICT', 'Variant is out of stock');
      }
      const maxAllowed = Math.min(99, variant!.availableQuantity);
      if (quantity > maxAllowed) {
        throw new AppError(409, 'CONFLICT', 'Requested quantity exceeds available stock', [
          {
            field: 'quantity',
            code: 'insufficient_stock',
            message: `Only ${variant!.availableQuantity} unit(s) available`
          }
        ]);
      }
      await tx
        .update(cartItems)
        .set({ quantity })
        .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)));
    }

    await tx.update(carts).set({ expiresAt: expiresAt() }).where(eq(carts.id, cart.id));
    const [freshCart] = await tx.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return { cart: await loadCartResponse(tx, freshCart ?? cart), guestToken };
  });
}

export async function removeCartItem(
  db: Db,
  ctx: CartContext,
  variantId: string
): Promise<CartResolution> {
  return (db as Database).transaction(async tx => {
    const { cart, guestToken } = await ensureCartRow(tx, ctx);
    const deleted = await tx
      .delete(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)))
      .returning({ variantId: cartItems.variantId });
    if (deleted.length === 0) throw notFound('Cart item not found');

    await tx.update(carts).set({ expiresAt: expiresAt() }).where(eq(carts.id, cart.id));
    const [freshCart] = await tx.select().from(carts).where(eq(carts.id, cart.id)).limit(1);
    return { cart: await loadCartResponse(tx, freshCart ?? cart), guestToken };
  });
}

export async function mergeGuestCartIntoCustomer(
  db: Db,
  customerId: string,
  guestToken: string
): Promise<{ cart: Cart; adjustments: CartAdjustment[] }> {
  return (db as Database).transaction(async tx => {
    const guest = await getActiveCartByGuestToken(tx, guestToken);
    if (!guest) {
      const customerCart =
        (await getActiveCartByCustomer(tx, customerId)) ??
        (await createCustomerCart(tx, customerId));
      return { cart: await loadCartResponse(tx, customerCart), adjustments: [] };
    }

    const customerCart =
      (await getActiveCartByCustomer(tx, customerId)) ?? (await createCustomerCart(tx, customerId));

    const guestItems = await tx
      .select({ variantId: cartItems.variantId, quantity: cartItems.quantity })
      .from(cartItems)
      .where(eq(cartItems.cartId, guest.id));

    const adjustments: CartAdjustment[] = [];

    for (const item of guestItems) {
      const variant = await getVariantAvailability(tx, item.variantId);
      const isSellable =
        !!variant &&
        !variant.deletedAt &&
        variant.isActive &&
        !variant.productDeletedAt &&
        variant.productStatus === 'active';
      if (!isSellable || (variant?.availableQuantity ?? 0) <= 0) {
        adjustments.push({
          variantId: item.variantId,
          requestedQuantity: item.quantity,
          appliedQuantity: 0,
          reason: 'unavailable'
        });
        continue;
      }

      const [existing] = await tx
        .select({ quantity: cartItems.quantity })
        .from(cartItems)
        .where(and(eq(cartItems.cartId, customerCart.id), eq(cartItems.variantId, item.variantId)))
        .limit(1);
      const requested = (existing?.quantity ?? 0) + item.quantity;
      const maxAllowed = Math.min(99, variant!.availableQuantity);
      const nextQty = Math.min(requested, maxAllowed);
      if (nextQty <= 0) {
        adjustments.push({
          variantId: item.variantId,
          requestedQuantity: item.quantity,
          appliedQuantity: 0,
          reason: 'unavailable'
        });
        continue;
      }
      if (existing) {
        await tx
          .update(cartItems)
          .set({ quantity: nextQty })
          .where(
            and(eq(cartItems.cartId, customerCart.id), eq(cartItems.variantId, item.variantId))
          );
      } else {
        await tx.insert(cartItems).values({
          cartId: customerCart.id,
          variantId: item.variantId,
          quantity: nextQty
        });
      }
      if (nextQty !== requested) {
        adjustments.push({
          variantId: item.variantId,
          requestedQuantity: item.quantity,
          appliedQuantity: nextQty - (existing?.quantity ?? 0),
          reason: 'quantity_clamped'
        });
      }
    }

    await tx
      .update(carts)
      .set({ status: 'converted', guestTokenHash: null })
      .where(eq(carts.id, guest.id));
    const [fresh] = await tx.select().from(carts).where(eq(carts.id, customerCart.id)).limit(1);
    return { cart: await loadCartResponse(tx, fresh ?? customerCart), adjustments };
  });
}

export function createCartCookieOptions(nodeEnv: string) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: nodeEnv === 'production',
    maxAge: CART_TTL_DAYS * 24 * 60 * 60
  };
}

export const cartCookie = {
  name: CART_COOKIE_NAME
};

export function readGuestToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';').map(p => p.trim());
  for (const part of parts) {
    if (part.startsWith(`${CART_COOKIE_NAME}=`)) {
      const value = part.slice(CART_COOKIE_NAME.length + 1);
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}
