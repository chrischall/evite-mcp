import { defineFleetConfig } from '@chrischall/mcp-utils/test/vitest';

// tests/_setup.ts forces the session cache off, pins its path into a temp dir,
// and fails the suite if anything reached the real ~/.evite-mcp.
export default defineFleetConfig({ setupFiles: ['./tests/_setup.ts'], coverage100: true });
