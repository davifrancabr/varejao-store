import {
  stockMovementReasonSchema,
  type ProductVariant,
  type StockLevel,
  type StockMovement,
  type StockMovementReason,
  type Warehouse
} from '@varejao-store/contracts/catalog';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { PermissionDenied } from '@/components/ui/permission-denied';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
  adjustStock,
  createWarehouse,
  listStockLevels,
  listStockMovements,
  listVariants,
  listWarehouses,
  type CursorPage
} from '@/lib/admin-api';
import { getErrorMessage } from '@/lib/error-messages';
import { formatDateTime, formatQuantity, truncateMiddle } from '@/lib/format';
import { stockMovementReasonLabel } from '@/lib/labels';
import { hasPermission } from '@/lib/permissions';
import { useSession } from '@/session/session-context';

type StockTab = 'levels' | 'movements' | 'adjust';

const reasonOptions = [...stockMovementReasonSchema.options];

export function StockPage() {
  const { user, token } = useSession();
  const role = user?.role ?? null;
  const canRead = hasPermission(role, { stock: ['read'] });
  const canAdjust = hasPermission(role, { stock: ['adjust'] });
  const canReadProducts = hasPermission(role, { product: ['read'] });

  const [tab, setTab] = useState<StockTab>('levels');
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [isLoadingWarehouses, setIsLoadingWarehouses] = useState(true);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [showWarehouseForm, setShowWarehouseForm] = useState(false);
  const [warehouseReloadKey, setWarehouseReloadKey] = useState(0);
  const [stockReloadKey, setStockReloadKey] = useState(0);

  useEffect(() => {
    if (!canRead || !token) {
      return;
    }

    const controller = new AbortController();
    setIsLoadingWarehouses(true);
    setWarehouseError(null);

    listWarehouses(token, controller.signal)
      .then(result => {
        setWarehouses(result.items);
        setWarehouseId(current => {
          if (current && result.items.some(item => item.id === current)) {
            return current;
          }

          return result.items.find(item => item.isActive)?.id ?? result.items[0]?.id ?? '';
        });
      })
      .catch(fetchError => {
        if (!controller.signal.aborted) {
          setWarehouseError(getErrorMessage(fetchError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingWarehouses(false);
        }
      });

    return () => controller.abort();
  }, [canRead, token, warehouseReloadKey]);

  if (!canRead || !token) {
    return <PermissionDenied message="Seu perfil não tem a permissão stock:read." />;
  }

  const activeWarehouses = warehouses.filter(warehouse => warehouse.isActive);

  function refreshStock() {
    setStockReloadKey(current => current + 1);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Estoque"
        title="Estoque e movimentações"
        description="Saldos materializados e ledger append-only. Ajustes exigem idempotência e são auditados."
        actions={
          canAdjust ? (
            <Button type="button" variant="secondary" onClick={() => setShowWarehouseForm(v => !v)}>
              <Plus aria-hidden="true" />
              {showWarehouseForm ? 'Fechar depósito' : 'Novo depósito'}
            </Button>
          ) : null
        }
      />

      {showWarehouseForm && canAdjust ? (
        <CreateWarehouseCard
          token={token}
          onCreated={warehouse => {
            setShowWarehouseForm(false);
            setWarehouseId(warehouse.id);
            setWarehouseReloadKey(current => current + 1);
            refreshStock();
          }}
        />
      ) : null}

      {warehouseError ? <ErrorAlert message={warehouseError} /> : null}

      <Card>
        <div className="toolbar">
          <div className="tabs" role="tablist" aria-label="Seções do estoque">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'levels'}
              className={tab === 'levels' ? 'tab active' : 'tab'}
              onClick={() => setTab('levels')}
            >
              Saldos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'movements'}
              className={tab === 'movements' ? 'tab active' : 'tab'}
              onClick={() => setTab('movements')}
            >
              Movimentações
            </button>
            {canAdjust ? (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'adjust'}
                className={tab === 'adjust' ? 'tab active' : 'tab'}
                onClick={() => setTab('adjust')}
              >
                Ajuste manual
              </button>
            ) : null}
          </div>

          <div className="toolbar-filter">
            <label htmlFor="warehouse-filter" className="field-label">
              Depósito
            </label>
            <Select
              id="warehouse-filter"
              value={warehouseId}
              onChange={event => setWarehouseId(event.target.value)}
              disabled={isLoadingWarehouses || warehouses.length === 0}
            >
              <option value="">Todos</option>
              {warehouses.map(warehouse => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name} ({warehouse.code}){warehouse.isActive ? '' : ' — inativo'}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {isLoadingWarehouses ? <Spinner label="Carregando depósitos" /> : null}

        {!isLoadingWarehouses ? (
          <>
            {tab === 'levels' ? (
              <StockLevelsPanel
                key={`levels-${warehouseId}-${stockReloadKey}`}
                token={token}
                warehouses={warehouses}
                warehouseId={warehouseId}
              />
            ) : null}

            {tab === 'movements' ? (
              <StockMovementsPanel
                key={`movements-${warehouseId}-${stockReloadKey}`}
                token={token}
                warehouses={warehouses}
                warehouseId={warehouseId}
              />
            ) : null}

            {tab === 'adjust' && canAdjust ? (
              <StockAdjustmentPanel
                token={token}
                warehouses={activeWarehouses}
                canReadProducts={canReadProducts}
                onAdjusted={refreshStock}
              />
            ) : null}
          </>
        ) : null}
      </Card>
    </div>
  );
}

