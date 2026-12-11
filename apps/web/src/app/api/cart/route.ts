import { NextResponse } from 'next/server';

import { getApiBaseUrl } from '@/lib/format';

const CART_COOKIE = 'varejao_cart';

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
      title:
        status === 401 ? 'Unauthorized' : status === 503 ? 'Service Unavailable' : 'Bad Gateway',
      status,
      detail,
      code,
      traceId: crypto.randomUUID()
    },
    { status, headers: { 'content-type': 'application/problem+json' } }
  );
}

async function forward(response: Response) {
  const data = await response.text();
  const next = new NextResponse(data, {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' }
  });
  for (const value of getSetCookies(response.headers)) {
    next.headers.append('set-cookie', value);
  }
  return next;
}

async function getCart(cookie: string) {
  const response = await fetch(`${getApiBaseUrl()}/v1/store/cart`, {
    headers: {
      ...(cookie ? { cookie } : {})
    },
    cache: 'no-store'
  });
  return forward(response);
}

export async function GET(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  try {
    return await getCart(cookie);
  } catch {
    return problem(503, 'UPSTREAM_UNAVAILABLE', 'Unable to reach the API.');
  }
}

export async function POST(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  const hasGuestCart = cookie
    .split(';')
    .map(p => p.trim())
    .some(p => p.startsWith(`${CART_COOKIE}=`));

  try {
    if (!hasGuestCart) {
      // No guest cart to merge; return current cart (ADR P2-Q4: 200 with cart).
      return await getCart(cookie);
    }

    const response = await fetch(`${getApiBaseUrl()}/v1/store/cart/merge`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {})
      },
      cache: 'no-store'
    });

    // ADR P2-Q4: 200 with cart even when no session.
    if (response.status === 401) {
      return await getCart(cookie);
    }

    return await forward(response);
  } catch {
    return problem(503, 'UPSTREAM_UNAVAILABLE', 'Unable to reach the API.');
  }
}
