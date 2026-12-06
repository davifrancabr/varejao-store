import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const catalogService = vi.hoisted(() => ({
  listStorefrontCategories: vi.fn(),
  listStorefrontProducts: vi.fn(),
  getStorefrontProductBySlug: vi.fn()
}));

const cartService = vi.hoisted(() => ({
  getCart: vi.fn(),
  addCartItem: vi.fn(),
  updateCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  mergeGuestCartIntoCustomer: vi.fn(),
  readGuestToken: vi.fn((cookieHeader?: string) => {
    if (!cookieHeader) return null;
    const match = cookieHeader.match(/(?:^|;\s*)varejao_cart=([^;]+)/);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  }),
  cartCookie: {
    name: 'varejao_cart',
    options: { path: '/', httpOnly: true, sameSite: 'lax' as const, secure: false, maxAge: 1000 }
  }
}));

const resolveSession = vi.hoisted(() => vi.fn());

vi.mock('../src/modules/storefront/catalog-service', () => catalogService);
vi.mock('../src/modules/storefront/cart-service', () => cartService);
vi.mock('../src/lib/auth-guards', () => ({
  resolveSession
}));

import { registerErrorHandlers } from '../src/plugins/error-handlers';
import { storefrontRoutes } from '../src/modules/storefront/routes';

