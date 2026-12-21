import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { EviteClient } from '../src/client.js';
import {
  EdgeBlockedError,
  McpToolError,
  RateLimitError,
  SessionNotAuthenticatedError,
} from '@chrischall/mcp-utils';
import { InvalidCredentialsError } from '../src/auth-login.js';
import { configurePacing } from '../src/http.js';

const here = dirname(fileURLToPath(import.meta.url));
const loadFixture = (name: string): { response: unknown } =>
  JSON.parse(readFileSync(join(here, 'fixtures', name), 'utf8'));

const eventsList = loadFixture('events-list.json').response as {
  events: unknown[];
  totals: Record<string, number>;
};
const eventDetail = loadFixture('event-detail.json').response;
const eventGuests = loadFixture('event-guests.json').response as {
  guests: unknown[];
  summary: Record<string, unknown>;
};
const eventPosts = loadFixture('event-posts.json').response as { posts: unknown[] };

/** Stub `fetch` with a queue of responses. Returns the spy. */
function mockFetch(...responses: Array<{ status?: number; body?: unknown; rawBody?: string }>) {
  let i = 0;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    const r = responses[Math.min(i, responses.length - 1)]!;
    i++;
    const body = r.rawBody ?? (r.body !== undefined ? JSON.stringify(r.body) : '');
    return new Response(body, { status: r.status ?? 200 }) as unknown as Response;
  });
}

/** A client wired to a fixed, injected session (no resolver / no bootstrap). */
const fakeSession = { cookieHeader: 'x-evite-session=s; evtsession=e' };
const newClient = () =>
  new EviteClient({ resolveSession: async () => fakeSession });

afterEach(() => vi.restoreAllMocks());

describe('EviteClient — listEvents', () => {
  it('GETs /services/events/v1/ with the cookie header and repeatable status params', async () => {
    const fetchSpy = mockFetch({ body: eventsList });
    const client = newClient();
    const result = await client.listEvents({ filterBy: 'all', status: ['upcoming', 'past'] });

    expect(result.events).toEqual(eventsList.events);
    expect(result.totals).toEqual(eventsList.totals);

    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url.startsWith('https://www.evite.com/services/events/v1/?')).toBe(true);
    expect(url).toContain('filterBy=all');
    expect(url).toContain('type=invitation');
    // status is repeatable, not comma-joined:
    expect(url).toContain('status=upcoming');
    expect(url).toContain('status=past');
    expect(url).not.toContain('status=upcoming%2Cpast');

    const init = fetchSpy.mock.calls[0]![1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers.cookie).toBe('x-evite-session=s; evtsession=e');
  });

  it('omits empty optional params and defaults type=invitation', async () => {
    const fetchSpy = mockFetch({ body: eventsList });
    const client = newClient();
    await client.listEvents({ filterBy: 'host', status: ['past'] });
    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url).toContain('type=invitation');
    expect(url).not.toContain('offset=');
    expect(url).not.toContain('numResults=');
    expect(url).not.toContain('filter=');
  });

  it('passes through offset, numResults, and filter when provided', async () => {
    const fetchSpy = mockFetch({ body: eventsList });
    const client = newClient();
    await client.listEvents({ filterBy: 'all', status: ['past'], offset: 10, numResults: 5, filter: 'pool' });
    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url).toContain('offset=10');
    expect(url).toContain('numResults=5');
    expect(url).toContain('filter=pool');
  });

  it('resolves the session lazily — only on the first call', async () => {
    mockFetch({ body: eventsList }, { body: eventsList });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });
    expect(resolver).not.toHaveBeenCalled();
    await client.listEvents({ filterBy: 'all', status: ['past'] });
    await client.listEvents({ filterBy: 'all', status: ['past'] });
    expect(resolver).toHaveBeenCalledTimes(1);
  });

  it('serializes concurrent first calls onto a single session resolution', async () => {
    mockFetch({ body: eventsList }, { body: eventsList });
    let release: ((s: typeof fakeSession) => void) | undefined;
    const resolver = vi.fn(
      () =>
        new Promise<typeof fakeSession>((res) => {
          release = res;
        }),
    );
    const client = new EviteClient({ resolveSession: resolver });
    const p1 = client.listEvents({ filterBy: 'all', status: ['past'] });
    const p2 = client.listEvents({ filterBy: 'all', status: ['past'] });
    release!(fakeSession);
    await Promise.all([p1, p2]);
    expect(resolver).toHaveBeenCalledTimes(1);
  });

  it('retries session resolution after a transient failure instead of caching the rejection', async () => {
    mockFetch({ body: eventsList });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockRejectedValueOnce(new Error('transient network blip'))
      .mockResolvedValueOnce(fakeSession);
    const client = new EviteClient({ resolveSession: resolver });

    await expect(client.listEvents({ filterBy: 'all', status: ['past'] })).rejects.toThrow(
      'transient network blip',
    );

    // Second call must invoke the resolver again — not rethrow the cached rejection.
    const result = await client.listEvents({ filterBy: 'all', status: ['past'] });
    expect(result.events).toEqual(eventsList.events);
    expect(resolver).toHaveBeenCalledTimes(2);
  });
});

