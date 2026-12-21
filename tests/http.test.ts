import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { McpToolError, RateLimitError, WriteOutcomeUnknownError, withCallSignal } from '@chrischall/mcp-utils';
import {
  configurePacing,
  eviteFetch,
  MIN_REQUEST_INTERVAL_MS,
  REQUEST_TIMEOUT_MS,
  WRITE_OUTCOME_HINT,
} from '../src/http.js';

/** A fetch that never answers until its signal aborts — a stalled upstream. */
function hangUntilAborted(_url: string | URL | Request, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal!.reason), { once: true });
  });
}

afterEach(() => vi.restoreAllMocks());

describe('eviteFetch (fleet-audit #1188)', () => {
  it('defaults to a 30 s deadline', () => {
    expect(REQUEST_TIMEOUT_MS).toBe(30_000);
  });

  it('passes the response through and always sends a signal', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));
    const res = await eviteFetch('https://www.evite.com/x', { method: 'GET' });
    expect(await res.text()).toBe('ok');
    expect((spy.mock.calls[0]![1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
  });

  it('a stalled read times out instead of hanging', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(hangUntilAborted);
    const err = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { timeoutMs: 20 }).catch((e) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(WriteOutcomeUnknownError);
    expect(err.kind).toBe('timeout');
    expect(err.message).toMatch(/Evite request timed out after 20ms/);
  });

  it('a read that drops names the host and the cause, chaining the fetch error (safe to retry)', async () => {
    const boom = new TypeError('fetch failed', {
      cause: Object.assign(new Error('getaddrinfo ENOTFOUND www.evite.com'), { code: 'ENOTFOUND' }),
    });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(boom);
    const err = await eviteFetch('https://www.evite.com/x?token=secret', { method: 'GET' }).catch((e) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(WriteOutcomeUnknownError);
    expect(err.kind).toBe('transport');
    expect(err.message).toBe('Could not reach Evite at www.evite.com (ENOTFOUND: getaddrinfo ENOTFOUND www.evite.com).');
    expect(err.message).not.toContain('secret');
    expect(err.hint).toMatch(/DNS|VPN/);
    expect(err.cause).toBe(boom);
  });

  it('a read whose egress proxy refuses the host points at the allow-list', async () => {
    const aborted = Object.assign(new Error('Proxy response (403) !== 200 when HTTP Tunneling'), { code: 'UND_ERR_ABORTED' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('fetch failed', { cause: new Error('Request was cancelled.', { cause: aborted }) }),
    );
    const err = await eviteFetch('https://storage.googleapis.com/b/o', { method: 'GET' }, { service: 'Evite uploads' }).catch(
      (e) => e,
    );
    expect(err.message).toMatch(/^Could not reach Evite uploads at storage\.googleapis\.com/);
    expect(err.hint).toMatch(/egress allow-list/);
  });

  it('a read that fails any other way rethrows the error unchanged', async () => {
    const boom = new Error('boom');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(boom);
    await expect(eviteFetch('https://www.evite.com/x', { method: 'GET' })).rejects.toBe(boom);
  });

  it('a write that times out is reported as outcome-unknown with a check-first hint', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(hangUntilAborted);
    const err = await eviteFetch(
      'https://www.evite.com/tsunami/x',
      { method: 'POST', body: '{}' },
      { write: true, timeoutMs: 20 },
    ).catch((e) => e);
    expect(err).toBeInstanceOf(WriteOutcomeUnknownError);
    expect(err.timedOut).toBe(true);
    expect(err.retrySafe).toBe(false);
    expect(err.message).toMatch(/POST to Evite timed out after 20ms/);
    expect(err.hint).toBe(WRITE_OUTCOME_HINT);
    expect(WRITE_OUTCOME_HINT).toMatch(/evite_list_messages/);
  });

  it('a write whose connection drops is outcome-unknown, naming the service', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    const err = await eviteFetch('https://rtdb/x', { method: 'POST' }, { write: true, service: 'Evite chat' }).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(WriteOutcomeUnknownError);
    expect(err.timedOut).toBe(false);
    expect(err.message).toMatch(/POST to Evite chat failed: fetch failed/);
  });

  it('a write with no method is reported as a GET (the duplicate-event copy route)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    const err = await eviteFetch('https://www.evite.com/plus/create/1/copy/', {}, { write: true }).catch((e) => e);
    expect(err).toBeInstanceOf(WriteOutcomeUnknownError);
    expect(err.message).toMatch(/^GET to Evite/);
  });

  it('aborts with the MCP call that asked for it', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(hangUntilAborted);
    const controller = new AbortController();
    const pending = withCallSignal(controller.signal, () => eviteFetch('https://www.evite.com/x', { method: 'GET' }));
    controller.abort(new Error('client cancelled'));
    await expect(pending).rejects.toThrow(/client cancelled/);
  });

  it('cancellable:false ignores the MCP call signal (single-flight login) but keeps the deadline', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));
    const controller = new AbortController();
    controller.abort(new Error('client cancelled'));
    await withCallSignal(controller.signal, () =>
      eviteFetch('https://www.evite.com/ajax_login', { method: 'POST' }, { cancellable: false }),
    );
    const signal = (spy.mock.calls[0]![1] as RequestInit).signal!;
    expect(signal.aborted).toBe(false);
  });

  it('uses an injected fetch implementation when given one', async () => {
    const impl = vi.fn(async () => new Response('injected'));
    const res = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { fetchImpl: impl as typeof fetch });
    expect(await res.text()).toBe('injected');
    expect(impl).toHaveBeenCalledTimes(1);
  });
});

