import 'server-only';

import { cookies } from 'next/headers';

import { getApiBaseUrl } from './format';

type FetchOptions = RequestInit & { revalidate?: number };

async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(c => `${c.name}=${c.value}`)
    .join('; ');

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(options.headers ?? {})
    },
    next: options.revalidate !== undefined ? { revalidate: options.revalidate } : { revalidate: 60 }
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export type StorefrontProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: { id: string; name: string; slug: string } | null;
  categories: { id: string; name: string; slug: string }[];
  minPriceCents: number | null;
  maxPriceCents: number | null;
  compareAtPriceCents: number | null;
  currency: string;
  primaryImage: { url: string; altText: string | null } | null;
  available: boolean;
};

export type StorefrontProductDetail = StorefrontProduct & {
  seoTitle: string | null;
  seoDescription: string | null;
  images: { id: string; url: string; altText: string | null; variantId: string | null }[];
  variants: {
    id: string;
    name: string;
    sku: string;
    priceCents: number;
    compareAtPriceCents: number | null;
    currency: string;
    availableQuantity: number;
  }[];
};

export async function listProducts(searchParams: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return apiFetch<{ items: StorefrontProduct[]; nextCursor: string | null }>(
    `/v1/store/products${qs ? `?${qs}` : ''}`,
    { revalidate: 60 }
  );
}

export async function getProduct(slug: string) {
  return apiFetch<{ product: StorefrontProductDetail }>(
    `/v1/store/products/${encodeURIComponent(slug)}`,
    {
      revalidate: 60
    }
  );
}

export async function listCategories() {
  return apiFetch<{
    items: { id: string; name: string; slug: string; description: string | null }[];
  }>('/v1/store/categories', { revalidate: 300 });
}
