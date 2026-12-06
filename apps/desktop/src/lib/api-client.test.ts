import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiRequest, buildQuery, parseApiResponse, sendApiRequest } from './api-client';
import { ApiError, NetworkError } from './errors';

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200, contentType = 'application/json') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': contentType }
  });
}

describe('buildQuery', () => {
  it('skips empty values and encodes the rest', () => {
    expect(
      buildQuery({
        search: 'café especial',
        limit: 20,
        cursor: undefined,
        status: '',
        active: false
      })
    ).toBe('?search=caf%C3%A9+especial&limit=20&active=false');
  });

  it('returns an empty string when there are no values', () => {
    expect(buildQuery({ search: undefined, limit: null })).toBe('');
  });
});

describe('apiRequest', () => {
  it('sends the bearer token and parses the response body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ user: { id: '1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/v1/store/me', { token: 'session-token' })).resolves.toEqual({
      user: { id: '1' }
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer session-token');
    expect(init.method).toBe('GET');
  });

  it('maps problem details into an ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            type: 'about:blank',
            title: 'Forbidden',
            status: 403,
            detail: 'You do not have permission',
            code: 'FORBIDDEN'
          },
          403,
          'application/problem+json'
        )
      )
    );

    const request = apiRequest('/v1/admin/products');

    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      problem: { detail: 'You do not have permission' }
    });
  });

  it('wraps network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(sendApiRequest('/v1/health')).rejects.toBeInstanceOf(NetworkError);
  });

  it('returns undefined for empty and 204 responses', async () => {
    await expect(parseApiResponse(new Response(null, { status: 204 }))).resolves.toBeUndefined();
    await expect(parseApiResponse(new Response(''))).resolves.toBeUndefined();
  });
});