function warehouseName(warehouses: Warehouse[], id: string): string {
  return warehouses.find(warehouse => warehouse.id === id)?.name ?? truncateMiddle(id, 16);
}

function StockLevelsPanel({
  token,
  warehouses,
  warehouseId
}: Readonly<{
  token: string;
  warehouses: Warehouse[];
  warehouseId: string;
}>) {
  const [page, setPage] = useState<CursorPage<StockLevel>>({ items: [], nextCursor: null });
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cursor = cursors[cursors.length - 1] ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    listStockLevels(
      { warehouseId: warehouseId || undefined, cursor: cursor ?? undefined, limit: 20 },
      token,
      controller.signal
    )
      .then(result => setPage(result))
      .catch(fetchError => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(fetchError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [cursor, token, warehouseId]);

  return (
    <div className="panel-stack">
      {error ? <ErrorAlert message={error} /> : null}
      {isLoading ? <Spinner label="Carregando saldos" /> : null}

      {!isLoading && page.items.length === 0 ? (
        <EmptyState
          title="Nenhum saldo encontrado"
          description="Saldos aparecem depois da primeira movimentação de estoque."
        />
      ) : null}

      {page.items.length > 0 ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Variação</th>
                <th>Depósito</th>
                <th className="numeric">Em mãos</th>
                <th className="numeric">Reservado</th>
                <th className="numeric">Disponível</th>
                <th className="numeric">Ponto de reposição</th>
                <th>Atualizado em</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map(level => (
                <tr key={`${level.variantId}:${level.warehouseId}`}>
                  <td className="mono" title={level.variantId}>
                    {truncateMiddle(level.variantId, 20)}
                  </td>
                  <td>{warehouseName(warehouses, level.warehouseId)}</td>
                  <td className="numeric">{formatQuantity(level.onHand)}</td>
                  <td className="numeric">{formatQuantity(level.reserved)}</td>
                  <td className="numeric">
                    <Badge tone={level.available > 0 ? 'success' : 'danger'}>
                      {formatQuantity(level.available)}
                    </Badge>
                  </td>
                  <td className="numeric">{formatQuantity(level.reorderPoint)}</td>
                  <td>{formatDateTime(level.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <footer className="pagination">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={cursors.length <= 1 || isLoading}
          onClick={() => setCursors(current => current.slice(0, -1))}
        >
          <ChevronLeft aria-hidden="true" />
          Anterior
        </Button>
        <span className="pagination-info">{page.items.length} saldo(s) nesta página</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!page.nextCursor || isLoading}
          onClick={() => {
            if (page.nextCursor) {
              setCursors(current => [...current, page.nextCursor]);
            }
          }}
        >
          Próxima
          <ChevronRight aria-hidden="true" />
        </Button>
      </footer>
    </div>
  );
}

function StockMovementsPanel({
  token,
  warehouses,
  warehouseId
}: Readonly<{
  token: string;
  warehouses: Warehouse[];
  warehouseId: string;
}>) {
  const [page, setPage] = useState<CursorPage<StockMovement>>({ items: [], nextCursor: null });
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cursor = cursors[cursors.length - 1] ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    listStockMovements(
      { warehouseId: warehouseId || undefined, cursor: cursor ?? undefined, limit: 20 },
      token,
      controller.signal
    )
      .then(result => setPage(result))
      .catch(fetchError => {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(fetchError));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [cursor, token, warehouseId]);

  return (
    <div className="panel-stack">
      {error ? <ErrorAlert message={error} /> : null}
      {isLoading ? <Spinner label="Carregando movimentações" /> : null}

      {!isLoading && page.items.length === 0 ? (
        <EmptyState
          title="Nenhuma movimentação encontrada"
          description="O ledger é append-only: movimentos não são editados nem apagados."
        />
      ) : null}

      {page.items.length > 0 ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Quando</th>
                <th>Variação</th>
                <th>Depósito</th>
                <th>Motivo</th>
                <th className="numeric">Quantidade</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map(movement => (
                <tr key={movement.id}>
                  <td>{formatDateTime(movement.createdAt)}</td>
                  <td className="mono" title={movement.variantId}>
                    {truncateMiddle(movement.variantId, 20)}
                  </td>
                  <td>{warehouseName(warehouses, movement.warehouseId)}</td>
                  <td>{stockMovementReasonLabel(movement.reason)}</td>
                  <td className="numeric">
                    <Badge tone={movement.quantityDelta > 0 ? 'success' : 'danger'}>
                      {movement.quantityDelta > 0 ? '+' : ''}
                      {formatQuantity(movement.quantityDelta)}
                    </Badge>
                  </td>
                  <td className="cell-wrap">{movement.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <footer className="pagination">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={cursors.length <= 1 || isLoading}
          onClick={() => setCursors(current => current.slice(0, -1))}
        >
          <ChevronLeft aria-hidden="true" />
          Anterior
        </Button>
        <span className="pagination-info">{page.items.length} movimento(s) nesta página</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!page.nextCursor || isLoading}
          onClick={() => {
            if (page.nextCursor) {
              setCursors(current => [...current, page.nextCursor]);
            }
          }}
        >
          Próxima
          <ChevronRight aria-hidden="true" />
        </Button>
      </footer>
    </div>
  );
}

function createIdempotencyKey(): string {
  return crypto.randomUUID();
}

function StockAdjustmentPanel({
  token,
  warehouses,
  canReadProducts,
  onAdjusted
}: Readonly<{
  token: string;
  warehouses: Warehouse[];
  canReadProducts: boolean;
  onAdjusted: () => void;
}>) {
  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [quantityDelta, setQuantityDelta] = useState('');
  const [reason, setReason] = useState<StockMovementReason>('adjustment');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const idempotencyKey = useRef(createIdempotencyKey());

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedQuantity = Number.parseInt(quantityDelta, 10);

    if (!variantId.trim()) {
      setError('Selecione a variação que será ajustada.');
      return;
    }

    if (!warehouseId) {
      setError('Selecione o depósito do ajuste.');
      return;
    }

    if (!Number.isInteger(parsedQuantity) || parsedQuantity === 0) {
      setError('Informe uma quantidade inteira diferente de zero.');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await adjustStock(
        {
          variantId: variantId.trim(),
          warehouseId,
          quantityDelta: parsedQuantity,
          reason,
          note: note.trim() || undefined
        },
        idempotencyKey.current,
        token
      );

      setSuccess(
        `Ajuste registrado. Novo disponível: ${formatQuantity(result.level.available)} unidade(s).`
      );
      setQuantityDelta('');
      setNote('');
      idempotencyKey.current = createIdempotencyKey();
      onAdjusted();
    } catch (adjustError) {
      setError(getErrorMessage(adjustError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="panel-stack">
      <CardHeader
        title="Ajuste manual de estoque"
        description="O ajuste grava movimentação, saldo e auditoria na mesma transação. Repetir a mesma chave idempotente não duplica o movimento."
      />

      {error ? <ErrorAlert message={error} /> : null}
      {success ? <div className="alert alert-success">{success}</div> : null}

      {warehouses.length === 0 ? (
        <EmptyState
          title="Nenhum depósito ativo"
          description="Cadastre um depósito ativo antes de ajustar o estoque."
        />
      ) : null}

      <form className="form-grid" onSubmit={handleSubmit}>
        {canReadProducts ? (
          <Field label="Variação" htmlFor="adjust-variant-search" className="form-span">
            <VariantPicker token={token} value={variantId} onChange={setVariantId} />
          </Field>
        ) : (
          <Field label="ID da variação" htmlFor="adjust-variant-id" className="form-span">
            <Input
              id="adjust-variant-id"
              value={variantId}
              onChange={event => setVariantId(event.target.value)}
              placeholder="00000000-0000-0000-0000-000000000000"
            />
          </Field>
        )}

        <Field label="Depósito" htmlFor="adjust-warehouse">
          <Select
            id="adjust-warehouse"
            value={warehouseId}
            onChange={event => setWarehouseId(event.target.value)}
            required
          >
            <option value="">Selecione</option>
            {warehouses.map(warehouse => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name} ({warehouse.code})
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Quantidade"
          htmlFor="adjust-quantity"
          hint="Use valores negativos para baixas e positivos para entradas."
        >
          <Input
            id="adjust-quantity"
            type="number"
            step={1}
            value={quantityDelta}
            onChange={event => setQuantityDelta(event.target.value)}
            placeholder="Ex.: 10 ou -3"
            required
          />
        </Field>

        <Field label="Motivo" htmlFor="adjust-reason">
          <Select
            id="adjust-reason"
            value={reason}
            onChange={event => setReason(event.target.value as StockMovementReason)}
          >
            {reasonOptions.map(item => (
              <option key={item} value={item}>
                {stockMovementReasonLabel(item)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Observação" htmlFor="adjust-note" className="form-span">
          <Textarea
            id="adjust-note"
            rows={2}
            value={note}
            onChange={event => setNote(event.target.value)}
            placeholder="Contexto do ajuste (opcional)."
          />
        </Field>

        <div className="form-actions form-span">
          <Button type="submit" isLoading={isSubmitting} disabled={warehouses.length === 0}>
            Registrar ajuste
          </Button>
        </div>
      </form>
    </div>
  );
}

function VariantPicker({
  token,
  value,
  onChange
}: Readonly<{
  token: string;
  value: string;
  onChange: (value: string) => void;
}>) {
  const [search, setSearch] = useState('');
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoading(true);
      setError(null);

      listVariants({ search: search.trim() || undefined, limit: 50 }, token, controller.signal)
        .then(result => setVariants(result.items))
        .catch(fetchError => {
          if (!controller.signal.aborted) {
            setError(getErrorMessage(fetchError));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, token]);

  return (
    <div className="variant-picker">
      <Input
        id="adjust-variant-search"
        type="search"
        value={search}
        onChange={event => {
          setSearch(event.target.value);
          onChange('');
        }}
        placeholder="Buscar variação por nome ou SKU"
        aria-label="Buscar variação"
      />
      <Select
        aria-label="Selecionar variação"
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        <option value="">{isLoading ? 'Buscando…' : 'Selecione a variação'}</option>
        {variants.map(variant => (
          <option key={variant.id} value={variant.id}>
            {variant.sku} — {variant.name}
            {variant.isActive ? '' : ' (inativa)'}
          </option>
        ))}
      </Select>
      {error ? <p className="field-error">{error}</p> : null}
      {!isLoading && variants.length === 0 && !error ? (
        <p className="field-hint">Nenhuma variação encontrada.</p>
      ) : null}
    </div>
  );
}

function CreateWarehouseCard({
  token,
  onCreated
}: Readonly<{
  token: string;
  onCreated: (warehouse: Warehouse) => void;
}>) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCode = code.trim();

    if (!trimmedName) {
      setError('Informe o nome do depósito.');
      return;
    }

    if (!/^[a-z0-9-]+$/.test(trimmedCode)) {
      setError('O código deve ser kebab-case (letras minúsculas, números e hífens).');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await createWarehouse({ name: trimmedName, code: trimmedCode }, token);
      onCreated(result.warehouse);
    } catch (createError) {
      setError(getErrorMessage(createError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <form className="form-grid" onSubmit={handleSubmit}>
        <CardHeader
          title="Novo depósito"
          description="O código é único e usado em integrações e relatórios."
        />

        {error ? <ErrorAlert message={error} /> : null}

        <Field label="Nome" htmlFor="warehouse-name">
          <Input
            id="warehouse-name"
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="Centro de distribuição"
            required
          />
        </Field>

        <Field label="Código" htmlFor="warehouse-code">
          <Input
            id="warehouse-code"
            value={code}
            onChange={event => setCode(event.target.value)}
            placeholder="cd-sp"
            required
          />
        </Field>

        <div className="form-actions form-span">
          <Button type="submit" isLoading={isSubmitting}>
            Criar depósito
          </Button>
        </div>
      </form>
    </Card>
  );
}