function makeCart(overrides: Record<string, unknown> = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    status: 'active',
    currency: 'BRL',
    items: [],
    itemCount: 0,
    subtotalCents: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

describe('storefront routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    resolveSession.mockResolvedValue(null);

    app = Fastify();
    registerErrorHandlers(app);
    await app.register(cookie);
    app.decorate('db', {} as never);
    app.decorate('auth', {} as never);
    await app.register(storefrontRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists public categories', async () => {
    catalogService.listStorefrontCategories.mockResolvedValue([
      { id: 'c1', parentId: null, name: 'Bebidas', slug: 'bebidas', description: null, position: 0 }
    ]);

    const response = await app.inject({ method: 'GET', url: '/v1/store/categories' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      items: [
        {
          id: 'c1',
          parentId: null,
          name: 'Bebidas',
          slug: 'bebidas',
          description: null,
          position: 0
        }
      ]
    });
    expect(catalogService.listStorefrontCategories).toHaveBeenCalledWith(app.db);
  });

  it('lists products with parsed query', async () => {
    catalogService.listStorefrontProducts.mockResolvedValue({ items: [], nextCursor: null });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/store/products?search=arroz&sort=price_asc&limit=12'
    });

    expect(response.statusCode).toBe(200);
    expect(catalogService.listStorefrontProducts).toHaveBeenCalledWith(app.db, {
      search: 'arroz',
      sort: 'price_asc',
      limit: 12
    });
  });

  it('returns 400 for invalid product query', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/store/products?sort=invalid'
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  it('returns product detail by slug', async () => {
    catalogService.getStorefrontProductBySlug.mockResolvedValue({ id: 'p1', slug: 'arroz' });

    const response = await app.inject({ method: 'GET', url: '/v1/store/products/arroz' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ product: { id: 'p1', slug: 'arroz' } });
    expect(catalogService.getStorefrontProductBySlug).toHaveBeenCalledWith(app.db, 'arroz');
  });

  it('gets cart and sets guest cookie when created', async () => {
    cartService.getCart.mockResolvedValue({ cart: makeCart(), guestToken: 'guest-token-1' });

    const response = await app.inject({ method: 'GET', url: '/v1/store/cart' });

    expect(response.statusCode).toBe(200);
    expect(response.json().cart.id).toBe(makeCart().id);
    expect(response.headers['set-cookie']).toContain('varejao_cart=guest-token-1');
    expect(cartService.getCart).toHaveBeenCalledWith(app.db, {
      customerId: null,
      guestToken: null
    });
  });

  it('passes guest cookie token to cart service', async () => {
    cartService.getCart.mockResolvedValue({ cart: makeCart() });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/store/cart',
      headers: { cookie: 'varejao_cart=abc123' }
    });

    expect(response.statusCode).toBe(200);
    expect(cartService.getCart).toHaveBeenCalledWith(app.db, {
      customerId: null,
      guestToken: 'abc123'
    });
  });

  it('uses session customer for cart', async () => {
    resolveSession.mockResolvedValue({ user: { id: 'user-1' } });
    cartService.getCart.mockResolvedValue({ cart: makeCart() });

    const response = await app.inject({ method: 'GET', url: '/v1/store/cart' });

    expect(response.statusCode).toBe(200);
    expect(cartService.getCart).toHaveBeenCalledWith(app.db, {
      customerId: 'user-1',
      guestToken: null
    });
  });

  it('adds cart item', async () => {
    cartService.addCartItem.mockResolvedValue({
      cart: makeCart({ itemCount: 2, subtotalCents: 2000 }),
      guestToken: 'guest-token-2'
    });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/store/cart/items',
      payload: { variantId: '22222222-2222-4222-8222-222222222222', quantity: 2 }
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().cart.itemCount).toBe(2);
    expect(response.headers['set-cookie']).toContain('varejao_cart=guest-token-2');
    expect(cartService.addCartItem).toHaveBeenCalledWith(
      app.db,
      { customerId: null, guestToken: null },
      { variantId: '22222222-2222-4222-8222-222222222222', quantity: 2 }
    );
  });

  it('validates add cart item payload', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/store/cart/items',
      payload: { variantId: 'not-a-uuid', quantity: 0 }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(cartService.addCartItem).not.toHaveBeenCalled();
  });

  it('updates cart item quantity', async () => {
    cartService.updateCartItem.mockResolvedValue({ cart: makeCart({ itemCount: 3 }) });

    const response = await app.inject({
      method: 'PATCH',
      url: '/v1/store/cart/items/22222222-2222-4222-8222-222222222222',
      payload: { quantity: 3 }
    });

    expect(response.statusCode).toBe(200);
    expect(cartService.updateCartItem).toHaveBeenCalledWith(
      app.db,
      { customerId: null, guestToken: null },
      '22222222-2222-4222-8222-222222222222',
      3
    );
  });

  it('removes cart item', async () => {
    cartService.removeCartItem.mockResolvedValue({ cart: makeCart() });

    const response = await app.inject({
      method: 'DELETE',
      url: '/v1/store/cart/items/22222222-2222-4222-8222-222222222222'
    });

    expect(response.statusCode).toBe(200);
    expect(cartService.removeCartItem).toHaveBeenCalledWith(
      app.db,
      { customerId: null, guestToken: null },
      '22222222-2222-4222-8222-222222222222'
    );
  });

  it('rejects cart merge without session', async () => {
    const response = await app.inject({ method: 'POST', url: '/v1/store/cart/merge' });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(cartService.mergeGuestCartIntoCustomer).not.toHaveBeenCalled();
  });

  it('merges guest cart for authenticated customer and clears cookie', async () => {
    resolveSession.mockResolvedValue({ user: { id: 'user-1' } });
    cartService.mergeGuestCartIntoCustomer.mockResolvedValue(makeCart({ itemCount: 4 }));

    const response = await app.inject({
      method: 'POST',
      url: '/v1/store/cart/merge',
      headers: { cookie: 'varejao_cart=guest-token-1' }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().cart.itemCount).toBe(4);
    expect(cartService.mergeGuestCartIntoCustomer).toHaveBeenCalledWith(
      app.db,
      'user-1',
      'guest-token-1'
    );
    expect(response.headers['set-cookie']).toContain('varejao_cart=');
    expect(String(response.headers['set-cookie'])).toContain('Max-Age=0');
  });

  it('returns current cart on merge when no guest cookie exists', async () => {
    resolveSession.mockResolvedValue({ user: { id: 'user-1' } });
    cartService.getCart.mockResolvedValue({ cart: makeCart({ itemCount: 1 }) });

    const response = await app.inject({ method: 'POST', url: '/v1/store/cart/merge' });

    expect(response.statusCode).toBe(200);
    expect(cartService.mergeGuestCartIntoCustomer).not.toHaveBeenCalled();
    expect(cartService.getCart).toHaveBeenCalledWith(app.db, {
      customerId: 'user-1',
      guestToken: null
    });
  });
});
