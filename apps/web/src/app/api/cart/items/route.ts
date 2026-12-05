import { NextResponse } from 'next/server';

import { getApiBaseUrl } from '@/lib/format';

export async function POST(request: Request) {
  const body = await request.text();
  const cookie = request.headers.get('cookie') ?? '';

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
}

function getSetCookies(headers: Headers): string[] {
  const maybe = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybe === 'function') return maybe.call(headers);
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}
