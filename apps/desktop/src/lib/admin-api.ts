import type {
  AdjustStockInput,
  Brand,
  CreateProductInput,
  CreateWarehouseInput,
  Product,
  ProductVariant,
  StockLevel,
  StockMovement,
  Warehouse
} from '@varejao-store/contracts/catalog';

import { apiRequest, buildQuery, type QueryValue } from './api-client';

export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type ReportOverview = {
  generatedAt: string;
  requestedBy: {
    id: string;
    role: string;
  };
};

export type ProductListParams = {
  cursor?: string | null;
  limit?: number;
  status?: string;
  search?: string;
  brandId?: string;
  categoryId?: string;
} & Record<string, QueryValue>;

export async function getReportOverview(
  token: string,
  signal?: AbortSignal
): Promise<ReportOverview> {
  return apiRequest<ReportOverview>('/v1/admin/reports/overview', { token, signal });
}

export async function listProducts(
  params: ProductListParams,
  token: string,
  signal?: AbortSignal
): Promise<CursorPage<Product>> {
  return apiRequest<CursorPage<Product>>(`/v1/admin/products${buildQuery(params)}`, {
    token,
    signal
  });
}

export async function createProduct(
  input: CreateProductInput,
  token: string
): Promise<{ product: Product & { categoryIds: string[] } }> {
  return apiRequest(`/v1/admin/products`, { method: 'POST', token, body: input });
}

export async function archiveProduct(id: string, token: string): Promise<{ product: Product }> {
  return apiRequest(`/v1/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token
  });
}

export async function listBrands(token: string, signal?: AbortSignal): Promise<CursorPage<Brand>> {
  return apiRequest<CursorPage<Brand>>(`/v1/admin/brands${buildQuery({ limit: 100 })}`, {
    token,
    signal
  });
}

export async function listVariants(
  params: { search?: string; limit?: number },
  token: string,
  signal?: AbortSignal
): Promise<CursorPage<ProductVariant>> {
  return apiRequest<CursorPage<ProductVariant>>(`/v1/admin/variants${buildQuery(params)}`, {
    token,
    signal
  });
}

export async function listWarehouses(
  token: string,
  signal?: AbortSignal
): Promise<{ items: Warehouse[] }> {
  return apiRequest<{ items: Warehouse[] }>('/v1/admin/warehouses', { token, signal });
}

export async function createWarehouse(
  input: CreateWarehouseInput,
  token: string
): Promise<{ warehouse: Warehouse }> {
  return apiRequest('/v1/admin/warehouses', { method: 'POST', token, body: input });
}

export async function listStockLevels(
  params: { cursor?: string | null; limit?: number; warehouseId?: string; variantId?: string },
  token: string,
  signal?: AbortSignal
): Promise<CursorPage<StockLevel>> {
  return apiRequest<CursorPage<StockLevel>>(`/v1/admin/stock-levels${buildQuery(params)}`, {
    token,
    signal
  });
}

export async function listStockMovements(
  params: { cursor?: string | null; limit?: number; warehouseId?: string; variantId?: string },
  token: string,
  signal?: AbortSignal
): Promise<CursorPage<StockMovement>> {
  return apiRequest<CursorPage<StockMovement>>(`/v1/admin/stock-movements${buildQuery(params)}`, {
    token,
    signal
  });
}

export async function adjustStock(
  input: AdjustStockInput,
  idempotencyKey: string,
  token: string
): Promise<{ level: StockLevel; movement: StockMovement }> {
  return apiRequest('/v1/admin/stock-adjustments', {
    method: 'POST',
    token,
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey }
  });
}
