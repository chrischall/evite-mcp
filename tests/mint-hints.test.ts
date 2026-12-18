import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  createTestHarness,
  expectCanonicalReadContract,
  expectMintHintContract,
  mintHintReport,
  type ListedTool,
} from '@chrischall/mcp-utils/test';
import type { EviteClient } from '../src/client.js';
import { registerEventTools, eventBriefLine as briefLine } from '../src/tools/events.js';
import { servedTools } from './_tools.js';

/**
 * Context-group hints (`_meta.mint`, mcp-host spec 2026-11-03 D4), read off
 * the served `tools/list`. mcp-utils' `mintHintReport` checks the host
 * contract (shape, one domain, canonical rules, a hint on every tool but the
 * healthcheck); the intent table below is this server's decision.
 */
let tools: ListedTool[];
beforeAll(async () => {
  tools = await servedTools();
});

/** The intent every tool declares — this table is the assertion. */
const EXPECTED_BY_INTENT: Record<string, string[]> = {
  'whats-on': ['evite_list_events'],
  lookup: ['evite_get_event', 'evite_list_guests', 'evite_list_messages', 'evite_list_templates', 'evite_rsvp_summary'],
  send: ['evite_broadcast', 'evite_send', 'evite_send_message'],
  change: [
    'evite_add_guest',
    'evite_cancel_event',
    'evite_create_event',
    'evite_duplicate_event',
    'evite_reinstate_event',
    'evite_remove_guest',
    'evite_rsvp',
    'evite_update_event',
    'evite_update_guest',
    'evite_upload_photo',
  ],
  other: ['evite_upload_slots'],
};

const sorted = (byIntent: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(byIntent).map(([k, v]) => [k, [...v].sort()]));

const mintOf = (name: string) => tools.find((t) => t.name === name)?._meta?.mint as Record<string, unknown>;

describe('_meta.mint on tools/list', () => {
  it('meets the host contract: domain family on every tool but the healthcheck', () => {
    expectMintHintContract(tools, { prefix: 'evite', domain: 'family' });
    expect(mintOf('evite_healthcheck')).toBeUndefined();
  });

  it('declares the intent table, so a new tool cannot skip the decision', () => {
    expect(sorted(mintHintReport(tools, { prefix: 'evite' }).byIntent)).toEqual(sorted(EXPECTED_BY_INTENT));
  });

  it('marks exactly one tool canonical: the events list, for whats-on, with its date range (no subject)', () => {
    expect(mintHintReport(tools, { prefix: 'evite' }).canonical).toEqual(['evite_list_events']);
    const mint = mintOf('evite_list_events');
    // The MCP has no listable subjects (children, properties).
    expect(mint).not.toHaveProperty('subject');
    expect(mint.when).toEqual({ start: 'start', end: 'end' });
    expect(mint.aliases).toEqual(expect.arrayContaining(['party', 'evite']));
    const view = (tools.find((t) => t.name === 'evite_list_events')?.inputSchema?.properties as Record<string, { enum?: string[] }>).view;
    expect(view!.enum).toContain('brief');
  });

  it('records the range decision of every canonical read', () => {
    expectCanonicalReadContract(tools, { evite_list_events: 'ranged' });
  });
});

const here = dirname(fileURLToPath(import.meta.url));
const eventsList = JSON.parse(readFileSync(join(here, 'fixtures', 'events-list.json'), 'utf8')).response;

function briefHarness(listEvents: ReturnType<typeof vi.fn>) {
  const client = { listEvents } as unknown as EviteClient;
  return createTestHarness((server) => registerEventTools(server, client));
}

function envelope(result: { content: Array<{ type: string; text?: string }> }) {
  const text = result.content[0]!.text!;
  return JSON.parse(text) as { untrusted_content: boolean; note: string; data: string[] };
}

