import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { stockLevels, stockMovements } from '@varejao-store/db';

import { buildApp } from '../../src/app';
import { truncateAll } from './helpers/database';
import { createTestEnv } from './helpers/env';
import { seedFixtures, seedStockLevel, type Fixtures } from './helpers/seed';
import { createSession, type TestSession } from './helpers/users';

function adjust(
  app: FastifyInstance,
  token: string,
  fixtures: Fixtures,
  quantityDelta: number,
  idempotencyKey: string
) {
  return app.inject({
    method: 'POST',
    url: '/v1/admin/stock-adjustments',
    payload: {
      variantId: fixtures.variantId,
      warehouseId: fixtures.warehouseId,
      quantityDelta,
      reason: 'sale'
    },
    headers: {
      authorization: `Bearer ${token}`,
      'idempotency-key': idempotencyKey
    }
  });
}

describe('stock concurrency (real Postgres)', () => {
  let app: FastifyInstance;
  let admin: TestSession;
  let fixtures: Fixtures;

  beforeAll(async () => {
    app = await buildApp(createTestEnv());
    await app.ready();
    await truncateAll(app.db);
    admin = await createSession(app, 'admin');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    fixtures = await seedFixtures(app.db);
    await seedStockLevel(app.db, fixtures.variantId, fixtures.warehouseId, 1);
  });

  it('gives the last unit to exactly one concurrent adjustment', async () => {
    const [first, second] = await Promise.all([
      adjust(app, admin.token, fixtures, -1, 'last-unit-a'),
      adjust(app, admin.token, fixtures, -1, 'last-unit-b')
    ]);

    const statuses = [first.statusCode, second.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const rejected = first.statusCode === 409 ? first : second;
    expect(rejected.json()).toMatchObject({ status: 409, code: 'CONFLICT' });

    const [level] = await app.db
      .select()
      .from(stockLevels)
      .where(
        and(
          eq(stockLevels.variantId, fixtures.variantId),
          eq(stockLevels.warehouseId, fixtures.warehouseId)
        )
      );

    expect(level?.onHand).toBe(0);
    expect(level?.reserved).toBe(0);

    const movements = await app.db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.variantId, fixtures.variantId));

    expect(movements).toHaveLength(1);
    expect(movements[0]?.quantityDelta).toBe(-1);
  });

  it('replays the same idempotency key without decrementing twice', async () => {
    const first = await adjust(app, admin.token, fixtures, -1, 'replay-key');
    expect(first.statusCode, first.body).toBe(201);

    const second = await adjust(app, admin.token, fixtures, -1, 'replay-key');
    expect(second.statusCode, second.body).toBe(200);
    expect(second.headers['idempotency-replayed']).toBe('true');

    const firstMovement = first.json().movement as { id: string };
    const secondMovement = second.json().movement as { id: string };
    expect(secondMovement.id).toBe(firstMovement.id);

    const [level] = await app.db
      .select()
      .from(stockLevels)
      .where(
        and(
          eq(stockLevels.variantId, fixtures.variantId),
          eq(stockLevels.warehouseId, fixtures.warehouseId)
        )
      );

    expect(level?.onHand).toBe(0);

    const movements = await app.db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.variantId, fixtures.variantId));

    expect(movements).toHaveLength(1);
  });
});
