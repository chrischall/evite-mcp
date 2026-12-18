import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  NO_DATE,
  asRecord,
  asString,
  briefDate,
  briefLine,
  briefWindowParams,
  inBriefWindow,
  todayIso,
  toolAnnotations,
} from '@chrischall/mcp-utils';
import { listEventsView, viewArg, viewResponse } from '../view.js';
import type { EviteClient, EventStatus, ListEventsParams } from '../client.js';
import { familyMeta } from './hints.js';

const EVENT_STATUS = ['upcoming', 'draft', 'archived', 'past', 'canceled'] as const;

const { start: rangeStart, end: rangeEnd } = briefWindowParams();

const listEventsArgs = z.object({
  filterBy: z
    .enum(['all', 'host', 'others'])
    .default('all')
    .describe('Whose events to list: all, host (you are hosting), or others (you are a guest).'),
  status: z
    .array(z.enum(EVENT_STATUS))
    .optional()
    .describe(
      'Repeatable status filter (upcoming, draft, archived, past, canceled). ' +
        'Default: upcoming + past; with view "brief", upcoming only. With start/end: ' +
        'upcoming + past, or upcoming only when start is after today.',
    ),
  offset: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe('Pagination offset. With start/end it counts the events in range.'),
  numResults: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Page size. With start/end it counts the events in range.'),
  filter: z.string().optional().describe('Free-text search over event titles.'),
  start: rangeStart.describe('First day to include (YYYY-MM-DD, inclusive), by the day each event starts in your time zone.'),
  end: rangeEnd.describe('Last day to include (YYYY-MM-DD, inclusive), by the day each event starts in your time zone.'),
});

const eventIdArgs = z.object({
  event_id: z.string().min(1).describe('Evite event id (event_id from evite_list_events).'),
});

const listTemplatesArgs = z.object({
  category: z
    .string()
    .min(1)
    .describe(
      'Gallery category path, e.g. "birthday/kids-teens/kids-birthday", "party", or "wedding".',
    ),
  free_only: z.boolean().default(false).describe('List only free (non-premium) templates.'),
});

/** The page a brief read asks for when the caller names none, so "-- more" can be said truthfully. */
export const BRIEF_PAGE = 25;

/**
 * One event as one brief line (mcp-utils' `briefLine`: `title — <YYYY-MM-DD |
 * no date> — <status>`, at most 120 characters, a note-like title escaped).
 * Read only from fields the list endpoint carries (`title`, `start`, `status`,
 * `is_host`, `rsvp` — see tests/fixtures/events-list.json). The status is
 * Evite's own event status plus your part in it: `hosting`, `rsvp
 * <yes|no|maybe>`, or `no reply`.
 */
export function eventBriefLine(event: unknown): string {
  const ev = asRecord(event) ?? {};
  const rsvp = asString(ev.rsvp, { trim: true });
  const role = ev.is_host === true ? 'hosting' : rsvp ? `rsvp ${rsvp}` : 'no reply';
  const status = asString(ev.status, { trim: true });
  return briefLine({
    title: asString(ev.title, { trim: true }),
    date: briefDate(ev.start),
    status: status ? `${status}, ${role}` : role,
  });
}

/** How a ranged read pages Evite: 50 at a time, at most 10 pages. */
const RANGE_PAGE = 50;
const RANGE_MAX_PAGES = 10;

/**
 * Every event that starts in an inclusive range of days. Evite's list endpoint
 * has no date parameter and its order is not documented, so this reads the
 * list to its end and filters on the same {@link briefDate} day the brief line
 * prints. A short page is not taken as the last one (the page size may be
 * capped upstream): only a page with no new event is. `complete` is false when
 * the page limit stopped the read first.
 */
