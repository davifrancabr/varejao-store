import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm';
import {
  auditLogs,
  idempotencyKeys,
  productVariants,
  stockLevels,
  stockMovements,
  warehouses,
  type Database
} from '@varejao-store/db';
import type {
  AdjustStockInput,
  CreateWarehouseInput,
  StockLevelListQuery,
  StockMovementListQuery,
  UpdateWarehouseInput
} from '@varejao-store/contracts/catalog';

import { decodeCursor, encodeCursor } from '../../lib/pagination';
import { AppError, conflict, notFound } from '../../lib/errors';
import { recordAudit } from '../../lib/audit';

type WarehouseRow = typeof warehouses.$inferSelect;
type StockLevelRow = typeof stockLevels.$inferSelect;
type StockMovementRow = typeof stockMovements.$inferSelect;

function toWarehouse(row: WarehouseRow) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}

function toStockLevel(row: StockLevelRow) {
  return {
    variantId: row.variantId,
    warehouseId: row.warehouseId,
    onHand: row.onHand,
    reserved: row.reserved,
    available: row.onHand - row.reserved,
    reorderPoint: row.reorderPoint,
    updatedAt: row.updatedAt.toISOString()
  };
}

function toMovement(row: StockMovementRow) {
  return {
    id: row.id,
    variantId: row.variantId,
    warehouseId: row.warehouseId,
    quantityDelta: row.quantityDelta,
    reason: row.reason,
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    actorId: row.actorId,
    note: row.note,
    createdAt: row.createdAt.toISOString()
  };
}

function isPgError(error: unknown): error is { code?: string; constraint?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

export async function listWarehouses(db: Database) {
  const rows = await db.select().from(warehouses).orderBy(desc(warehouses.createdAt));
  return rows.map(toWarehouse);
}

export async function createWarehouse(
  db: Database,
  input: CreateWarehouseInput,
  ctx: { actorId: string; ipAddress?: string | null }
) {
  try {
    const [row] = await db
      .insert(warehouses)
      .values({ name: input.name, code: input.code, isActive: input.isActive ?? true })
      .returning();
    const warehouse = toWarehouse(row!);
    await recordAudit(db, {
      actorId: ctx.actorId,
      action: 'warehouse.created',
      entityType: 'warehouse',
      entityId: warehouse.id,
      diff: { after: warehouse },
      ipAddress: ctx.ipAddress ?? null
    });
    return warehouse;
  } catch (error) {
    if (isPgError(error) && error.code === '23505') {
      throw conflict('A warehouse with this code already exists');
    }
    throw error;
  }
}

export async function updateWarehouse(
  db: Database,
  id: string,
  input: UpdateWarehouseInput,
  ctx: { actorId: string; ipAddress?: string | null }
) {
  try {
    const [beforeRow] = await db.select().from(warehouses).where(eq(warehouses.id, id)).limit(1);
    if (!beforeRow) throw notFound('Warehouse not found');
    const [row] = await db
      .update(warehouses)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      })
      .where(eq(warehouses.id, id))
      .returning();
    if (!row) throw notFound('Warehouse not found');
    const warehouse = toWarehouse(row);
    await recordAudit(db, {
      actorId: ctx.actorId,
      action: 'warehouse.updated',
      entityType: 'warehouse',
      entityId: warehouse.id,
      diff: { before: toWarehouse(beforeRow), after: warehouse },
      ipAddress: ctx.ipAddress ?? null
    });
    return warehouse;
  } catch (error) {
    if (isPgError(error) && error.code === '23505') {
      throw conflict('A warehouse with this code already exists');
    }
    throw error;
  }
}

export async function listStockLevels(db: Database, query: StockLevelListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');

  const conditions: SQL[] = [];
  if (query.warehouseId) conditions.push(eq(stockLevels.warehouseId, query.warehouseId));
  if (query.variantId) conditions.push(eq(stockLevels.variantId, query.variantId));
  if (cursor) {
    conditions.push(
      or(
        lt(stockLevels.updatedAt, new Date(cursor.createdAt)),
        and(
          eq(stockLevels.updatedAt, new Date(cursor.createdAt)),
          lt(stockLevels.variantId, cursor.id)
        )
      )!
    );
  }

  const rows = await db
    .select()
    .from(stockLevels)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(stockLevels.updatedAt), desc(stockLevels.variantId))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toStockLevel);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last
      ? encodeCursor({ createdAt: last.updatedAt.toISOString(), id: last.variantId })
      : null
  };
}

export async function listStockMovements(db: Database, query: StockMovementListQuery) {
  const cursor = decodeCursor(query.cursor);
  if (query.cursor && !cursor) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid cursor');

  const conditions: SQL[] = [];
  if (query.warehouseId) conditions.push(eq(stockMovements.warehouseId, query.warehouseId));
  if (query.variantId) conditions.push(eq(stockMovements.variantId, query.variantId));
  if (query.reason) conditions.push(eq(stockMovements.reason, query.reason));
  if (cursor) {
    conditions.push(
      or(
        lt(stockMovements.createdAt, new Date(cursor.createdAt)),
        and(
          eq(stockMovements.createdAt, new Date(cursor.createdAt)),
          lt(stockMovements.id, cursor.id)
        )
      )!
    );
  }

  const rows = await db
    .select()
    .from(stockMovements)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
    .limit(query.limit + 1);

  const items = rows.slice(0, query.limit).map(toMovement);
  const last = rows.length > query.limit ? rows[query.limit - 1] : null;
  return {
    items,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null
  };
}