describe('EviteClient — single-event sub-resources', () => {
  it('getEvent hits /services/event/v1/{id} (singular)', async () => {
    const fetchSpy = mockFetch({ body: eventDetail });
    const client = newClient();
    const result = await client.getEvent('EVENTID0');
    expect(result).toEqual(eventDetail);
    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url).toBe('https://www.evite.com/services/event/v1/EVENTID0');
  });

  it('listGuests hits /services/event/v1/{id}/guests/ and returns {guests,summary}', async () => {
    const fetchSpy = mockFetch({ body: eventGuests });
    const client = newClient();
    const result = await client.listGuests('EVENTID0');
    expect(result.guests).toEqual(eventGuests.guests);
    expect(result.summary).toEqual(eventGuests.summary);
    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url).toBe('https://www.evite.com/services/event/v1/EVENTID0/guests/');
  });

  it('rsvpSummary returns just the summary slice of listGuests', async () => {
    mockFetch({ body: eventGuests });
    const client = newClient();
    const summary = await client.rsvpSummary('EVENTID0');
    expect(summary).toEqual(eventGuests.summary);
  });

  it('listMessages hits /services/event/v1/{id}/posts/', async () => {
    const fetchSpy = mockFetch({ body: eventPosts });
    const client = newClient();
    const result = await client.listMessages('EVENTID0');
    expect(result.posts).toEqual(eventPosts.posts);
    const url = fetchSpy.mock.calls[0]![0] as string;
    expect(url).toBe('https://www.evite.com/services/event/v1/EVENTID0/posts/');
  });
});

describe('EviteClient — error handling', () => {
  it('maps 401 to SessionNotAuthenticatedError', async () => {
    mockFetch({ status: 401, rawBody: '' });
    const client = newClient();
    await expect(client.listEvents({ filterBy: 'all', status: ['past'] })).rejects.toBeInstanceOf(
      SessionNotAuthenticatedError,
    );
  });

  it('maps a 403 whose body says the session is not authenticated to SessionNotAuthenticatedError', async () => {
    mockFetch({ status: 403, rawBody: '{"detail":"Authentication credentials were not provided."}' });
    const client = newClient();
    await expect(client.getEvent('X')).rejects.toBeInstanceOf(SessionNotAuthenticatedError);
  });

  it('runs a non-2xx body through truncation/redaction (no token leakage)', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.s3cr3tSignaturePart';
    const leaky = `upstream error Bearer abcdef0123456789 with ${jwt} stuff`;
    mockFetch({ status: 500, rawBody: leaky });
    const client = newClient();
    let caught: unknown;
    try {
      await client.getEvent('X');
    } catch (e) {
      caught = e;
    }
    const msg = (caught as Error).message;
    expect(msg).toContain('500');
    expect(msg).not.toContain('abcdef0123456789');
    expect(msg).not.toContain(jwt);
    expect(msg).toContain('[REDACTED]');
  });

  it('surfaces a 404 with the path but no body leakage', async () => {
    mockFetch({ status: 404, rawBody: 'not found' });
    const client = newClient();
    await expect(client.getEvent('MISSING')).rejects.toThrow(/404/);
  });

  it('tolerates a non-2xx whose body read fails (no body in the error)', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return {
        status: 500,
        ok: false,
        text: async () => {
          throw new Error('stream broke');
        },
      } as unknown as Response;
    });
    const client = newClient();
    await expect(client.getEvent('X')).rejects.toThrow(/Evite error 500/);
  });
});

