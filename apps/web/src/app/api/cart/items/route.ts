import { NextResponse } from 'next/server';

import { getApiBaseUrl } from '@/lib/format';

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

export async function POST(request: Request) {
  const body = await request.text();
  const cookie = request.headers.get('cookie') ?? '';

  try {
    const response = await fetch(`${getApiBaseUrl()}/v1/store/cart/items`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {})
      },
      body
    });

    const data = await response.text();
    const next = new NextResponse(data, {
      status: response.status,
      headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' }
    });

    for (const value of getSetCookies(response.headers)) {
      next.headers.append('set-cookie', value);
    }

    return next;
  } catch {
    return problem(503, 'UPSTREAM_UNAVAILABLE', 'Unable to reach the API.');
  }
}
