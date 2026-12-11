import { NextResponse } from 'next/server';

import { getApiBaseUrl } from '@/lib/format';

type Context = { params: Promise<{ variantId: string }> };

function getSetCookies(headers: Headers): string[] {
  const maybe = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybe === 'function') return maybe.call(headers);
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function problem(status: number, code: string, detail: string) {
  return NextResponse.json(
    {
      type: 'about:blank',
      title: status === 503 ? 'Service Unavailable' : 'Bad Gateway',
      status,
      detail,
      code,
      traceId: crypto.randomUUID()
    },
    { status, headers: { 'content-type': 'application/problem+json' } }
  );
}

async function proxy(request: Request, variantId: string, method: 'PATCH' | 'DELETE') {
  const body = method === 'PATCH' ? await request.text() : undefined;
  const cookie = request.headers.get('cookie') ?? '';
  try {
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
    for (const value of getSetCookies(response.headers)) next.headers.append('set-cookie', value);
    return next;
  } catch {
    return problem(503, 'UPSTREAM_UNAVAILABLE', 'Unable to reach the API.');
  }
}

export async function PATCH(request: Request, context: Context) {
  const { variantId } = await context.params;
  return proxy(request, variantId, 'PATCH');
}

export async function DELETE(request: Request, context: Context) {
  const { variantId } = await context.params;
  return proxy(request, variantId, 'DELETE');
}
