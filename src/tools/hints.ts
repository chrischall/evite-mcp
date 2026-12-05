import { mintMeta } from '@chrischall/mcp-utils/mint';

/**
 * `_meta` for an Evite tool (`_meta.mint`, the mcp-host context-group hint):
 * every tool here is in the `family` domain. Evite has no listable subjects and
 * its event list takes no date range, so no tool declares `subject` or `when`.
 */
export const familyMeta = mintMeta('family');
