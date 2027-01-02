import { expect, it, vi } from 'vitest';

type Listener = (message: unknown, sender: object, respond: (reply: unknown) => void) => boolean;

it('uses the website session for profile and analysis and reuses the request ID across retries', async () => {
  const listeners: Listener[] = [];
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('chrome', {
    runtime: {
      onInstalled: { addListener: vi.fn() },
      onMessage: { addListener: (fn: Listener) => listeners.push(fn) },
    },
  });
  const send = (message: unknown) => new Promise<unknown>((resolve, reject) => {
    if (!listeners.some(handler => handler(message, {}, resolve))) reject(new Error('No handler'));
  });
  try {
    await import('./background');
    const avatarUrl = 'https://lh3.googleusercontent.com/avatar';
    const user = {
      name: 'Sam', avatarUrl, email: 'private@example.test', id: 'private',
      usage: { total: 5, remaining: 4, activity: [] },
    };
    fetchMock.mockResolvedValueOnce(Response.json({ user }));
    await expect(send({ type: 'PROPAR_GET_PROFILE' })).resolves.toEqual({
      name: 'Sam', avatarUrl, total: 5, remaining: 4, styleEnabled: false,
    });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/v1\/auth\/me$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include', cache: 'no-store' });
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 401 }));
    await expect(send({ type: 'PROPAR_GET_PROFILE' })).resolves.toBe('signed-out');
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 503 }));
    fetchMock.mockResolvedValueOnce(Response.json({ analysis: {}, meta: { creditsRemaining: 3 } }));
    vi.useFakeTimers();
    const pending = send({ type: 'PROPAR_ANALYZE', platform: 'chatgpt', prompt: 'A sample draft' });
    await vi.advanceTimersByTimeAsync(2000);
    await expect(pending).resolves.toMatchObject({ ok: true, data: { meta: { creditsRemaining: 3 } } });
    const requests = fetchMock.mock.calls.slice(2).map(call => call[1] as RequestInit);
    expect(requests).toHaveLength(2);
    expect(requests[0].credentials).toBe('include');
    const first = new Headers(requests[0].headers).get('X-Request-Id');
    expect(first).toBeTruthy();
    expect(new Headers(requests[1].headers).get('X-Request-Id')).toBe(first);
    const history = Array.from({ length: 7 }, (_, i) => ({ role: 'user', content: 'earlier ' + i }));
    const lastBody = () => {
      const { body } = fetchMock.mock.calls.at(-1)![1] as RequestInit;
      if (typeof body !== 'string') throw new Error('Missing JSON request');
      return JSON.parse(body) as { history?: typeof history };
    };
    for (const enabled of [false, true]) {
      fetchMock.mockResolvedValueOnce(Response.json({ user: { ...user, style: { enabled } } }));
      fetchMock.mockResolvedValueOnce(Response.json({ analysis: {} }));
      await send({ type: 'PROPAR_ANALYZE', platform: 'claude', prompt: 'A draft', history });
      expect(lastBody().history).toEqual(enabled ? history.slice(-6) : undefined);
    }
    fetchMock.mockResolvedValueOnce(Response.json({ analysis: {} }));
    await send({ type: 'PROPAR_ANALYZE', platform: 'gmail', prompt: 'A draft', history });
    expect(lastBody()).not.toHaveProperty('history');
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
