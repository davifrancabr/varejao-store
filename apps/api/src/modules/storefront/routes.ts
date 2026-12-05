import { addCartItemSchema, updateCartItemSchema } from '@varejao-store/contracts/storefront';
import {
  storefrontCategoryListQuerySchema,
  storefrontProductListQuerySchema
} from '@varejao-store/contracts/storefront';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { resolveSession } from '../../lib/auth-guards';
import { parseWith } from '../../lib/validation';
import * as cartService from './cart-service';
import * as catalog from './catalog-service';

const slugParams = z.object({ slug: z.string().min(1).max(120) });
const variantParams = z.object({ variantId: z.string().uuid() });

async function cartContext(app: { auth: unknown }, request: { headers: Record<string, unknown> }) {
  // resolveSession expects a FastifyRequest-like shape; cast narrowly.
  const session = await resolveSession(app.auth as never, request as never);
  const guestToken = cartService.readGuestToken(
    typeof request.headers.cookie === 'string' ? request.headers.cookie : undefined
  );
  return {
    customerId: (session?.user?.id as string | undefined) ?? null,
    guestToken
  };
}

export const storefrontRoutes: FastifyPluginAsync = async app => {
  app.get('/v1/store/categories', async (request, reply) => {
    parseWith(storefrontCategoryListQuerySchema, request.query);
    const items = await catalog.listStorefrontCategories(app.db);
    return reply.send({ items });
  });

  app.get('/v1/store/products', async (request, reply) => {
    const query = parseWith(storefrontProductListQuerySchema, request.query);
    return reply.send(await catalog.listStorefrontProducts(app.db, query));
  });

  app.get('/v1/store/products/:slug', async (request, reply) => {
    const { slug } = parseWith(slugParams, request.params);
    return reply.send({ product: await catalog.getStorefrontProductBySlug(app.db, slug) });
  });

  app.get('/v1/store/cart', async (request, reply) => {
    const ctx = await cartContext(app, request);
    const result = await cartService.getCart(app.db, ctx);
    if (result.guestToken) {
      reply.setCookie(
        cartService.cartCookie.name,
        result.guestToken,
        cartService.cartCookie.options
      );
    }
    return reply.send({ cart: result.cart });
  });

  app.post('/v1/store/cart/items', async (request, reply) => {
    const ctx = await cartContext(app, request);
    const body = parseWith(addCartItemSchema, request.body);
    const result = await cartService.addCartItem(app.db, ctx, body);
    if (result.guestToken) {
      reply.setCookie(
        cartService.cartCookie.name,
        result.guestToken,
        cartService.cartCookie.options
      );
    }
    return reply.status(201).send({ cart: result.cart });
  });

  app.patch('/v1/store/cart/items/:variantId', async (request, reply) => {
    const ctx = await cartContext(app, request);
    const { variantId } = parseWith(variantParams, request.params);
    const body = parseWith(updateCartItemSchema, request.body);
    const result = await cartService.updateCartItem(app.db, ctx, variantId, body.quantity);
    if (result.guestToken) {
      reply.setCookie(
        cartService.cartCookie.name,
        result.guestToken,
        cartService.cartCookie.options
      );
    }
    return reply.send({ cart: result.cart });
  });

  app.delete('/v1/store/cart/items/:variantId', async (request, reply) => {
    const ctx = await cartContext(app, request);
    const { variantId } = parseWith(variantParams, request.params);
    const result = await cartService.removeCartItem(app.db, ctx, variantId);
    if (result.guestToken) {
      reply.setCookie(
        cartService.cartCookie.name,
        result.guestToken,
        cartService.cartCookie.options
      );
    }
    return reply.send({ cart: result.cart });
  });

  app.post('/v1/store/cart/merge', async (request, reply) => {
    const session = await resolveSession(app.auth as never, request as never);
    if (!session?.user?.id) {
      return reply.status(401).send({
        type: 'https://varejao.store/problems/unauthenticated',
        title: 'Unauthorized',
        status: 401,
        code: 'UNAUTHENTICATED',
        detail: 'Authentication required',
        traceId: request.id
      });
    }
    const guestToken = cartService.readGuestToken(
      typeof request.headers.cookie === 'string' ? request.headers.cookie : undefined
    );
    if (!guestToken) {
      const ctx = { customerId: session.user.id as string, guestToken: null };
      const result = await cartService.getCart(app.db, ctx);
      return reply.send({ cart: result.cart });
    }
    const cart = await cartService.mergeGuestCartIntoCustomer(
      app.db,
      session.user.id as string,
      guestToken
    );
    reply.clearCookie(cartService.cartCookie.name, { path: '/' });
    return reply.send({ cart });
  });
};
