import { listRegisteredTools, type ListedTool } from '@chrischall/mcp-utils/test';
import type { EviteClient } from '../src/client.js';
import { registerHealthcheckTools } from '../src/tools/healthcheck.js';
import { registerEventTools } from '../src/tools/events.js';
import { registerGuestTools } from '../src/tools/guests.js';
import { registerMessageTools } from '../src/tools/messages.js';
import { registerWriteTools } from '../src/tools/writes.js';
import { registerUploadTools } from '../src/tools/uploads.js';

/** Every registrar `src/index.ts` hands `runMcp` — keep the two lists in step. */
export const REGISTRARS = [
  registerHealthcheckTools,
  registerEventTools,
  registerGuestTools,
  registerMessageTools,
  registerWriteTools,
  registerUploadTools,
];

/** The full `tools/list` (annotations, inputSchema, `_meta`) a host sees, registered in-process. */
export function servedTools(): Promise<ListedTool[]> {
  const client = { health: () => ({}) } as unknown as EviteClient;
  return listRegisteredTools(REGISTRARS.map((register) => (server) => register(server, client)));
}
