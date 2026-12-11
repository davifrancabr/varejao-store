import {
  adjustStockSchema,
  createWarehouseSchema,
  stockLevelListQuerySchema,
  stockMovementListQuerySchema,
  updateWarehouseSchema
} from '@varejao-store/contracts/catalog';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { requirePermission } from '../../lib/auth-guards';
import { AppError } from '../../lib/errors';
import { parseWith } from '../../lib/validation';
import * as stock from './stock-service';

const idParamsSchema = z.object({ id: z.string().uuid() });

export const adminStockRoutes: FastifyPluginAsync = async app => {
  app.get('/v1/admin/warehouses', async (request, reply) => {
    await requirePermission(app.auth, request, { stock: ['read'] });
    return reply.send({ items: await stock.listWarehouses(app.db) });
  });

  app.post('/v1/admin/warehouses', async (request, reply) => {
    const session = await requirePermission(app.auth, request, { stock: ['adjust'] });
    const body = parseWith(createWarehouseSchema, request.body);
    const warehouse = await stock.createWarehouse(app.db, body, {
      actorId: session.user.id,
      ipAddress: request.ip
    });
    return reply.status(201).send({ warehouse });
  });

  app.patch('/v1/admin/warehouses/:id', async (request, reply) => {
    const session = await requirePermission(app.auth, request, { stock: ['adjust'] });
    const { id } = parseWith(idParamsSchema, request.params);
    const body = parseWith(updateWarehouseSchema, request.body);
    return reply.send({
      warehouse: await stock.updateWarehouse(app.db, id, body, {
        actorId: session.user.id,
        ipAddress: request.ip
      })
    });
  });

  app.get('/v1/admin/stock-levels', async (request, reply) => {
    await requirePermission(app.auth, request, { stock: ['read'] });
    const query = parseWith(stockLevelListQuerySchema, request.query);
    return reply.send(await stock.listStockLevels(app.db, query));
  });

  app.get('/v1/admin/stock-movements', async (request, reply) => {
    await requirePermission(app.auth, request, { stock: ['read'] });
    const query = parseWith(stockMovementListQuerySchema, request.query);
    return reply.send(await stock.listStockMovements(app.db, query));
  });

  app.post('/v1/admin/stock-adjustments', async (request, reply) => {
    const session = await requirePermission(app.auth, request, { stock: ['adjust'] });
    const body = parseWith(adjustStockSchema, request.body);
    const rawIdempotencyKey = request.headers['idempotency-key'];
    const idempotencyKey = typeof rawIdempotencyKey === 'string' ? rawIdempotencyKey.trim() : '';

    if (idempotencyKey.length < 1 || idempotencyKey.length > 128) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Idempotency-Key header is required (1-128 characters).',
        [{ field: 'Idempotency-Key', code: 'required', message: 'Required header' }]
      );
    }

    const { result, replayed } = await stock.adjustStock(app.db, body, {
      actorId: session.user.id,
      ipAddress: request.ip,
      idempotencyKey
    });

    if (replayed) {
      return reply.status(200).header('Idempotency-Replayed', 'true').send(result);
    }

    return reply.status(201).send(result);
  });
};
