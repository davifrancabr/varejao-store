import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stockService = vi.hoisted(() => ({
  adjustStock: vi.fn(),
  listWarehouses: vi.fn(),
  createWarehouse: vi.fn(),
  updateWarehouse: vi.fn(),
  listStockLevels: vi.fn(),
  listStockMovements: vi.fn()
}));

const requirePermission = vi.hoisted(() => vi.fn());

vi.mock('../src/modules/stock/stock-service', () => stockService);
vi.mock('../src/lib/auth-guards', () => ({
  requirePermission
}));

import { registerErrorHandlers } from '../src/plugins/error-handlers';
import { adminStockRoutes } from '../src/modules/stock/routes';

describe('admin stock routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue({ user: { id: 'staff-1' } });

    app = Fastify();
    registerErrorHandlers(app);
    app.decorate('db', {} as never);
    app.decorate('auth', {} as never);
    await app.register(adminStockRoutes);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects stock adjustment without Idempotency-Key', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/admin/stock-adjustments',
      payload: {
        variantId: '22222222-2222-4222-8222-222222222222',
        warehouseId: '33333333-3333-4333-8333-333333333333',
        quantityDelta: 1,
        reason: 'correction'
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      errors: [{ field: 'Idempotency-Key' }]
    });
    expect(stockService.adjustStock).not.toHaveBeenCalled();
  });

  it('creates stock adjustment with Idempotency-Key', async () => {
    stockService.adjustStock.mockResolvedValue({
      replayed: false,
      result: {
        level: {
          variantId: 'v1',
          warehouseId: 'w1',
          onHand: 5,
          reserved: 0,
          available: 5,
          reorderPoint: 0,
          updatedAt: '2026-01-01T00:00:00.000Z'
        },
        movement: { id: 'm1' }
      }
    });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/admin/stock-adjustments',
      headers: { 'idempotency-key': 'adj-1' },
      payload: {
        variantId: '22222222-2222-4222-8222-222222222222',
        warehouseId: '33333333-3333-4333-8333-333333333333',
        quantityDelta: 1,
        reason: 'correction'
      }
    });

    expect(response.statusCode).toBe(201);
    expect(response.headers['idempotency-replayed']).toBeUndefined();
    expect(stockService.adjustStock).toHaveBeenCalledWith(
      app.db,
      expect.objectContaining({ quantityDelta: 1, reason: 'correction' }),
      expect.objectContaining({ actorId: 'staff-1', idempotencyKey: 'adj-1' })
    );
  });

  it('returns replayed adjustment with 200 and replay header', async () => {
    stockService.adjustStock.mockResolvedValue({
      replayed: true,
      result: {
        level: {
          variantId: 'v1',
          warehouseId: 'w1',
          onHand: 5,
          reserved: 0,
          available: 5,
          reorderPoint: 0,
          updatedAt: '2026-01-01T00:00:00.000Z'
        },
        movement: { id: 'm1' }
      }
    });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/admin/stock-adjustments',
      headers: { 'idempotency-key': 'adj-1' },
      payload: {
        variantId: '22222222-2222-4222-8222-222222222222',
        warehouseId: '33333333-3333-4333-8333-333333333333',
        quantityDelta: 1,
        reason: 'correction'
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['idempotency-replayed']).toBe('true');
  });
});
