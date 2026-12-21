// Suite-wide guard: no test may touch the developer's real session cache.
//
// `createSessionCache` resolves its path from MCP_DATA_DIR/HOME, so any test
// with EVITE_EMAIL + EVITE_PASSWORD set would read and write
// ~/.evite-mcp/session.json — non-hermetic, order-dependent, and able to leave a
// real file behind. Three guards, and the third is the one that holds:
//   1. The cache is OFF by default, so the ordinary suite never constructs one.
//   2. Its path is pinned into a temp dir, so a test that turns the cache ON to
//      exercise it still cannot reach $HOME.
//   3. A tripwire that FAILS the suite if the real ~/.evite-mcp was created or
//      written — asserting the outcome, because a client handed an injected env
//      bypasses (1) and (2) and falls back to os.homedir().
import { installHomeLeakGuard, isolateStateDir } from '@chrischall/mcp-utils/test';

const { realHome } = isolateStateDir({
  prefix: 'evite-test-cache-',
  env: { EVITE_SESSION_CACHE: 'false', EVITE_SESSION_FILE: (dir) => `${dir}/session.json` },
});
installHomeLeakGuard({ home: realHome, stateDirs: ['.evite-mcp'], removeCreated: true });

// Requests are scripted in every suite, so the 250 ms spacing between them is
// switched off here; tests/http.test.ts turns it back on to pin it.
import { configurePacing } from '../src/http.js';

configurePacing({ minIntervalMs: 0 });