// chrischall/mcp-host#1015: a CDN/WAF refusal page can arrive as a 401 too.
// Nothing judged the session, so it must read as edge_blocked — not "not
// authenticated" — and must not cost a re-login (which would drop the session).
const CLOUDFRONT_401 =
  '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">' +
  '<HTML><HEAD><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=iso-8859-1">' +
  '<TITLE>ERROR: The request could not be satisfied</TITLE></HEAD><BODY>' +
  '<H1>401 ERROR</H1><H2>The request could not be satisfied.</H2><HR noshade size="1px">' +
  "Request blocked. We can't connect to the server for this app or website at this time." +
  '<BR clear="all"><HR noshade size="1px"><PRE>Generated by cloudfront (CloudFront)\n' +
  'Request ID: AbCdEfGhIjKlMnOpQrStUvWxYz0123456789==</PRE><ADDRESS></ADDRESS></BODY></HTML>';

describe('EviteClient — 401 edge block (mcp-host#1015)', () => {
  it('a 401 CloudFront block page on a read is EdgeBlockedError — no re-login, session kept', async () => {
    const spy = mockFetch({ status: 401, rawBody: CLOUDFRONT_401 });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });

    const err = await client.getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EdgeBlockedError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
    expect((err as EdgeBlockedError).vendor).toBe('CloudFront');
    expect((err as EdgeBlockedError).status).toBe(401);
    expect((err as Error).message).not.toMatch(/not authenticated|sign in/i);
    expect(resolver).toHaveBeenCalledTimes(1); // no re-login
    expect(spy).toHaveBeenCalledTimes(1); // no replay
  });

  it('a genuine 401 whose re-login meets an edge block surfaces EdgeBlockedError, not "go sign in"', async () => {
    mockFetch({ status: 401, rawBody: '{"detail":"Authentication credentials were not provided."}' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new EdgeBlockedError(401, 'CloudFront', { service: 'Evite' }));
    const client = new EviteClient({ resolveSession: resolver });
    const err = await client.getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EdgeBlockedError);
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('a 401 whose body cannot be read is not shown to be a block — still SessionNotAuthenticatedError', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        ({
          status: 401,
          ok: false,
          headers: new Headers(),
          clone: () => ({
            text: async () => {
              throw new Error('stream broke');
            },
          }),
        }) as unknown as Response,
    );
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new SessionNotAuthenticatedError('Evite', 'https://www.evite.com'));
    const err = await new EviteClient({ resolveSession: resolver }).getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SessionNotAuthenticatedError);
  });

  it('control: a genuine 401 (JSON, no block markers) is still SessionNotAuthenticatedError', async () => {
    mockFetch({ status: 401, rawBody: '{"detail":"Authentication credentials were not provided."}' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new SessionNotAuthenticatedError('Evite', 'https://www.evite.com'));
    const client = new EviteClient({ resolveSession: resolver });
    const err = await client.getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SessionNotAuthenticatedError);
    expect(err).not.toBeInstanceOf(EdgeBlockedError);
  });

  it('control: a genuine 401 costs exactly one re-login and one replay', async () => {
    const spy = mockFetch(
      { status: 401, rawBody: '{"detail":"Authentication credentials were not provided."}' },
      { status: 401, rawBody: '{"detail":"Authentication credentials were not provided."}' },
    );
    const resolver = vi.fn(async () => fakeSession);
    const err = await new EviteClient({ resolveSession: resolver }).getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SessionNotAuthenticatedError);
    expect(resolver).toHaveBeenCalledTimes(2); // initial login + exactly one re-login
    expect(spy).toHaveBeenCalledTimes(2); // original + exactly one replay
  });
});

