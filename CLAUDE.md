# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## TL;DR

MCP server for **Evite** event management — talks to evite.com's internal `/services/` (and `/ajax/`, `/tsunami/`) API using the session cookies a signed-in browser holds (Evite has no public API). Cookie-session archetype.

**6 read tools + 13 confirmed write tools** (plus `evite_upload_slots`, read-only, and `evite_healthcheck`). Writes ask the user to confirm first — an elicitation prompt where the client supports one (and `MCP_CONFIRM_ELICITATION` isn't `off`), otherwise a preview + single-use `confirmToken` (`MCP_CONFIRM_MODE`) — and mutate only once confirmed.

Three auth tiers, in priority order:

1. `EVITE_EMAIL` + `EVITE_PASSWORD` — headless form login (POST `/ajax_login`). **Preferred / documented default.**
2. `EVITE_SESSION_COOKIE` — a raw `cookie:` header pasted from a signed-in evite.com tab (or set in CI). Used verbatim.
3. **fetchproxy bootstrap** — lifts the session out of the user's already-signed-in evite.com browser tab via a one-shot WebSocket bridge.

## Auth resolution

`src/auth.ts` — `resolveSession()`: the three-path priority resolver (Pattern A, "browser-bootstrap + Node-direct"). It produces a `ResolvedSession = { cookieHeader, csrfToken? }`:

1. **Tier-1 (preferred):** if **both** `EVITE_EMAIL` and `EVITE_PASSWORD` are set → `loginWithPassword()` (`src/auth-login.ts`). One env var alone falls through.
2. **Tier-2:** `EVITE_SESSION_COOKIE` → returned verbatim as `cookieHeader` (no CSRF token surfaced).
3. **Tier-3 (fallback):** `@fetchproxy/bootstrap` opens a bridge to the signed-in tab, reads the **declared** cookies (`x-evite-session`, `evtsession`, `x-evite-features`, `csrftoken` — the declared key list is the security boundary), builds the cookie header in declaration order, and surfaces `csrftoken` as the CSRF token. Opt out with `EVITE_DISABLE_FETCHPROXY=1`.
4. Nothing resolves → `SessionNotAuthenticatedError` with a hint naming the env-var escape hatches.

`src/auth-login.ts` — `loginWithPassword()`: tier-1 form login. Evite's `/ajax_login` is **Django CSRF-protected**, so a real login is two requests: (1) a priming `GET https://www.evite.com/` to obtain the `csrftoken` (+ anonymous) cookies, then (2) `POST /ajax_login` JSON `{ email, password }` carrying the full priming jar back, the `X-CSRFToken` header, and an `Origin`/`Referer`. The login response's `Set-Cookie` (read via `getSetCookie()`, with a joined-header fallback) yields the authenticated jar. The password is **never** echoed in errors. `fetchImpl` is injectable for tests.

**Session lifecycle** is delegated to `@chrischall/mcp-utils/session`'s **`CookieSessionManager`** (`src/client.ts`): single-flight login, clear-on-settle, and exactly-one re-login-and-replay on a genuine expiry. The resolver is the manager's `login`; `isExpired` flags a 401, and a 403 only when it is a dead session — *except* a response already CSRF-recovered locally (see Quirks). `isPermanentError` caches a rejected email/password (`InvalidCredentialsError`, a `/ajax_login` 401) so a known-bad password is never re-POSTed; a login 429/5xx is a `RateLimitError`/`UnreachableError`, not "check your credentials".

Env vars (also mirrored in `src/config.ts`): `EVITE_EMAIL`, `EVITE_PASSWORD`, `EVITE_SESSION_COOKIE`, `EVITE_DISABLE_FETCHPROXY`, plus `EVITE_UPLOAD_DIR` (the `evite_upload_photo` `path` allow-list, default `~/Downloads/evite-mcp` — never unconfined; `src/upload-path.ts` `confineUploadPath` refuses outside/hidden paths before anything is read, and the same roots are passed again as `allowedRoots` to the shared upload guard). Every request goes through `src/http.ts` `eviteFetch` (30 s deadline, MCP cancellation except for the single-flight login, `WriteOutcomeUnknownError` for a write with no answer, one process-wide 250 ms throttle). The client's reads pass `rateLimit: 'retry'` — a 429 is re-sent at most twice after its Retry-After, capped at 10 s, else `RateLimitError`; its writes (and the Firebase token exchange and GCS upload) pass `rateLimit: 'fail'` — a 429 throws `RateLimitError` at once, never re-sent (a `write: true` request is never retried either way); the login passes neither, so a password is never re-POSTed on a 429.

## Architecture

```
src/
  index.ts          Entry point. Constructs EviteClient, calls runMcp() with the
                    five registerXxxTools wirings (healthcheck, events, guests,
                    messages, writes). Session resolves lazily on first call.
  auth.ts           resolveSession() — three-path priority resolver (see above).
  auth-login.ts     loginWithPassword() — tier-1 form login w/ CSRF priming.
  config.ts         readEnvVar/parseBoolEnv wrappers for the env vars.
  client.ts         EviteClient — authenticated HTTP over /services/ (+ /ajax/,
                    /tsunami/). get()/getHtml() reads, write() mutations w/ the
                    two-tier CSRF recovery, plus uploadPhoto's 4-step GCS flow.
  image-meta.ts     mimetypeForPath() + imageDimensions() + sniffImageMime()
                    (magic-byte check: upload_photo only ships real images),
                    IMAGE_EXT_MIME (the path allowlist), MAX_UPLOAD_BYTES.
  photo-source.ts   resolvePhotoSource() — upload_photo's path | inline |
                    blob_key, through mcp-utils' resolveUploadSource.
  upload-path.ts    confineUploadPath() — the EVITE_UPLOAD_DIR check.
  tools/
    healthcheck.ts  registerHealthcheckTools — evite_healthcheck.
    events.ts       registerEventTools — list_events, get_event, list_templates.
    guests.ts       registerGuestTools — list_guests, rsvp_summary.
    messages.ts     registerMessageTools — list_messages.
    writes.ts       registerWriteTools — the 13 confirmed write tools.
    uploads.ts      registerUploadTools — evite_upload_slots (read-only).
    hints.ts        familyMeta = mintMeta('family') — the `_meta.mint` hint every
                    tool but the healthcheck carries.
```

Context groups: `evite_list_events` is the one canonical read (`whats-on`); its `view: "brief"` answers one line per event inside the untrusted-data envelope (mcp-utils' `briefLine` / `briefResult` through `src/view.ts`'s `listEventsView` kit; the date slot is the start's calendar date in the user's zone), upcoming only and 25 per page unless the caller says otherwise. It is a RANGED read (`when: {start, end}`): Evite's list has no date parameter, so `listEventsInRange` reads up to 500 events (10 pages of 50) and filters on the same day the line prints; `start`/`end` never go upstream, undated events become one note, and a call with no dates takes the old path unchanged. `tests/mint-hints.test.ts` holds the intent table every tool must match, and the ranged/standing decision of every canonical read.

Wiring: `index.ts` passes the `registerXxxTools` functions to `runMcp({ tools: [...] })`; each registers its tools against the shared `EviteClient`.

## Tool surface

Read tools (`accept: application/json`, no mutation):

| Tool | File | Endpoint |
| --- | --- | --- |
| `evite_list_events` | events.ts | `GET /services/events/v1/` |
| `evite_get_event` | events.ts | `GET /services/event/v1/{id}` |
| `evite_list_templates` | events.ts | scrapes `GET /invites/{category}/` SSR HTML |
| `evite_list_guests` | guests.ts | `GET /services/event/v1/{id}/guests/` |
| `evite_rsvp_summary` | guests.ts | `summary` slice of the guests endpoint |
| `evite_list_messages` | messages.ts | `GET /services/event/v1/{id}/posts/` |

Write tools (all in `writes.ts`, all gated on the user's confirmation — see the Confirmation bullet under Conventions):

| Tool | Endpoint |
| --- | --- |
| `evite_rsvp` | `PUT /services/event/v1/{id}/guests/{guestId}` |
| `evite_send_message` | `POST /tsunami/v1/services/event/{id}/guest/{gid}/messages` |
| `evite_broadcast` | `POST /tsunami/v1/services/event/{id}/broadcast/` |
| `evite_upload_photo` | `POST /services/photos/v1/{id}/upload/request/` → GCS → `…/shared-gallery/` |
| `evite_create_event` | `POST /services/event/v1/` (body `{event:{…}}`) |
| `evite_update_event` | `PATCH /services/event/v1/{id}` (body `{event:{…}}`) |
| `evite_add_guest` | `POST /ajax/event/{id}/guestlist/draft/` (top-level JSON array) |
| `evite_update_guest` | `GET /ajax/event/{id}/guestlist/draft/` (keeps the guest's `invite_method`/`phone`) → `PATCH /ajax/event/{id}/guestlist/draft/` |
| `evite_remove_guest` | `DELETE /ajax/event/{id}/guestlist/draft/{guestId}` |
| `evite_send` | `POST /services/event/v1/{id}/send/` |
| `evite_cancel_event` | `POST /services/event/v1/{id}/actions/cancel/` |
| `evite_reinstate_event` | `POST /services/event/v1/{id}/actions/reinstate/` |
| `evite_duplicate_event` | `GET /plus/create/{id}/copy/` → 302 to new draft editor |

`evite_upload_slots` (`uploads.ts`) mints signed PUT URLs on mcp-host's blob store; it touches neither Evite nor the network.

All endpoints are live-verified (probe 2026-06-01/02) — see `docs/EVITE-API.md`.

## Conventions

- **TDD.** Write the failing test first; tests mock the session resolver / `@fetchproxy/bootstrap` at the module boundary and never hit the network. `EviteClient` and `loginWithPassword` accept injectable deps for this.
- **Confirmation.** Every write tool takes `confirmToken` (`confirmTokenParam`) and calls mcp-utils' shared `confirmWrite(ctx, { tool, action, message, account: undefined, target, payload, willSend, preview?: { caveat }, confirmToken })` before touching the client; `if (gate) return gate;`. A client with elicitation gets a real prompt. Otherwise the first call makes **no write** — at most a read-only GET to build an exact preview (`evite_update_guest` fetches the draft guest list via `client.buildGuestUpdate` to merge the stored invite method/phone) — and returns `status: "confirmation-required"`, a preview (`willSend` + any `caveat`) and a `confirmToken`; only a repeat call with that token reaches `client.write(...)`. The token (and, on a client with elicitation, the acceptance) binds the tool, the target and a hash of `payload` — exactly what the client method receives — plus the displayed preview, so build the payload fresh on every call (upload_photo re-reads the file or blob and binds its sha256) and a change between the phases is refused as `DRAFT_CHANGED`. Tokens are single-use (`TOKEN_REUSED`) and expire (`MCP_CONFIRM_TTL_SECONDS`). `MCP_CONFIRM_MODE=refuse` turns the token fallback off. `write()` is the *only* thing that mutates Evite.
- **stderr-only stdio.** Never `console.log` to stdout — it corrupts the MCP stdio framing. `runMcp` owns the transport; tool output goes through `minifiedResult()` (see the result-shape bullet below).
- **100% coverage.** `vitest.config.ts` (`defineFleetConfig({ coverage100: true })`) enforces **100% lines/functions/branches/statements** on `src/**` (excluding `src/index.ts`). `npm run test:coverage` fails CI on any gap. Use `/* v8 ignore */` only for genuinely unreachable defensive branches.
- All tools are `evite_*`-prefixed; results go through `minifiedResult()` — read tools via `viewResponse()` (`src/view.ts`), which picks the rung and then calls it; write tools and the healthcheck call it directly. There is no `textResult()` here.
- **A handler receives arguments the SDK has already validated — do not re-parse them.** Under SDK v2 `registerTool`'s `inputSchema` wants a Zod **object schema** where v1 took a `ZodRawShape`. The raw-shape form is not gone — it survives as a `@deprecated` overload that still compiles and is auto-wrapped with `z.object()` — so this repo wraps every declaration explicitly and that overload is never selected. All 19 are Zod object schemas: the six read tools inline, `inputSchema: z.object({ ...someArgs.shape, view: viewArg() })`, and the thirteen write tools through a named `z.object` const (`rsvpArgs`, `sendMessageArgs`, `eventIdArgs`, …), which carry no `view` at all. The SDK validates against it, rejects out-of-enum values, and applies every `.default()` before the handler runs. Handlers here used to be written `async (raw) => { const args = someArgs.parse(raw); … }`, which re-did that work against a schema that did NOT contain `view` — so the key was silently stripped and the handler had to reach back for it with a cast, `(raw as { view?: string }).view`. Write `async (args) => …` and read `args.view`.
- **Which makes forwarding a deliberate act, so name the fields you send.** That redundant re-parse was accidentally load-bearing: it made a `view` leak structurally impossible, because `view` was gone from `args` before any request could be built. Without it, an `async (args)` handler that ever spreads `args` into a client call would put `view=compact` on the wire — `view` is ours and means nothing to Evite. Every read handler names its fields explicitly, and `tests/tools.test.ts` (`view never reaches Evite`) drives all six read tools on all three rungs and asserts the string never appears in a forwarded call.

## Quirks (the real ones, from `client.ts`)

- **The CSRF token ROTATES per-request.** The `csrftoken` cookie changes mid-session; a request with a stale value 403s, and Evite re-sets the fresh token on that same 403 response. The header **name** (`X-CSRFToken`) is stable; only the **value** rotates. So the token must be read **fresh** off the response (`freshCsrfFromResponse`) — **never cached**. (This is the wave-4 fix; an earlier version cached it and broke.)
- **Two-tier write recovery, capped at ONE step** (never both, never a loop). On a 401/403, `write()` spends a single recovery budget (`recovered`):
  - **(a) Rotated-CSRF (evite-local):** if the 403 carried a *new* `csrftoken`, replay with it via `withFreshCsrf()` (updating the live session in place), and **tag** the replayed response (`CSRF_RECOVERED` symbol) so the manager does **not** also re-login.
  - **(b) Genuine expiry (delegated):** a 401/403 with no fresh token is left untagged; `CookieSessionManager.isExpired` sees it, re-logs-in once, and replays exactly once.
- **A 403 is not automatically an expiry** (fleet-audit #100). Evite 403s a live session that may not touch the resource (someone else's event, a host-only action). `classify403()` treats a 403 as expired only if its body names authentication/CSRF/login, or — when the body says nothing — if a cheap probe of the same session (`GET /services/events/v1/?numResults=1`) also 401/403s. Otherwise it is a refusal: no re-login, and the caller gets a forbidden `McpToolError` ("not the host / no access"), not "go sign in". A 403 that survives a fresh re-login or a fresh-CSRF replay is a refusal too. A 403 that is a CDN/WAF refusal page (`detectEdgeBlock`) is neither: it throws `EdgeBlockedError` with no probe and no re-login, since the block page never reached Evite and re-logging-in would only clear the cached session (mcp-host#1015).
- **Multi-API-base write surface (three bases):** REST `/services/…` (most writes), legacy `/ajax/event/{id}/…` (the draft guest list), and `/tsunami/…` (messaging — `send_message`, `broadcast`). `duplicate_event` hits `/plus/create/…`.
- **`X-CSRFToken`** is the (single, centralized) header carrying the token on writes; set in `write()` only when the session resolved a token.
- **Assumed-not-captured bodies (issue #3):** `evite_send_message` and `evite_send` endpoints are verified but their exact request **bodies** are still assumed (the observer captured the URL, not the body). `broadcast`'s body, by contrast, *was* fully captured.
- **`create_event` returns 500 on success:** the draft IS created but a secondary post-create step 500s. `createEvent()` catches that 500 (`EviteApiError.status`), re-lists the host's drafts, and returns `{created: true, eventId}` for the fresh same-title draft — or `{created: 'unknown'}` with a do-not-retry note. It never throws on that 500, so nothing retries into duplicate drafts (fleet-audit #101).
- **Templates are scraped, not API:** the gallery is server-rendered; `listTemplates` regex-scrapes `/invitation/{slug}/…` links out of the category page HTML.
- **Photo uploads take one of three sources, and the client never reads the disk.** `evite_upload_photo` resolves exactly one of `path` | `inline` | `blob_key` through `resolvePhotoSource` (`src/photo-source.ts`, on mcp-utils' `resolveUploadSource`: image types only, 20 MB, bytes must match the type) and hands `EviteClient.uploadPhoto` bytes. A local `path` goes through `confineUploadPath` first, so its refusals are the repo's own. On a hosted deployment (`MCP_DATA_DIR` or `MCP_BLOB_BASE_URL` set) `resolveUploadSource` refuses the path and points at the slot flow: `evite_upload_slots` → PUT → `blob_key`. The file is resolved on the preview AND on the confirm, with its `sha256` in the payload, so a changed file or blob is `DRAFT_CHANGED`. `source.release()` (the blob delete) runs only after `uploadPhoto` resolves, and its outcome is reported as `blob` in the result. A failed upload throws and keeps the blob for a retry.
- **Draft guests only persist on a finalized event** (status `sending`); on a bare new `draft` the add-guest POST 200s but drops the guest.

## Versioning

release-please owns every version; the version-carrying files and the "don't hand-bump" rule are in [`workflows/docs/fleet-conventions.md`](https://github.com/chrischall/workflows/blob/main/docs/fleet-conventions.md#dont-hand-bump-versions-or-tags). This repo's plain-text version markers are `src/index.ts` and `src/auth.ts` (`// x-release-please-version`), checked by `tests/version-sync.test.ts` and `tests/package-hygiene.test.ts` (`checkReleaseFiles`).

<!-- pr-workflow:v3 -->
## Pull requests & release notes

Fleet policy — Conventional-Commit PR titles, labels, the auto-review /
auto-merge ladder, auto-review follow-up issues, PR timing, and release PRs —
lives in `~/.claude/CLAUDE.md`. Don't restate it here; the copies drifted.

Shared technical conventions (publishing, bundling, versioning guards,
write-verification, transport archetypes, testing traps) live in
[`chrischall/workflows`](https://github.com/chrischall/workflows):
`docs/fleet-conventions.md`, plus `README.md` for the CI pipeline contract.

## What to *not* do

- **Don't cache the CSRF token.** It rotates per-request — read it fresh off each response (see Quirks).
- **Don't add a second recovery tier or loop in `write()`.** Recovery is capped at exactly one step (CSRF-retry XOR re-login). Don't let both fire.
- **Don't bypass the confirmation.** A write must never reach `client.write(...)` before `confirmWrite(...)` has returned `undefined`. New write tools follow the `confirmWrite` pattern, with a payload that is exactly what the client call receives.
- **Don't `console.log` to stdout** — it breaks MCP stdio framing.
- **Don't paste real cookies/credentials into tests.** Mock the resolver / `@fetchproxy/bootstrap` at the module boundary.
- **Don't break the "no env vars set" startup path.** The server must list tools cleanly with no session configured; auth errors are deferred to call time.
