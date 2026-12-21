import {
  McpToolError,
  RateLimitError,
  WriteOutcomeUnknownError,
  createThrottle,
  describeTransportFailure,
  parseRetryAfterMs,
  withAmbientCancellation,
  withCallSignal,
  type Throttle,
} from '@chrischall/mcp-utils';

/**
 * The one transport every Evite / Firebase / GCS request goes through
 * (fleet-audit #1188). Before it, every call was a bare `fetch` with no
 * deadline and no cancellation: a stalled www.evite.com connection held the
 * tool call open until the host gave up, and — because the session manager
 * single-flights the login — one stalled `/ajax_login` held every concurrent
 * call with it. Worse, a write whose connection failed AFTER Evite committed it
 * surfaced as a raw `TypeError('fetch failed')`, which reads as "safe to
 * retry": a retried evite_broadcast re-emails every yes/maybe guest.
 *
 * Why not `createApiClient`: it throws on any non-2xx, while `write()` must
 * read a 401/403 response itself (the rotated-CSRF replay, `classify403`) and
 * `CookieSessionManager.isExpired` must see the raw `Response`. So this wraps
 * `fetch` with the same three guarantees instead: mcp-utils' 30 s deadline,
 * the MCP call's cancellation, and {@link WriteOutcomeUnknownError} for a
 * write that got no answer. A read that got no answer throws mcp-utils'
 * `describeTransportFailure` (host + cause code + hint) instead of the bare
 * `TypeError('fetch failed')`.
 */

/** Per-request deadline — mcp-utils' DEFAULT_REQUEST_TIMEOUT_MS. */
export const REQUEST_TIMEOUT_MS = 30_000;

/** Minimum spacing between the starts of two requests, process-wide. */
export const MIN_REQUEST_INTERVAL_MS = 250;
/** How many times a rate-limited (429) read is sent again, with `rateLimit: 'retry'`. Writes never are. */
export const MAX_RATE_LIMIT_RETRIES = 2;
/** The wait before a retry when a 429 names none. */
export const DEFAULT_RATE_LIMIT_WAIT_MS = 2_000;
/**
 * The longest single wait a 429 may ask for and still be retried. Two of these
 * keep a rate-limited call inside about 25 s; a longer Retry-After is reported
 * at once rather than slept through.
 */
export const MAX_RATE_LIMIT_WAIT_MS = 10_000;

const realSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One throttle for every request this process makes, so concurrent tool calls
 * line up instead of bursting. Pure to build: nothing is scheduled until the
 * first request.
 */
const pacing: { throttle: Throttle; sleep: (ms: number) => Promise<void> } = {
  throttle: createThrottle({ minIntervalMs: MIN_REQUEST_INTERVAL_MS }),
  sleep: realSleep,
};

/**
 * Test seam: replace the throttle's spacing and the wait used between
 * rate-limit retries. Omitting `sleep` restores the real timer.
 */
export function configurePacing(opts: { minIntervalMs: number; sleep?: (ms: number) => Promise<void> }): void {
  pacing.throttle = createThrottle({ minIntervalMs: opts.minIntervalMs });
  pacing.sleep = opts.sleep ?? realSleep;
}

/** The hint on an Evite write whose outcome is unknown: check, then decide. */
export const WRITE_OUTCOME_HINT =
  'Evite may already have applied this. Check before retrying — evite_list_messages and evite_list_guests ' +
  '(delivery status) for a broadcast, message or send; evite_get_event / evite_list_events for event changes — ' +
  'and do not resend blindly: a resent broadcast or invitation emails the guests again.';

