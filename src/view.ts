import { createViewKit } from '@chrischall/mcp-utils';

/**
 * The rungs this server honours (`@chrischall/mcp-utils`' `view` vocabulary;
 * `chrischall/workflows` `docs/fleet-conventions.md`, "Response shape").
 *
 * Compact strips image and avatar URLs and nothing else: the repo holds no
 * verified record of which Evite fields matter, so a field projection here
 * would risk dropping one a caller needs. Subtractive only, until a real
 * payload is captured.
 */
export const EVITE_VIEWS = ['compact', 'full'] as const;

const NOTE =
  'compact strips image/avatar URLs from the response; "full" returns Evite\'s payload untouched. ' +
  'No field projection: this server has no verified record of which Evite fields matter, and inventing ' +
  'one would risk dropping a field a caller needs.';

/** `viewArg()` / `viewResponse(view, data)` for every read tool but the events list. */
export const { viewArg, viewResponse } = createViewKit(EVITE_VIEWS, { note: NOTE });

/**
 * `evite_list_events`, the one context-group canonical read: the same rungs
 * plus `brief`. Event titles are written by each event's host, so a brief
 * answer rides in the untrusted-data envelope saying so.
 */
export const listEventsView = createViewKit(EVITE_VIEWS, {
  note: NOTE,
  brief: { whoWrote: "Event titles are written by each event's host." },
});