describe('eviteFetch request pacing', () => {
  afterEach(() => {
    vi.useRealTimers();
    configurePacing({ minIntervalMs: 0 });
  });

  it('starts requests at least 250 ms apart by default', async () => {
    vi.useFakeTimers();
    configurePacing({ minIntervalMs: MIN_REQUEST_INTERVAL_MS });
    expect(MIN_REQUEST_INTERVAL_MS).toBe(250);
    const starts: number[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      starts.push(Date.now());
      return new Response('ok');
    });
    const all = Promise.all([
      eviteFetch('https://www.evite.com/a', { method: 'GET' }),
      eviteFetch('https://www.evite.com/b', { method: 'GET' }, { rateLimit: 'retry' }),
      eviteFetch('https://www.evite.com/c', { method: 'POST', body: '{}' }, { cancellable: false }),
    ]);
    await vi.runAllTimersAsync();
    await all;
    expect(starts).toHaveLength(3);
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(250);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(250);
  });

  it('a non-cancellable request (the shared login) keeps its place when the caller cancels', async () => {
    vi.useFakeTimers();
    configurePacing({ minIntervalMs: 250 });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('ok'));
    const call = new AbortController();
    const first = eviteFetch('https://www.evite.com/a', { method: 'GET' });
    const queued = withCallSignal(call.signal, () =>
      eviteFetch('https://www.evite.com/login', { method: 'POST', body: '{}' }, { cancellable: false }),
    );
    call.abort(new Error('caller went away'));
    await vi.runAllTimersAsync();
    await first;
    expect((await queued).status).toBe(200);
  });
});

describe('eviteFetch rate-limit back-off (rateLimit)', () => {
  const tooMany = (retryAfter?: string) =>
    new Response('slow down', { status: 429, headers: retryAfter === undefined ? {} : { 'retry-after': retryAfter } });
  let sleeps: number[];
  beforeEach(() => {
    sleeps = [];
    configurePacing({ minIntervalMs: 0, sleep: async (ms) => void sleeps.push(ms) });
  });
  afterEach(() => {
    vi.useRealTimers();
    configurePacing({ minIntervalMs: 0 });
  });

  it('waits out Retry-After on a 429 and then succeeds', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(tooMany('3')).mockResolvedValueOnce(new Response('ok'));
    const res = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' });
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([3000]);
  });

  it('uses a short default wait when the 429 names none', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(tooMany()).mockResolvedValueOnce(new Response('ok'));
    await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' });
    expect(sleeps).toEqual([2000]);
  });

  it('gives up after two retries with a rate-limit error', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => tooMany('1'));
    const err = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect((err as RateLimitError).retryAfterSeconds).toBe(1);
    expect(spy).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([1000, 1000]);
  });

  it('does not wait at all when Retry-After is longer than a call can afford', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => tooMany('120'));
    const err = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect((err as RateLimitError).retryAfterSeconds).toBe(120);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it.each([401, 403])('never retries a %i', async (status) => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status }));
    const res = await eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' });
    expect(res.status).toBe(status);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it.each([
    ['rateLimit: fail', { rateLimit: 'fail' as const }],
    ['a write, even asking to retry', { write: true, rateLimit: 'retry' as const }],
  ])('never re-sends a write refused with a 429 (%s)', async (_name, opts) => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => tooMany('1'));
    const err = await eviteFetch('https://www.evite.com/x', { method: 'POST', body: '{}' }, opts).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect((err as RateLimitError).retryAfterSeconds).toBe(1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it('without the option a 429 comes straight back (the login path)', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(tooMany('1'));
    const res = await eviteFetch('https://www.evite.com/ajax_login', { method: 'POST', body: '{}' }, { cancellable: false });
    expect(res.status).toBe(429);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it('really waits when no sleep is configured', async () => {
    vi.useFakeTimers();
    configurePacing({ minIntervalMs: 0 });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(tooMany('2')).mockResolvedValueOnce(new Response('ok'));
    const run = eviteFetch('https://www.evite.com/x', { method: 'GET' }, { rateLimit: 'retry' });
    await vi.advanceTimersByTimeAsync(1999);
    expect(spy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await run).status).toBe(200);
  });
});