describe('evite_list_events view: brief', () => {
  // The date slot is the event's calendar date in the user's zone (the brief
  // contract), so pin the zone.
  beforeEach(() => vi.stubEnv('MCP_USER_TZ', 'America/New_York'));
  afterEach(() => vi.unstubAllEnvs());

  it('answers one line per event inside the untrusted-data envelope', async () => {
    const listEvents = vi.fn(async () => eventsList);
    const h = await briefHarness(listEvents);
    const result = await h.callTool('evite_list_events', { view: 'brief' });
    await h.close();
    const env = envelope(result as never);
    expect(Object.keys(env).slice(0, 2)).toEqual(['untrusted_content', 'note']);
    expect(env.untrusted_content).toBe(true);
    expect(env.note).toMatch(/host/i);
    expect(env.data[0]).toBe('Sample Host Event — 2026-05-29 — past, hosting');
    expect(env.data[1]).toBe('Sample Guest Event — 2026-05-15 — past, rsvp maybe');
    for (const line of env.data) expect(line.length).toBeLessThanOrEqual(120);
  });

  it('asks for upcoming events only, with a bounded page, when status is not given', async () => {
    const listEvents = vi.fn(async () => ({ events: [], totals: {} }));
    const h = await briefHarness(listEvents);
    await h.callTool('evite_list_events', { view: 'brief' });
    await h.close();
    expect(listEvents).toHaveBeenCalledWith(
      expect.objectContaining({ status: ['upcoming'], numResults: 25, filterBy: 'all' }),
    );
  });

  it('keeps the explicit status and the [upcoming, past] default on other rungs', async () => {
    const listEvents = vi.fn(async (_params: Record<string, unknown>) => eventsList);
    const h = await briefHarness(listEvents);
    await h.callTool('evite_list_events', { view: 'brief', status: ['past'], numResults: 5 });
    await h.callTool('evite_list_events', {});
    await h.close();
    expect(listEvents.mock.calls[0]![0]).toMatchObject({ status: ['past'], numResults: 5 });
    expect(listEvents.mock.calls[1]![0]).toMatchObject({ status: ['upcoming', 'past'], numResults: undefined });
  });

  it('answers "-- none" for an empty result', async () => {
    const h = await briefHarness(vi.fn(async () => ({ events: [], totals: {} })));
    const env = envelope((await h.callTool('evite_list_events', { view: 'brief' })) as never);
    await h.close();
    expect(env.data).toEqual(['-- none']);
  });

  it('answers "-- none" when the payload carries no events array', async () => {
    const h = await briefHarness(vi.fn(async () => ({ totals: {} })));
    const env = envelope((await h.callTool('evite_list_events', { view: 'brief' })) as never);
    await h.close();
    expect(env.data).toEqual(['-- none']);
  });

  it('notes "-- more" when the page came back full', async () => {
    const two = { events: eventsList.events.slice(0, 2), totals: {} };
    const h = await briefHarness(vi.fn(async () => two));
    const env = envelope((await h.callTool('evite_list_events', { view: 'brief', numResults: 2 })) as never);
    await h.close();
    expect(env.data).toHaveLength(3);
    expect(env.data[2]).toBe('-- more');
  });
});