describe('EviteClient — read re-login on expiry', () => {
  it('re-logs-in once on a 401 GET (creds configured) and replays the read', async () => {
    mockFetch({ status: 401, rawBody: '' }, { body: eventsList });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockResolvedValueOnce(fakeSession);
    const client = new EviteClient({ resolveSession: resolver });

    const result = await client.listEvents({ filterBy: 'all', status: ['past'] });
    expect(result.events).toEqual(eventsList.events);
    expect(resolver).toHaveBeenCalledTimes(2); // initial + one re-login
  });

  it('surfaces the sign-in error when re-login also fails (no creds)', async () => {
    mockFetch({ status: 401, rawBody: '' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new SessionNotAuthenticatedError('Evite', 'https://www.evite.com'));
    const client = new EviteClient({ resolveSession: resolver });

    await expect(
      client.listEvents({ filterBy: 'all', status: ['past'] }),
    ).rejects.toBeInstanceOf(SessionNotAuthenticatedError);
  });
});

describe('EviteClient — health', () => {
  it('reports unresolved before the first call', () => {
    const client = newClient();
    const h = client.health();
    expect(h.ok).toBe(true);
    expect(h.authMode).toBe('unresolved');
  });

  it('reports resolved after a successful call', async () => {
    mockFetch({ body: eventsList });
    const client = newClient();
    await client.listEvents({ filterBy: 'all', status: ['past'] });
    expect(client.health().authMode).toBe('resolved');
  });

  it('constructs with the default resolver when no options are passed', () => {
    const client = new EviteClient();
    expect(client.health().authMode).toBe('unresolved');
  });
});

describe('EviteClient — listTemplates', () => {
  const galleryHtml = `
    <a href="/invitation/camp-confetti_vanilla_kids/create">x</a>
    <a href="/invitation/balloon-bash_blue_bday/preview">y</a>
    <a href="/invitation/camp-confetti_vanilla_kids/create">dup</a>
    <a href="/somewhere/else/">z</a>`;

  it('GETs the gallery category page and parses unique slugs + display names', async () => {
    const spy = mockFetch({ rawBody: galleryHtml });
    const client = newClient();
    const res = await client.listTemplates('birthday/kids-teens/kids-birthday');

    expect(spy.mock.calls[0]![0]).toBe(
      'https://www.evite.com/invites/birthday/kids-teens/kids-birthday/',
    );
    expect(res.count).toBe(2); // deduped
    expect(res.templates).toEqual([
      { templateName: 'camp-confetti_vanilla_kids', displayName: 'Camp Confetti' },
      { templateName: 'balloon-bash_blue_bday', displayName: 'Balloon Bash' },
    ]);
  });

  it('appends the free filter when free_only is set', async () => {
    const spy = mockFetch({ rawBody: galleryHtml });
    const client = newClient();
    await client.listTemplates('party', true);
    expect(spy.mock.calls[0]![0]).toBe(
      'https://www.evite.com/invites/party/?active_filter=free_premium%2Cfree',
    );
  });
});

describe('EviteClient — getHtml / write error paths', () => {
  it('maps a 401 on an HTML scrape (listTemplates) to SessionNotAuthenticatedError', async () => {
    mockFetch({ status: 401, rawBody: '' });
    await expect(newClient().listTemplates('party')).rejects.toBeInstanceOf(SessionNotAuthenticatedError);
  });

  it('surfaces the sign-in error when an HTML-scrape re-login also fails (getHtml false branch)', async () => {
    // Mirrors the get() false-branch test (the manager's re-login rejects →
    // withSession() surfaces the original 401 response → it maps to the
    // sign-in error) for the getHtml path.
    mockFetch({ status: 401, rawBody: '' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new SessionNotAuthenticatedError('Evite', 'https://www.evite.com'));
    const client = new EviteClient({ resolveSession: resolver });

    await expect(client.listTemplates('party')).rejects.toBeInstanceOf(SessionNotAuthenticatedError);
  });

  it('surfaces a non-2xx HTML-scrape failure with the path', async () => {
    mockFetch({ status: 500, rawBody: 'oops' });
    await expect(newClient().listTemplates('party')).rejects.toThrow(/Evite error 500/);
  });

  it('tolerates an unreadable HTML-scrape error body', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      ({ status: 500, ok: false, text: async () => { throw new Error('broke'); } } as unknown as Response));
    await expect(newClient().listTemplates('party')).rejects.toThrow(/Evite error 500/);
  });

  it('surfaces a non-2xx write failure via the shared formatter', async () => {
    mockFetch({ status: 500, rawBody: 'server error' });
    await expect(newClient().rsvp('EV', 'G', { response: 'yes', numberOfAdults: 1, numberOfKids: 0 })).rejects.toThrow(/Evite error 500/);
  });

  it('tolerates an unreadable write error body', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      ({ status: 500, ok: false, text: async () => { throw new Error('broke'); } } as unknown as Response));
    await expect(newClient().rsvp('E', 'G', { response: 'yes', numberOfAdults: 1, numberOfKids: 0 })).rejects.toThrow(/Evite error 500/);
  });
});

