import { join } from 'node:path';
import { defineServerBootSuite } from '@chrischall/mcp-utils/test';

// The npm bin and the .mcpb bundle (alone, with no node_modules) must both boot
// and list tools with no credentials configured — auth is deferred to call time.
defineServerBootSuite({
  root: join(import.meta.dirname, '..'),
  minTools: 20,
  mustInclude: ['evite_healthcheck', 'evite_list_events'],
  blankEnv: ['EVITE_EMAIL', 'EVITE_PASSWORD', 'EVITE_SESSION_COOKIE'],
});