describe('evite_list_events with a date range', () => {
  beforeEach(() => {
    vi.stubEnv('MCP_USER_TZ', 'America/New_York');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-10T16:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const ev = (id: string, start?: string) => ({ event_id: id, title: `Event ${id}`, start, status: 'upcoming', is_host: true });
  const line = (id: string, date: string) => `Event ${id} — ${date} — upcoming, hosting`;

  /** An upstream that pages `events` by offset, giving at most `cap` per page. */
  const paged = (events: unknown[], cap = 50) =>
    vi.fn(async (p: { offset?: number; numResults?: number; status: string[] }) => ({
      events: events.slice(p.offset ?? 0, (p.offset ?? 0) + Math.min(p.numResults ?? cap, cap)),
      totals: { all: events.length },
    }));

  async function call(listEvents: ReturnType<typeof paged>, args: Record<string, unknown>) {
    const h = await briefHarness(listEvents);
    const result = await h.callTool('evite_list_events', args);
    await h.close();
    return result as { isError?: boolean; content: Array<{ type: string; text?: string }> };
  }

  it('keeps both inclusive ends and leaves the days outside out, by the date the line prints', async () => {
    const list = paged([
      ev('before', '2026-06-12T03:59:00Z'), // 11:59 pm on the 11th in New York
      ev('first', '2026-06-12T04:00:00Z'), // midnight on the 12th
      ev('last', '2026-06-15T03:59:00Z'), // 11:59 pm on the 14th
      ev('after', '2026-06-15T04:00:00Z'), // midnight on the 15th
    ]);
    const env = envelope(await call(list, { view: 'brief', start: '2026-06-12', end: '2026-06-14' }));
    expect(env.data).toEqual([line('first', '2026-06-12'), line('last', '2026-06-14')]);
  });

  it('leaves an omitted end open', async () => {
    const events = [ev('a', '2026-06-12'), ev('b', '2026-06-13'), ev('c', '2026-06-14')];
    expect(envelope(await call(paged(events), { view: 'brief', start: '2026-06-13' })).data).toEqual([
      line('b', '2026-06-13'),
      line('c', '2026-06-14'),
    ]);
    expect(envelope(await call(paged(events), { view: 'brief', end: '2026-06-13' })).data).toEqual([
      line('a', '2026-06-12'),
      line('b', '2026-06-13'),
    ]);
  });

  it('counts undated events in one note, even when nothing is in range', async () => {
    const one = envelope(await call(paged([ev('x')]), { view: 'brief', start: '2026-06-12', end: '2026-06-14' }));
    expect(one.data).toEqual(['-- 1 event has no date, so it is not in this range', '-- none']);
    const two = envelope(
      await call(paged([ev('x'), ev('y', ''), ev('a', '2026-06-12')]), { view: 'brief', start: '2026-06-12', end: '2026-06-14' }),
    );
    expect(two.data).toEqual(['-- 2 events have no date, so they are not in this range', line('a', '2026-06-12')]);
  });

  it('reads every page, even when the upstream gives short ones, and never sends the range to Evite', async () => {
    const events = Array.from({ length: 7 }, (_, i) => ev(String(i), i === 6 ? '2026-06-12' : '2026-07-01'));
    const list = paged(events, 3);
    const env = envelope(await call(list, { view: 'brief', start: '2026-06-12', end: '2026-06-12', filterBy: 'host', filter: 'Event' }));
    expect(env.data).toEqual([line('6', '2026-06-12')]);
    expect(list.mock.calls.map(([p]) => p.offset)).toEqual([0, 3, 6, 7]);
    for (const [p] of list.mock.calls) {
      expect(p).toMatchObject({ filterBy: 'host', filter: 'Event' });
      expect(p).not.toHaveProperty('start');
      expect(p).not.toHaveProperty('end');
    }
  });

  it('stops when a page repeats, and does not list an event twice', async () => {
    const list = vi.fn(async () => ({ events: [ev('a', '2026-06-12')], totals: {} }));
    const env = envelope(await call(list as never, { view: 'brief', start: '2026-06-12' }));
    expect(env.data).toEqual([line('a', '2026-06-12')]);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('says so when it gives up before the end of the list', async () => {
    const endless = paged(Array.from({ length: 2000 }, (_, i) => ev(String(i), i === 0 ? '2026-06-12' : '2026-07-01')));
    const env = envelope(await call(endless, { view: 'brief', start: '2026-06-12', end: '2026-06-12' }));
    expect(env.data).toEqual(['-- only the first 500 events were checked', line('0', '2026-06-12'), '-- more']);
    expect(endless).toHaveBeenCalledTimes(10);
  });

  it('pages the events in range, with "-- N of M shown"', async () => {
    const events = Array.from({ length: 30 }, (_, i) => ev(String(i), '2026-06-12'));
    const args = { view: 'brief', start: '2026-06-12', end: '2026-06-12' };
    const first = envelope(await call(paged(events), args)).data;
    expect(first).toHaveLength(26);
    expect(first[25]).toBe('-- 25 of 30 shown');
    const next = envelope(await call(paged(events), { ...args, offset: 25, numResults: 2 })).data;
    expect(next).toEqual([line('25', '2026-06-12'), line('26', '2026-06-12'), '-- 2 of 30 shown']);
  });

  it('includes past events unless the range starts after today; an explicit status wins', async () => {
    const statusFor = async (args: Record<string, unknown>) => {
      const list = paged([]);
      await call(list, { view: 'brief', ...args });
      return list.mock.calls[0]![0].status;
    };
    expect(await statusFor({ start: '2026-06-10', end: '2026-06-10' })).toEqual(['upcoming', 'past']);
    expect(await statusFor({ end: '2026-06-20' })).toEqual(['upcoming', 'past']);
    expect(await statusFor({ start: '2026-06-11', end: '2026-06-20' })).toEqual(['upcoming']);
    expect(await statusFor({ start: '2026-06-01', status: ['canceled'] })).toEqual(['canceled']);
  });

  it('applies the range on the other rungs too, and reports it', async () => {
    const events = [ev('a', '2026-06-12'), ev('b', '2026-06-20'), ev('c')];
    const res = await call(paged(events), { view: 'full', start: '2026-06-12', end: '2026-06-14' });
    expect(JSON.parse(res.content[0]!.text!)).toEqual({
      events: [events[0]],
      totals: { all: 3 },
      range: { start: '2026-06-12', end: '2026-06-14', matched: 1, undated: 1, complete: true },
    });
  });

  it('keeps events that carry no id, each on its own', async () => {
    const noId = () => ({ title: 'Picnic', start: '2026-06-12', status: 'upcoming', is_host: true });
    const env = envelope(await call(paged([noId(), noId()]), { view: 'brief', start: '2026-06-12' }));
    expect(env.data).toEqual(Array(2).fill('Picnic — 2026-06-12 — upcoming, hosting'));
  });

  it('reads a payload with no events array as none', async () => {
    const env = envelope(await call(vi.fn(async () => ({ totals: {} })) as never, { view: 'brief', start: '2026-06-12' }));
    expect(env.data).toEqual(['-- none']);
  });

  it('refuses a malformed day and a range that ends before it starts, before any request', async () => {
    const list = paged([]);
    expect((await call(list, { start: 'June 12' })).isError).toBe(true);
    const inverted = await call(list, { start: '2026-06-14', end: '2026-06-12' });
    expect(inverted.isError).toBe(true);
    expect(inverted.content[0]!.text).toContain('end must not be before start');
    expect(list).not.toHaveBeenCalled();
  });
});

describe('briefLine', () => {
  beforeEach(() => vi.stubEnv('MCP_USER_TZ', 'America/New_York'));
  afterEach(() => vi.unstubAllEnvs());

  it('dates the line by the start\'s calendar day in the user\'s zone, never UTC by accident', () => {
    // 01:00Z on Jun 2 is still the evening of Jun 1 in New York.
    expect(briefLine({ title: 'Late party', start: '2026-06-02T01:00:00Z', status: 'upcoming', is_host: true })).toBe(
      'Late party — 2026-06-01 — upcoming, hosting',
    );
  });

  it('escapes a bare "--" title too, since the date tail would make it read as a note', () => {
    expect(briefLine({ title: '--', start: '2026-06-01', is_host: true })).toBe('\\-- — 2026-06-01 — hosting');
  });

  it('shortens a long title to keep the line within 120 characters', () => {
    const line = briefLine({ title: 'x'.repeat(200), start: '2026-06-01T12:00:00Z', status: 'upcoming', is_host: true });
    expect(line.length).toBe(120);
    expect(line.endsWith('… — 2026-06-01 — upcoming, hosting')).toBe(true);
  });

  it('says "no date", "(untitled)" and "no reply" where the event says nothing', () => {
    expect(briefLine({})).toBe('(untitled) — no date — no reply');
    expect(briefLine(null)).toBe('(untitled) — no date — no reply');
    expect(briefLine({ title: '  ', start: '', status: 'upcoming', rsvp: '' })).toBe('(untitled) — no date — upcoming, no reply');
  });

  it('escapes a title that starts with "-- " or "\\" with one leading backslash, so it never reads as a note', () => {
    expect(briefLine({ title: '-- none', start: '2026-06-01', status: 'upcoming', is_host: true })).toBe(
      '\\-- none — 2026-06-01 — upcoming, hosting',
    );
    expect(briefLine({ title: '\\back', start: '2026-06-01', status: 'upcoming', is_host: true })).toBe(
      '\\\\back — 2026-06-01 — upcoming, hosting',
    );
    expect(briefLine({ title: '--not a note', is_host: true })).toBe('--not a note — no date — hosting');
  });

  it('cuts the line as a WHOLE to 120 characters, title first, even when the tail alone overflows', () => {
    const line = briefLine({ title: 'Picnic in the park', start: '2026-06-01', status: 's'.repeat(200), is_host: true });
    expect(line.length).toBeLessThanOrEqual(120);
    expect(line.startsWith('Picnic')).toBe(true);
    expect(line).toContain(' — 2026-06-01 — ');
  });
});
