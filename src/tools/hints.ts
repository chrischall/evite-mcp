import { mintMeta } from '@chrischall/mcp-utils/mint';

/**
 * `_meta` for an Evite tool (`_meta.mint`, the mcp-host context-group hint):
 * every tool here is in the `family` domain. Evite has no listable subjects, so
 * no tool declares `subject`; the events list alone declares `when`, its
 * `start`/`end` date range.
 */
export const familyMeta = mintMeta('family');
