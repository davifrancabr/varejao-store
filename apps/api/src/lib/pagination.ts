export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type CursorPayload = {
  createdAt: string;
  id: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
  name?: string;
  priceCents?: number;
};

export type StorefrontProductCursor = CursorPayload & {
  sort: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
};

export function encodeCursor(value: CursorPayload): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined): CursorPayload | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    ) as Partial<CursorPayload>;
    if (typeof parsed.createdAt !== 'string' || typeof parsed.id !== 'string') {
      return null;
    }
    if (
      parsed.sort !== undefined &&
      parsed.sort !== 'newest' &&
      parsed.sort !== 'price_asc' &&
      parsed.sort !== 'price_desc' &&
      parsed.sort !== 'name_asc'
    ) {
      return null;
    }
    return {
      createdAt: parsed.createdAt,
      id: parsed.id,
      ...(parsed.sort ? { sort: parsed.sort } : {}),
      ...(typeof parsed.name === 'string' ? { name: parsed.name } : {}),
      ...(typeof parsed.priceCents === 'number' ? { priceCents: parsed.priceCents } : {})
    };
  } catch {
    return null;
  }
}