async function listEventsInRange(
  client: EviteClient,
  params: Pick<ListEventsParams, 'filterBy' | 'status' | 'filter'>,
  range: { start?: string; end?: string },
) {
  const seen = new Set<unknown>();
  const matched: unknown[] = [];
  let totals: Record<string, number> | undefined;
  let undated = 0;
  let checked = 0;
  for (let page = 0; page < RANGE_MAX_PAGES; page++) {
    const data = await client.listEvents({ ...params, offset: checked, numResults: RANGE_PAGE });
    totals ??= data.totals;
    const events: unknown[] = Array.isArray(data.events) ? data.events : [];
    const fresh = events.filter((event) => {
      const id = asRecord(event)?.event_id ?? event;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    if (fresh.length === 0) return { matched, totals, undated, checked, complete: true };
    for (const event of fresh) {
      const date = briefDate(asRecord(event)?.start);
      if (date === NO_DATE) undated++;
      else if (inBriefWindow(date, range.start, range.end)) matched.push(event);
    }
    checked += events.length;
  }
  return { matched, totals, undated, checked, complete: false };
}

export function registerEventTools(server: McpServer, client: EviteClient): void {
  server.registerTool(
    'evite_list_events',
    {
      description:
        'List your Evite events (GET /services/events/v1/). Returns events plus a totals breakdown. ' +
        'filterBy=others returns events where you are a guest. view "brief" answers one line per ' +
        `event (title — start — status), upcoming events only unless status is given, ${BRIEF_PAGE} per page ` +
        'unless numResults is given. start/end (YYYY-MM-DD, both inclusive) keep only events that start on ' +
        'those days; events with no date are counted, not listed.',
      annotations: toolAnnotations({ title: 'List Evite events', openWorld: true }),
      _meta: familyMeta('whats-on', {
        canonical: true,
        when: { start: 'start', end: 'end' },
        aliases: ['party', 'parties', 'invitations', 'invites', 'evite', 'rsvps', 'birthday party'],
      }),
      inputSchema: z
        .object({ ...listEventsArgs.shape, view: listEventsView.viewArg() })
        .refine(({ start, end }) => !start || !end || start <= end, {
          path: ['end'],
          message: 'end must not be before start',
        }),
    },
    async (args) => {
      const brief = listEventsView.isBrief(args.view);
      const numResults = args.numResults ?? (brief ? BRIEF_PAGE : undefined);
      const { start, end } = args;
      if (start || end) {
        const { matched, totals, undated, checked, complete } = await listEventsInRange(
          client,
          {
            filterBy: args.filterBy,
            // Earlier today is already "past" to Evite, so only a range that
            // starts after today can skip those.
            status: args.status ?? (start && start > todayIso() ? ['upcoming'] : ['upcoming', 'past']),
            filter: args.filter,
          },
          { start, end },
        );
        const from = args.offset ?? 0;
        const events = matched.slice(from, numResults === undefined ? undefined : from + numResults);
        if (!brief) {
          return listEventsView.viewResponse(args.view, {
            events,
            totals,
            range: { start, end, matched: matched.length, undated, complete },
          });
        }
        const header: string[] = [];
        if (undated === 1) header.push('1 event has no date, so it is not in this range');
        if (undated > 1) header.push(`${undated} events have no date, so they are not in this range`);
        if (!complete) header.push(`only the first ${checked} events were checked`);
        return listEventsView.briefResult(events.map(eventBriefLine), {
          header,
          ...(complete ? { total: matched.length } : { more: true }),
        });
      }
      const data = await client.listEvents({
        filterBy: args.filterBy,
        status: (args.status ?? (brief ? ['upcoming'] : ['upcoming', 'past'])) as EventStatus[],
        offset: args.offset,
        numResults,
        filter: args.filter,
      });
      if (!brief) return listEventsView.viewResponse(args.view, data);
      const events = Array.isArray(data?.events) ? data.events : [];
      // Evite's totals overlap across statuses, so no honest M exists for
      // "-- N of M shown"; a full page is the signal that more may follow.
      return listEventsView.briefResult(events.map(eventBriefLine), {
        more: numResults !== undefined && events.length >= numResults,
      });
    },
  );

  server.registerTool(
    'evite_get_event',
    {
      description:
        'Get a single Evite event detail (GET /services/event/v1/{id}): event, settings, location, and more.',
      annotations: toolAnnotations({ title: 'Get Evite event detail', openWorld: true }),
      _meta: familyMeta('lookup', { aliases: ['party details', 'event details', 'where is the party'] }),
      inputSchema: z.object({ ...eventIdArgs.shape, view: viewArg() }),
    },
    async (args) => {
      const data = await client.getEvent(args.event_id);
      return viewResponse(args.view, data);
    },
  );

  server.registerTool(
    'evite_list_templates',
    {
      description:
        'List invitation templates from a gallery category — use this to find the `template_name` ' +
        'that evite_create_event requires. `category` is a gallery path, e.g. ' +
        '"birthday/kids-teens/kids-birthday", "party", "wedding", or "baby-kids/baby/baby-shower". ' +
        'Set free_only:true to list only free templates. Returns each template’s slug (= ' +
        'template_name) and a readable display name.',
      annotations: toolAnnotations({ title: 'List Evite invitation templates', openWorld: true }),
      _meta: familyMeta('lookup', { aliases: ['invitation designs', 'invite templates'] }),
      inputSchema: z.object({ ...listTemplatesArgs.shape, view: viewArg() }),
    },
    async (args) => {
      const data = await client.listTemplates(args.category, args.free_only);
      return viewResponse(args.view, data);
    },
  );
}
