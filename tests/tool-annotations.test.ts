import { beforeAll, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { annotationProblems, checkManifestRoster, type ListedTool } from '@chrischall/mcp-utils/test';
import { servedTools } from './_tools.js';

/**
 * The fleet annotation rules (mcp-utils `annotationProblems`: explicit boolean
 * readOnly/openWorld hints, an explicit destructiveHint on every write, no
 * destructive or non-idempotent read), read off the served `tools/list` so a
 * new tool that forgets an annotation fails here — plus this server's own
 * decisions about which tools are closed-world and which writes are additive.
 */
let tools: ListedTool[];
beforeAll(async () => {
  tools = await servedTools();
});

const names = (pred: (a: NonNullable<ListedTool['annotations']>) => boolean) =>
  tools.filter((t) => pred(t.annotations ?? {})).map((t) => t.name).sort();

describe('every tool declares its annotations', () => {
  it('registers the full surface (guards against a registrar being dropped here)', () => {
    expect(tools).toHaveLength(21);
  });

  it('meets the fleet annotation rules', () => {
    expect(annotationProblems(tools)).toEqual([]);
  });

  it('marks only the local tools closed-world (the healthcheck, and slot minting, which signs a URL in-process)', () => {
    expect(names((a) => a.openWorldHint === false)).toEqual(['evite_healthcheck', 'evite_upload_slots']);
  });

  it('holds the additive writes to the ones with an inverse that reaches nobody', () => {
    // add_guest ⇄ remove_guest (draft guests are not emailed until evite_send);
    // create/duplicate ⇄ cancel_event (which also deletes a draft);
    // reinstate ⇄ cancel_event. Everything else reaches another person or has
    // no inverse here — upload_photo puts a photo in the album every guest
    // sees, and nothing in this tool set deletes a photo.
    expect(names((a) => a.readOnlyHint === false && a.destructiveHint === false)).toEqual([
      'evite_add_guest',
      'evite_create_event',
      'evite_duplicate_event',
      'evite_reinstate_event',
    ]);
  });

  it('lists exactly the served tools in manifest.json tools[]', () => {
    expect(checkManifestRoster({ root: join(import.meta.dirname, '..'), registered: tools })).toEqual([]);
  });
});