export interface EviteFetchOptions {
  /**
   * This request changes state (it may be a GET — the duplicate-event copy
   * route creates a draft). A transport failure then throws
   * {@link WriteOutcomeUnknownError} instead of the plain error.
   */
  write?: boolean;
  /**
   * Abort with the MCP call (default `true`). `false` for the single-flight
   * session login: one caller cancelling must not fail the others queued on it.
   * The deadline applies either way.
   */
  cancellable?: boolean;
  /** Deadline in ms; defaults to {@link REQUEST_TIMEOUT_MS}. */
  timeoutMs?: number;
  /** Service name for error messages; defaults to `Evite`. */
  service?: string;
  /** Injectable fetch (tests, `loginWithPassword`); defaults to the global `fetch`. */
  fetchImpl?: typeof fetch;
  /**
   * What a 429 does. `'retry'` (READS only): send it again — at most
   * {@link MAX_RATE_LIMIT_RETRIES} times, after the Retry-After it names — and
   * throw `RateLimitError` when that runs out or the wait is longer than
   * {@link MAX_RATE_LIMIT_WAIT_MS}. `'fail'` (writes): throw `RateLimitError`
   * at once; the request is never re-sent. A `write: true` request is never
   * retried whatever this says. Unset: the 429 is returned as it came — the
   * login reads it itself, and a password is never re-sent because of a 429.
   */
  rateLimit?: 'retry' | 'fail';
}

/**
 * `fetch` with a deadline, the MCP call's cancellation, honest write failures,
 * process-wide pacing, and (with `rateLimit`) a bounded 429 back-off for reads.
 */
export async function eviteFetch(
  url: string,
  init: RequestInit,
  opts: EviteFetchOptions = {},
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const res = await pacedFetchOnce(url, init, opts);
    if (res.status !== 429 || !opts.rateLimit) return res;
    const retries = opts.rateLimit === 'retry' && !opts.write ? MAX_RATE_LIMIT_RETRIES : 0;
    const header = res.headers.get('retry-after');
    const seconds = header === null ? NaN : Number(header.trim());
    const asked = Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
    // The 429's body is never read; release it before waiting.
    await res.body?.cancel();
    if (attempt >= retries || (asked !== undefined && asked * 1000 > MAX_RATE_LIMIT_WAIT_MS)) {
      throw new RateLimitError(opts.service ?? 'Evite', asked);
    }
    await pacing.sleep(parseRetryAfterMs(header, { defaultMs: DEFAULT_RATE_LIMIT_WAIT_MS, capMs: MAX_RATE_LIMIT_WAIT_MS }));
  }
}

/** Never aborts: the ambient call signal for a request that must outlive its caller. */
let detached: AbortSignal | undefined;

/** One attempt, in its turn on the throttle. */
function pacedFetchOnce(url: string, init: RequestInit, opts: EviteFetchOptions): Promise<Response> {
  const run = () => pacing.throttle(() => fetchOnce(url, init, opts));
  if (opts.cancellable !== false) return run();
  // The throttle gives up a queued slot when the ambient call is cancelled. A
  // non-cancellable request (the single-flight login others wait on) must keep
  // its place, so it is scheduled outside the caller's cancellation.
  detached ??= new AbortController().signal;
  return withCallSignal(detached, run);
}

async function fetchOnce(url: string, init: RequestInit, opts: EviteFetchOptions): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const service = opts.service ?? 'Evite';
  // Built when the request starts, so time queued behind the throttle does
  // not eat into this request's own deadline.
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = opts.cancellable === false ? deadline : withAmbientCancellation(deadline);
  const impl = opts.fetchImpl ?? fetch;
  try {
    return await impl(url, { ...init, signal });
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === 'TimeoutError';
    if (opts.write) {
      throw new WriteOutcomeUnknownError(service, init.method ?? 'GET', {
        cause,
        hint: WRITE_OUTCOME_HINT,
        ...(timedOut ? { timeoutMs } : {}),
      });
    }
    if (timedOut) {
      throw new McpToolError(`${service} request timed out after ${timeoutMs}ms`, {
        kind: 'timeout',
        cause,
        hint: 'Evite did not answer in time; this was a read, so it is safe to retry.',
      });
    }
    // A read that never got a response: undici's bare `TypeError('fetch
    // failed')` names neither the host nor the reason. Say both, with a hint
    // keyed to the cause (DNS, TLS, refused, an egress proxy's refusal). Still
    // a plain error — a read is safe to retry.
    throw describeTransportFailure(cause, url, service) ?? cause;
  }
}
