import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { buildApp } from '../../src/app';
import { truncateAll } from './helpers/database';
import { createTestEnv } from './helpers/env';
import { placeholderFixtures, seedFixtures, unique, type Fixtures } from './helpers/seed';
import { createSession, type TestSession } from './helpers/users';

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type ForbiddenStaffRole = 'sales' | 'stock_clerk';

type AdminRoute = {
  label: string;
  method: HttpMethod;
  request: (fixtures: Fixtures) => {
    url: string;
    payload?: object;
    headers?: Record<string, string>;
  };
  authorizedStatus: number;
  /**
   * Staff role that is authenticated but does not hold the route permission.
   * Read-only routes are accessible to every staff role, so they only assert
   * the customer 403 case.
   */
  forbiddenStaffRole?: ForbiddenStaffRole;
};

const routes: AdminRoute[] = [
  {
    label: 'reports overview',
    method: 'GET',
    request: () => ({ url: '/v1/admin/reports/overview' }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'categories list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/categories' }),
    authorizedStatus: 200
  },
  {
    label: 'categories create',
    method: 'POST',
    request: () => ({
      url: '/v1/admin/categories',
      payload: { name: `Created ${unique('c')}`, slug: unique('created-category') }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'categories get',
    method: 'GET',
    request: fixtures => ({ url: `/v1/admin/categories/${fixtures.categoryId}` }),
    authorizedStatus: 200
  },
  {
    label: 'categories update',
    method: 'PATCH',
    request: fixtures => ({
      url: `/v1/admin/categories/${fixtures.categoryId}`,
      payload: { name: `Updated ${unique('c')}` }
    }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'categories archive',
    method: 'DELETE',
    request: fixtures => ({ url: `/v1/admin/categories/${fixtures.categoryId}` }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'brands list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/brands' }),
    authorizedStatus: 200
  },
  {
    label: 'brands create',
    method: 'POST',
    request: () => ({
      url: '/v1/admin/brands',
      payload: { name: `Created ${unique('b')}`, slug: unique('created-brand') }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'brands get',
    method: 'GET',
    request: fixtures => ({ url: `/v1/admin/brands/${fixtures.brandId}` }),
    authorizedStatus: 200
  },
  {
    label: 'brands update',
    method: 'PATCH',
    request: fixtures => ({
      url: `/v1/admin/brands/${fixtures.brandId}`,
      payload: { name: `Updated ${unique('b')}` }
    }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'brands archive',
    method: 'DELETE',
    request: fixtures => ({ url: `/v1/admin/brands/${fixtures.brandId}` }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'products list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/products' }),
    authorizedStatus: 200
  },
  {
    label: 'products create',
    method: 'POST',
    request: () => ({
      url: '/v1/admin/products',
      payload: { name: `Created ${unique('p')}`, slug: unique('created-product') }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'products get',
    method: 'GET',
    request: fixtures => ({ url: `/v1/admin/products/${fixtures.productId}` }),
    authorizedStatus: 200
  },
  {
    label: 'products update',
    method: 'PATCH',
    request: fixtures => ({
      url: `/v1/admin/products/${fixtures.productId}`,
      payload: { name: `Updated ${unique('p')}`, version: fixtures.productVersion }
    }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'products archive',
    method: 'DELETE',
    request: fixtures => ({ url: `/v1/admin/products/${fixtures.productId}` }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'variants list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/variants' }),
    authorizedStatus: 200
  },
  {
    label: 'variants get',
    method: 'GET',
    request: fixtures => ({ url: `/v1/admin/variants/${fixtures.variantId}` }),
    authorizedStatus: 200
  },
  {
    label: 'variants create',
    method: 'POST',
    request: fixtures => ({
      url: `/v1/admin/products/${fixtures.productId}/variants`,
      payload: {
        sku: unique('created-sku'),
        name: `Created ${unique('v')}`,
        priceCents: 1500
      }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'variants update',
    method: 'PATCH',
    request: fixtures => ({
      url: `/v1/admin/variants/${fixtures.variantId}`,
      payload: { name: `Updated ${unique('v')}` }
    }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'variants archive',
    method: 'DELETE',
    request: fixtures => ({ url: `/v1/admin/variants/${fixtures.variantId}` }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'warehouses list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/warehouses' }),
    authorizedStatus: 200
  },
  {
    label: 'warehouses create',
    method: 'POST',
    request: () => ({
      url: '/v1/admin/warehouses',
      payload: { name: `Created ${unique('w')}`, code: unique('created-warehouse') }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'warehouses update',
    method: 'PATCH',
    request: fixtures => ({
      url: `/v1/admin/warehouses/${fixtures.warehouseId}`,
      payload: { name: `Updated ${unique('w')}` }
    }),
    authorizedStatus: 200,
    forbiddenStaffRole: 'sales'
  },
  {
    label: 'stock levels list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/stock-levels' }),
    authorizedStatus: 200
  },
  {
    label: 'stock movements list',
    method: 'GET',
    request: () => ({ url: '/v1/admin/stock-movements' }),
    authorizedStatus: 200
  },
  {
    label: 'stock adjustment',
    method: 'POST',
    request: fixtures => ({
      url: '/v1/admin/stock-adjustments',
      payload: {
        variantId: fixtures.variantId,
        warehouseId: fixtures.warehouseId,
        quantityDelta: 5,
        reason: 'adjustment'
      },
      headers: { 'idempotency-key': unique('idempotency') }
    }),
    authorizedStatus: 201,
    forbiddenStaffRole: 'sales'
  }
];

describe('admin authorization matrix (real Postgres + better-auth)', () => {
  let app: FastifyInstance;
  let customer: TestSession;
  let sales: TestSession;
  let stockClerk: TestSession;
  let admin: TestSession;

  beforeAll(async () => {
    app = await buildApp(createTestEnv());
    await app.ready();
    await truncateAll(app.db);

    customer = await createSession(app, 'customer');
    sales = await createSession(app, 'sales');
    stockClerk = await createSession(app, 'stock_clerk');
    admin = await createSession(app, 'admin');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('rejections', () => {
    const fixtures = placeholderFixtures();

    for (const route of routes) {
      describe(`${route.method} ${route.label}`, () => {
        it('returns 401 without a session', async () => {
          const request = route.request(fixtures);
          const response = await app.inject({
            method: route.method,
            url: request.url,
            payload: request.payload,
            headers: request.headers
          });

          expect(response.statusCode, response.body).toBe(401);
          expect(response.json()).toMatchObject({
            status: 401,
            code: 'UNAUTHENTICATED'
          });
        });

        it('returns 403 for an authenticated customer', async () => {
          const request = route.request(fixtures);
          const response = await app.inject({
            method: route.method,
            url: request.url,
            payload: request.payload,
            headers: { ...request.headers, authorization: `Bearer ${customer.token}` }
          });

          expect(response.statusCode, response.body).toBe(403);
          expect(response.json()).toMatchObject({
            status: 403,
            code: 'FORBIDDEN'
          });
        });

        if (route.forbiddenStaffRole) {
          it(`returns 403 for a ${route.forbiddenStaffRole}`, async () => {
            const session = route.forbiddenStaffRole === 'sales' ? sales : stockClerk;
            const request = route.request(fixtures);
            const response = await app.inject({
              method: route.method,
              url: request.url,
              payload: request.payload,
              headers: { ...request.headers, authorization: `Bearer ${session.token}` }
            });

            expect(response.statusCode, response.body).toBe(403);
            expect(response.json()).toMatchObject({
              status: 403,
              code: 'FORBIDDEN'
            });
          });
        }
      });
    }
  });

  describe('authorized staff', () => {
    let fixtures: Fixtures;

    beforeEach(async () => {
      fixtures = await seedFixtures(app.db);
    });

    for (const route of routes) {
      it(`${route.method} ${route.label} succeeds for an admin`, async () => {
        const request = route.request(fixtures);
        const response = await app.inject({
          method: route.method,
          url: request.url,
          payload: request.payload,
          headers: { ...request.headers, authorization: `Bearer ${admin.token}` }
        });

        expect(response.statusCode, response.body).toBe(route.authorizedStatus);
      });
    }
  });
});
