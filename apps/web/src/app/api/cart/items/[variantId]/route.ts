import { NextResponse } from 'next/server';

import { getApiBaseUrl } from '@/lib/format';

type Context = { params: Promise<{ variantId: string }> };

async function proxy(request: Request, variantId: string, method: 'PATCH' | 'DELETE') {
  const body = method === 'PATCH' ? await request.text() : undefined;
  const cookie = request.headers.get('cookie') ?? '';

  const response = await fetch(
    `${getApiBaseUrl()}/v1/store/cart/items/${encodeURIComponent(variantId)}`,
    {
      method,
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {})
      },
      body
    }
  );

  const data = await response.text();
  const next = new NextResponse(data, {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' }
  });

  const maybe = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const cookies = typeof maybe === 'function' ? maybe.call(response.headers) : [];
  for (const value of cookies) next.headers.append('set-cookie', value);

  return next;
}

export async function PATCH(request: Request, context: Context) {
  const { variantId } = await context.params;
  return proxy(request, variantId, 'PATCH');
}

export async function DELETE(request: Request, context: Context) {
  const { variantId } = await context.params;
  return proxy(request, variantId, 'DELETE');
}
