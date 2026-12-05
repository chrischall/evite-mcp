import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createTestHarness, expectMintHintContract, mintHintReport, type ListedTool } from '@chrischall/mcp-utils/test';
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

  it('marks exactly one tool canonical: the events list, for whats-on (no subject, no range)', () => {
    expect(mintHintReport(tools, { prefix: 'evite' }).canonical).toEqual(['evite_list_events']);
    const mint = mintOf('evite_list_events');
    // Evite's list takes no date range and the MCP has no listable subjects
    // (children, properties): neither `when` nor `subject` is honest here.
    expect(mint).not.toHaveProperty('subject');
    expect(mint).not.toHaveProperty('when');
    expect(mint.aliases).toEqual(expect.arrayContaining(['party', 'evite']));
    const view = (tools.find((t) => t.name === 'evite_list_events')?.inputSchema?.properties as Record<string, { enum?: string[] }>).view;
    expect(view!.enum).toContain('brief');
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
