import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiRequest, ApiError } from './api';
import { useAuthStore } from './auth-store';

const user = { id: 'u1', role: 'RECEPTIONIST', name: 'Desk', phoneVerified: false } as const;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sessionBody = (accessToken: string) => ({ data: { accessToken, user } });
const schema = z.object({ data: z.string() });

beforeEach(() => {
  useAuthStore.setState({ user, accessToken: 'old-token', status: 'authenticated' });
});
afterEach(() => vi.unstubAllGlobals());

describe('apiRequest', () => {
  it('sends the access token and validates the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ data: 'hello' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/thing', schema, { auth: true })).resolves.toEqual({ data: 'hello' });
    const headers = fetchMock.mock.calls[0]![1].headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer old-token');
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: { message: 'expired' } }, 401))
      .mockResolvedValueOnce(json(sessionBody('new-token')))
      .mockResolvedValueOnce(json({ data: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/thing', schema, { auth: true })).resolves.toEqual({ data: 'ok' });
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/auth/refresh');
    const retryHeaders = fetchMock.mock.calls[2]![1].headers as Record<string, string>;
    expect(retryHeaders.Authorization).toBe('Bearer new-token');
    expect(useAuthStore.getState().accessToken).toBe('new-token');
  });

  it('shares one refresh between simultaneous requests', async () => {
    let refreshCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/auth/refresh')) {
          refreshCalls += 1;
          return json(sessionBody('new-token'));
        }
        const bearer = (init?.headers as Record<string, string>).Authorization;
        return bearer === 'Bearer new-token' ? json({ data: 'ok' }) : json({}, 401);
      }),
    );

    await Promise.all([
      apiRequest('/a', schema, { auth: true }),
      apiRequest('/b', schema, { auth: true }),
      apiRequest('/c', schema, { auth: true }),
    ]);
    expect(refreshCalls).toBe(1);
  });

  it('signs the user out when the refresh fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json({}, 401))
        .mockResolvedValueOnce(json({ error: { message: 'no session' } }, 401)),
    );

    await expect(apiRequest('/thing', schema, { auth: true })).rejects.toBeInstanceOf(ApiError);
    expect(useAuthStore.getState().status).toBe('anonymous');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('surfaces the server message and code on errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(json({ error: { code: 'CONFLICT', message: 'Already exists' } }, 409)),
    );
    await expect(apiRequest('/thing', schema)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Already exists',
    });
  });
});