type AdjustStockContext = {
  actorId: string;
  ipAddress?: string | null;
  idempotencyKey: string;
};

function hashRequest(input: unknown): string {
  return JSON.stringify(input);
}

export type AdjustStockResult = {
  level: ReturnType<typeof toStockLevel>;
  movement: ReturnType<typeof toMovement>;
};

export async function adjustStock(
  db: Database,
  input: AdjustStockInput,
  ctx: AdjustStockContext
): Promise<{ result: AdjustStockResult; replayed: boolean }> {
  try {
    return await db.transaction(async tx => {
      const scope = 'stock-adjustment';
      const requestHash = hashRequest(input);
      const [existing] = await tx
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, ctx.idempotencyKey)))
        .for('update')
        .limit(1);

      if (existing) {
        if (existing.expiresAt < new Date()) {
          throw new AppError(409, 'CONFLICT', 'Idempotency key has expired');
        }
        if (existing.requestHash !== requestHash) {
          throw new AppError(
            409,
            'CONFLICT',
            'Idempotency key was already used with a different request'
          );
        }
        if (existing.responseBody) {
          return {
            result: existing.responseBody as AdjustStockResult,
            replayed: true
          };
        }
        // Key exists but response not stored yet (concurrent/incomplete) - treat as conflict.
        throw new AppError(409, 'CONFLICT', 'Idempotency key is already being processed');
      }

      await tx.insert(idempotencyKeys).values({
        scope,
        key: ctx.idempotencyKey,
        requestHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000)
      });

      const [variant] = await tx
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.id, input.variantId))
        .limit(1);
      if (!variant) throw new AppError(400, 'VALIDATION_ERROR', 'Variant not found');

      const [warehouse] = await tx
        .select({ id: warehouses.id, isActive: warehouses.isActive })
        .from(warehouses)
        .where(eq(warehouses.id, input.warehouseId))
        .limit(1);
      if (!warehouse) throw new AppError(400, 'VALIDATION_ERROR', 'Warehouse not found');
      if (!warehouse.isActive) throw new AppError(409, 'CONFLICT', 'Warehouse is inactive');

      await tx
        .insert(stockLevels)
        .values({
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          onHand: 0,
          reserved: 0,
          reorderPoint: 0
        })
        .onConflictDoNothing();

      const [current] = await tx
        .select()
        .from(stockLevels)
        .where(
          and(
            eq(stockLevels.variantId, input.variantId),
            eq(stockLevels.warehouseId, input.warehouseId)
          )
        )
        .for('update')
        .limit(1);

      if (!current) throw new AppError(500, 'INTERNAL_ERROR', 'Failed to load stock level');

      const nextOnHand = current.onHand + input.quantityDelta;
      if (nextOnHand < 0) {
        throw new AppError(409, 'CONFLICT', 'Stock adjustment would make on-hand negative');
      }
      if (nextOnHand < current.reserved) {
        throw new AppError(
          409,
          'CONFLICT',
          'Stock adjustment would make on-hand lower than reserved quantity'
        );
      }

      const [level] = await tx
        .update(stockLevels)
        .set({ onHand: nextOnHand })
        .where(
          and(
            eq(stockLevels.variantId, input.variantId),
            eq(stockLevels.warehouseId, input.warehouseId)
          )
        )
        .returning();

      const [movement] = await tx
        .insert(stockMovements)
        .values({
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          quantityDelta: input.quantityDelta,
          reason: input.reason,
          referenceType: input.referenceType ?? 'manual_adjustment',
          referenceId: input.referenceId ?? null,
          actorId: ctx.actorId,
          note: input.note ?? null
        })
        .returning();

      await tx.insert(auditLogs).values({
        actorType: 'staff',
        actorId: ctx.actorId,
        action: 'stock.adjusted',
        entityType: 'stock_level',
        entityId: `${input.variantId}:${input.warehouseId}`,
        diff: {
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          before: { onHand: current.onHand, reserved: current.reserved },
          after: { onHand: level!.onHand, reserved: level!.reserved },
          quantityDelta: input.quantityDelta,
          reason: input.reason,
          movementId: movement!.id
        },
        ipAddress: ctx.ipAddress ?? null
      });

      const result: AdjustStockResult = {
        level: toStockLevel(level!),
        movement: toMovement(movement!)
      };

      await tx
        .update(idempotencyKeys)
        .set({ responseStatus: 201, responseBody: result })
        .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, ctx.idempotencyKey)));

      return { result, replayed: false };
    });
  } catch (error) {
    if (isPgError(error) && error.code === '23505' && error.constraint?.includes('idempotency')) {
      throw new AppError(409, 'CONFLICT', 'Idempotency key is already being processed');
    }
    if (
      isPgError(error) &&
      (error.code === '23514' || error.constraint?.includes('stock_levels'))
    ) {
      throw new AppError(409, 'CONFLICT', 'Stock adjustment violates stock invariants');
    }
    if (isPgError(error) && error.code === '23503') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid stock reference');
    }
    throw error;
  }
}