// fleet-audit #100: a 403 is not automatically an expired session. Evite also
// 403s a perfectly valid session that simply may not touch this event (not the
// host, someone else's event). Treating every 403 as expiry cost a full
// password login per call and then told the user to "go sign in".
describe('EviteClient — 403: forbidden vs expired', () => {
  const DENIED = '{"detail":"You do not have permission to perform this action."}';
  const NOT_AUTHED = '{"detail":"Authentication credentials were not provided."}';

  it('a 403 on a still-valid session is reported as forbidden, with no re-login', async () => {
    // 403 on the call; the session probe (a cheap authenticated list) is fine.
    const spy = mockFetch({ status: 403, rawBody: DENIED }, { body: eventsList });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });

    const err = await client.getEvent('SOMEONE_ELSES').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
    expect((err as Error).message).toMatch(/403|refused|access/i);
    expect((err as { hint?: string }).hint).toMatch(/host|access/i);
    expect(resolver).toHaveBeenCalledTimes(1); // no password re-login
    // The probe carried the same session cookie and hit the events list.
    expect(spy).toHaveBeenCalledTimes(2);
    expect(String(spy.mock.calls[1]![0])).toContain('/services/events/v1/');
    expect((spy.mock.calls[1]![1] as RequestInit & { headers: Record<string, string> }).headers.cookie).toBe(
      fakeSession.cookieHeader,
    );
  });

  it('an ambiguous 403 body is settled by the probe: probe also 403 → expired → one re-login + replay', async () => {
    const spy = mockFetch(
      { status: 403, rawBody: '{"error":"HTTP_403"}' },
      { status: 403, rawBody: '{"error":"HTTP_403"}' }, // probe: session is dead
      { body: eventDetail }, // replay after re-login
    );
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.getEvent('X')).resolves.toEqual(eventDetail);
    expect(resolver).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  // chrischall/mcp-host#1015: a CDN/WAF refusal page answers 403 before Evite
  // ever sees the cookie. It is not an expired session — treating it as one
  // probed (also blocked → "expired"), cleared the cached session, and ran a
  // password re-login against the same blocked edge.
  it('a 403 CloudFront block page is EdgeBlockedError — no probe, no re-login', async () => {
    const CLOUDFRONT_BLOCK =
      '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">' +
      '<HTML><HEAD><META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=iso-8859-1">' +
      '<TITLE>ERROR: The request could not be satisfied</TITLE></HEAD><BODY>' +
      '<H1>403 ERROR</H1><H2>The request could not be satisfied.</H2><HR noshade size="1px">' +
      "Request blocked. We can't connect to the server for this app or website at this time." +
      '<BR clear="all"><HR noshade size="1px"><PRE>Generated by cloudfront (CloudFront)\n' +
      'Request ID: AbCdEfGhIjKlMnOpQrStUvWxYz0123456789==</PRE><ADDRESS></ADDRESS></BODY></HTML>';
    const spy = mockFetch({ status: 403, rawBody: CLOUDFRONT_BLOCK });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });

    const err = await client.getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EdgeBlockedError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
    expect((err as EdgeBlockedError).vendor).toBe('CloudFront');
    expect(resolver).toHaveBeenCalledTimes(1); // no re-login
    expect(spy).toHaveBeenCalledTimes(1); // no session probe
  });

  it('a 403 whose body names authentication re-logs-in without probing', async () => {
    const spy = mockFetch({ status: 403, rawBody: NOT_AUTHED }, { body: eventDetail });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.getEvent('X')).resolves.toEqual(eventDetail);
    expect(resolver).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('a 403 that survives a fresh re-login is forbidden, not "go sign in"', async () => {
    mockFetch(
      { status: 403, rawBody: '' },
      { status: 403, rawBody: '' }, // probe: looked dead, so re-login
      { status: 403, rawBody: '' }, // replay with the FRESH session still 403s
    );
    const err = await newClient().getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
  });

  it('treats a probe that cannot complete as expiry (the old, safe behaviour)', async () => {
    let n = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      n++;
      if (n === 1) return new Response('', { status: 403 });
      if (n === 2) throw new Error('network down'); // the probe
      return new Response(JSON.stringify(eventDetail), { status: 200 });
    });
    const resolver = vi.fn(async () => fakeSession);
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.getEvent('X')).resolves.toEqual(eventDetail);
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('an unreadable 403 body falls through to the probe', async () => {
    let n = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      n++;
      if (n === 1) {
        return {
          status: 403,
          ok: false,
          clone: () => ({ text: () => Promise.reject(new Error('stream broken')) }),
        } as unknown as Response;
      }
      return new Response(JSON.stringify(eventsList), { status: 200 }); // probe: alive
    });
    const err = await newClient().getEvent('X').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
    expect(n).toBe(2);
  });

  it('getHtml (template gallery) applies the same forbidden mapping', async () => {
    mockFetch({ status: 403, rawBody: DENIED }, { body: eventsList });
    const err = await newClient().listTemplates('birthday').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect(err).not.toBeInstanceOf(SessionNotAuthenticatedError);
  });
});

describe('EviteClient — login failure handling', () => {
  it('caches a rejected-credentials login: later calls do not re-POST the password', async () => {
    const fetchSpy = mockFetch({ body: eventsList });
    const resolver = vi.fn(async (): Promise<typeof fakeSession> => {
      throw new InvalidCredentialsError();
    });
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.listEvents({ filterBy: 'all', status: ['past'] })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    await expect(client.getEvent('X')).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('surfaces a rate-limited re-login as RateLimitError rather than "go sign in"', async () => {
    mockFetch({ status: 401, rawBody: '' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new RateLimitError('Evite', 60));
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.getEvent('X')).rejects.toBeInstanceOf(RateLimitError);
  });

  it('still reports a plain failed re-login (no creds) as the sign-in error', async () => {
    mockFetch({ status: 401, rawBody: '' });
    const resolver = vi
      .fn<() => Promise<typeof fakeSession>>()
      .mockResolvedValueOnce(fakeSession)
      .mockRejectedValueOnce(new Error('bridge offline'));
    const client = new EviteClient({ resolveSession: resolver });
    await expect(client.getEvent('X')).rejects.toBeInstanceOf(SessionNotAuthenticatedError);
  });
});

describe('EviteClient — rate-limit back-off on the data path', () => {
  let sleeps: number[];
  beforeEach(() => {
    sleeps = [];
    configurePacing({ minIntervalMs: 0, sleep: async (ms) => void sleeps.push(ms) });
  });
  afterEach(() => configurePacing({ minIntervalMs: 0 }));

  const tooMany = () => new Response('slow down', { status: 429, headers: { 'retry-after': '2' } });

  it('a read waits out a 429 and then succeeds', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(tooMany())
      .mockResolvedValueOnce(new Response(JSON.stringify(eventDetail)));
    await expect(newClient().getEvent('E1')).resolves.toEqual(eventDetail);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([2000]);
  });

  it('a write the service refused with a 429 is never re-sent', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => tooMany());
    await expect(newClient().cancelEvent('E1')).rejects.toBeInstanceOf(RateLimitError);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it('a read still rate limited after two retries reports RateLimitError', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => tooMany());
    await expect(newClient().getEvent('E1')).rejects.toBeInstanceOf(RateLimitError);
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
