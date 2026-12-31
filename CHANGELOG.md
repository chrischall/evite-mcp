# Changelog

## [1.6.3](https://github.com/chrischall/evite-mcp/compare/v1.6.2...v1.6.3) (2026-12-31)


### Bug Fixes

* **deps:** bump @chrischall/mcp-utils to 3.17.2 and fetchproxy to 3.10.1 ([#244](https://github.com/chrischall/evite-mcp/issues/244)) ([da868c0](https://github.com/chrischall/evite-mcp/commit/da868c09ce1eb30bafe1180806bd5d1083625206))
* **deps:** bump @fetchproxy/bootstrap from 3.9.0 to 3.10.0 in the production-dependencies group ([#242](https://github.com/chrischall/evite-mcp/issues/242)) ([ef98437](https://github.com/chrischall/evite-mcp/commit/ef984373f1c2df78732fcdf178d10d0afcdcb0e4))

## [1.6.2](https://github.com/chrischall/evite-mcp/compare/v1.6.1...v1.6.2) (2026-12-23)


### Bug Fixes

* **deps:** bump @chrischall/mcp-utils to 3.17.1 ([#240](https://github.com/chrischall/evite-mcp/issues/240)) ([c508fe4](https://github.com/chrischall/evite-mcp/commit/c508fe442a400df82de39de068bd41730e9c12e6))

## [1.6.1](https://github.com/chrischall/evite-mcp/compare/v1.6.0...v1.6.1) (2026-12-21)


### Bug Fixes

* **client:** pace requests and back off when the service is rate limiting ([#238](https://github.com/chrischall/evite-mcp/issues/238)) ([28fe6be](https://github.com/chrischall/evite-mcp/commit/28fe6be7165afe33e64ae21730949df4671cf366))
* **deps:** bump @modelcontextprotocol/server from 2.5.0 to 2.6.0 in the production-dependencies group ([#236](https://github.com/chrischall/evite-mcp/issues/236)) ([3ec8271](https://github.com/chrischall/evite-mcp/commit/3ec82715c1b67e03406f6dc37257ede9b562b852))

## [1.6.0](https://github.com/chrischall/evite-mcp/compare/v1.5.0...v1.6.0) (2026-12-18)


### Features

* **events:** list events for a date range ([#234](https://github.com/chrischall/evite-mcp/issues/234)) ([115467a](https://github.com/chrischall/evite-mcp/commit/115467ab2994eb1286d471b45da70530b041f55a))


### Bug Fixes

* adopt mcp-utils 3.13 shared kit (brief view, mint hints, bridge port) ([#231](https://github.com/chrischall/evite-mcp/issues/231)) ([d400f4d](https://github.com/chrischall/evite-mcp/commit/d400f4d73f39257bd5f8f9934cc25fdbd909ed3d))
* **deps:** bump cross-spawn ([#230](https://github.com/chrischall/evite-mcp/issues/230)) ([ff7724e](https://github.com/chrischall/evite-mcp/commit/ff7724e52191810ac2f49e20f3d578484a9f1396))
* **deps:** bump the production-dependencies group across 1 directory with 3 updates ([#233](https://github.com/chrischall/evite-mcp/issues/233)) ([0441b43](https://github.com/chrischall/evite-mcp/commit/0441b4355e5a655b79bdc26f2bf7ba548d428757))
* **deps:** bump the production-dependencies group with 2 updates ([#224](https://github.com/chrischall/evite-mcp/issues/224)) ([6ab3b57](https://github.com/chrischall/evite-mcp/commit/6ab3b5728743fe67e7b4b5e959c4aec7fa0a1adf))

## [1.5.0](https://github.com/chrischall/evite-mcp/compare/v1.4.0...v1.5.0) (2026-11-07)


### Features

* **photos:** upload photos from hosted sessions via upload slots or inline base64 ([#220](https://github.com/chrischall/evite-mcp/issues/220)) ([56b8946](https://github.com/chrischall/evite-mcp/commit/56b894610fd2c589a977f4571c796f4d61676b1d))


### Bug Fixes

* **deps:** upgrade @chrischall/mcp-utils to 3.7.2 so uploads carry only the file's bytes ([#222](https://github.com/chrischall/evite-mcp/issues/222)) ([668ed83](https://github.com/chrischall/evite-mcp/commit/668ed83a9f0502179651b65748a40def0c82a7e5))

## [1.4.0](https://github.com/chrischall/evite-mcp/compare/v1.3.7...v1.4.0) (2026-11-04)


### Features

* context-group hints ([#218](https://github.com/chrischall/evite-mcp/issues/218)) ([b2340de](https://github.com/chrischall/evite-mcp/commit/b2340de41a2200e4640ea5b68e3d30ac99cffe31))


### Bug Fixes

* **brief:** align the brief view with the fleet contract ([#219](https://github.com/chrischall/evite-mcp/issues/219)) ([068e2b4](https://github.com/chrischall/evite-mcp/commit/068e2b40482d642b991f90438637a69540210464))
* **deps:** bump the production-dependencies group across 1 directory with 2 updates ([#217](https://github.com/chrischall/evite-mcp/issues/217)) ([23f48e3](https://github.com/chrischall/evite-mcp/commit/23f48e3284372efc928bedcd9438517105dc7fa4))
* **deps:** bump the production-dependencies group with 2 updates ([#214](https://github.com/chrischall/evite-mcp/issues/214)) ([3da1cbc](https://github.com/chrischall/evite-mcp/commit/3da1cbcc56df70a76ff8e44b7ce008152d30bc14))

## [1.3.7](https://github.com/chrischall/evite-mcp/compare/v1.3.6...v1.3.7) (2026-10-20)


### Bug Fixes

* **http:** say which host Evite could not reach and why, not a bare "fetch failed" ([#213](https://github.com/chrischall/evite-mcp/issues/213)) ([2b226bf](https://github.com/chrischall/evite-mcp/commit/2b226bfdc5d8f00068be0dc409f6a47512f765e3))


### Documentation

* **mint:** add sample prompts for the public catalog ([#211](https://github.com/chrischall/evite-mcp/issues/211)) ([e4cae02](https://github.com/chrischall/evite-mcp/commit/e4cae027e18598b2bdf14fca804d064ac9f374bd))

## [1.3.6](https://github.com/chrischall/evite-mcp/compare/v1.3.5...v1.3.6) (2026-10-16)


### Bug Fixes

* bound every Evite request, flag unknown write outcomes, confine photo uploads ([#204](https://github.com/chrischall/evite-mcp/issues/204)) ([d5124a9](https://github.com/chrischall/evite-mcp/commit/d5124a96514a2d488d43f8bc3bba57bd78b265ea))
* **deps:** bump @modelcontextprotocol/server ([#202](https://github.com/chrischall/evite-mcp/issues/202)) ([5c26754](https://github.com/chrischall/evite-mcp/commit/5c26754199d1e3fa04a8b39eb213ad5acae5e624))


### Documentation

* **auth:** reattach the badCredentials doc comment to its function ([#206](https://github.com/chrischall/evite-mcp/issues/206)) ([008b4b2](https://github.com/chrischall/evite-mcp/commit/008b4b2e45358bd7b7cde38560c40ae6d1e9ee16))

## [1.3.5](https://github.com/chrischall/evite-mcp/compare/v1.3.4...v1.3.5) (2026-10-09)


### Bug Fixes

* annotate tools truthfully and sync manifests with the served tools ([#199](https://github.com/chrischall/evite-mcp/issues/199)) ([81a5593](https://github.com/chrischall/evite-mcp/commit/81a5593e15b14d1906ca34a65db74c0511298ed1))
* declare the plugin MCP config under the mcpServers key Claude Code reads ([#200](https://github.com/chrischall/evite-mcp/issues/200)) ([cef8658](https://github.com/chrischall/evite-mcp/commit/cef86582792d959b9a073eb1d96ee935118a42cc))
* **deps:** bump source-map-js ([#196](https://github.com/chrischall/evite-mcp/issues/196)) ([fef7258](https://github.com/chrischall/evite-mcp/commit/fef72584f3613758cc1b9b4e47fd05ac6e2f721f))
* **deps:** update @chrischall/mcp-utils to 3.0.0 ([#198](https://github.com/chrischall/evite-mcp/issues/198)) ([8bc7c69](https://github.com/chrischall/evite-mcp/commit/8bc7c6922466316293a4069053c1deeeb61aeafd))
* resolve low-severity audit findings ([#193](https://github.com/chrischall/evite-mcp/issues/193)) ([344825e](https://github.com/chrischall/evite-mcp/commit/344825e92248b48af49ed66be8493b54b790a324))


### Documentation

* note that a write preview may make a read-only lookup ([#197](https://github.com/chrischall/evite-mcp/issues/197)) ([f60d35d](https://github.com/chrischall/evite-mcp/commit/f60d35d61e69a582ca784fdd3faf188961ee311d))

## [1.3.4](https://github.com/chrischall/evite-mcp/compare/v1.3.3...v1.3.4) (2026-10-07)


### Bug Fixes

* **deps:** pick up confirmation-prompt opt-out and fetchproxy relay fixes ([#190](https://github.com/chrischall/evite-mcp/issues/190)) ([7f412e2](https://github.com/chrischall/evite-mcp/commit/7f412e2a0090e281c8c0140d26ae6723bd12d1ea))


### Documentation

* document MCP_CONFIRM_ELICITATION ([#192](https://github.com/chrischall/evite-mcp/issues/192)) ([15443ac](https://github.com/chrischall/evite-mcp/commit/15443ac0609857c43b5e00917367015204e1667d))

## [1.3.3](https://github.com/chrischall/evite-mcp/compare/v1.3.2...v1.3.3) (2026-10-05)


### Bug Fixes

* **deps:** bump the production-dependencies group with 2 updates ([#188](https://github.com/chrischall/evite-mcp/issues/188)) ([b44e846](https://github.com/chrischall/evite-mcp/commit/b44e846897d74d9f2d7942cd76827d34f417fa68))
* **deps:** require @chrischall/mcp-utils 2.14.0 and MCP SDK 2.3.0 ([#185](https://github.com/chrischall/evite-mcp/issues/185)) ([3f26625](https://github.com/chrischall/evite-mcp/commit/3f266258c9b55fba7930791ca358f372886b06da))

## [1.3.2](https://github.com/chrischall/evite-mcp/compare/v1.3.1...v1.3.2) (2026-10-03)


### Bug Fixes

* **auth:** report a CDN/WAF block as edge_blocked instead of "not authenticated" or bad credentials ([#182](https://github.com/chrischall/evite-mcp/issues/182)) ([54c8df2](https://github.com/chrischall/evite-mcp/commit/54c8df2a79aa1606f6dfb8b721b8df15811e2fc2))
* **deps:** adopt @chrischall/mcp-utils 2.12.0 confirmWrite kit ([#179](https://github.com/chrischall/evite-mcp/issues/179)) ([95390e2](https://github.com/chrischall/evite-mcp/commit/95390e2ec74a6067c73e9fc347f055bf72bfdaa9))
* **deps:** bump @chrischall/mcp-utils to 2.13.0 ([#184](https://github.com/chrischall/evite-mcp/issues/184)) ([d91bab4](https://github.com/chrischall/evite-mcp/commit/d91bab482506ebcb213b6598a90e68e738d7d795))
* keep credentials and report edge_blocked on CDN/WAF blocks (mcp-utils 2.10.0) ([#177](https://github.com/chrischall/evite-mcp/issues/177)) ([7b1ed17](https://github.com/chrischall/evite-mcp/commit/7b1ed17787e32142eacab92d6ea7b1fa45968031))
* keep write approvals valid across a hosted restart (mcp-utils 2.11.0) ([#178](https://github.com/chrischall/evite-mcp/issues/178)) ([04aa30b](https://github.com/chrischall/evite-mcp/commit/04aa30b74f8ff8905c3e5049f9544e768b76a9f1))
* report CDN/WAF blocks as edge_blocked, not a rejected credential (mcp-utils 2.9.0) ([#175](https://github.com/chrischall/evite-mcp/issues/175)) ([3d0ce9a](https://github.com/chrischall/evite-mcp/commit/3d0ce9a32aecbde9e4fc391ce1b6eeeb8115c6e9))


### Documentation

* point the write-tools safety comment at the shared confirmWrite ([#181](https://github.com/chrischall/evite-mcp/issues/181)) ([c59d1d0](https://github.com/chrischall/evite-mcp/commit/c59d1d074f0ce56abf64e7da3bdd87377ef957b1))

## [1.3.1](https://github.com/chrischall/evite-mcp/compare/v1.3.0...v1.3.1) (2026-09-28)


### Bug Fixes

* **deps:** move to [@fetchproxy](https://github.com/fetchproxy) 3.4 for ContextMint Bridge errors, capability subsets and managed pins ([#171](https://github.com/chrischall/evite-mcp/issues/171)) ([ff7010d](https://github.com/chrischall/evite-mcp/commit/ff7010d384b5cf0665b976bc2ee8ba5985d72857))
* **deps:** move to @chrischall/mcp-utils 2.8 and [@fetchproxy](https://github.com/fetchproxy) 3.4.1 for clearer browser-bridge errors ([#173](https://github.com/chrischall/evite-mcp/issues/173)) ([b866066](https://github.com/chrischall/evite-mcp/commit/b866066888c9fec37640bdbe3198b1497b015adc))

## [1.3.0](https://github.com/chrischall/evite-mcp/compare/v1.2.0...v1.3.0) (2026-09-25)


### Features

* **photos:** confine photo uploads to EVITE_UPLOAD_DIR when set ([#169](https://github.com/chrischall/evite-mcp/issues/169)) ([cb59480](https://github.com/chrischall/evite-mcp/commit/cb59480e1d082c9a86b0ed1abcbf0e73f6bdc716))

## [1.2.0](https://github.com/chrischall/evite-mcp/compare/v1.1.3...v1.2.0) (2026-09-24)


### Features

* confirm writes with a preview token instead of confirm: true ([#163](https://github.com/chrischall/evite-mcp/issues/163)) ([dc520b2](https://github.com/chrischall/evite-mcp/commit/dc520b20cd8fd3497298193ea3ea965e3dcc1383))


### Bug Fixes

* **upload:** refuse a confirm token when a same-size photo replaced the file ([#166](https://github.com/chrischall/evite-mcp/issues/166)) ([de06cd7](https://github.com/chrischall/evite-mcp/commit/de06cd7bdcc2c7e95e5bd37d7d9913f60397ab89)), closes [#164](https://github.com/chrischall/evite-mcp/issues/164)

## [1.1.3](https://github.com/chrischall/evite-mcp/compare/v1.1.2...v1.1.3) (2026-09-23)


### Bug Fixes

* stop 403s forcing password re-logins, stop duplicate drafts on create, and upload only real images ([#161](https://github.com/chrischall/evite-mcp/issues/161)) ([7bdce4d](https://github.com/chrischall/evite-mcp/commit/7bdce4d56c1dd7d1b4622b66e80ad6b7573c2e69))

## [1.1.2](https://github.com/chrischall/evite-mcp/compare/v1.1.1...v1.1.2) (2026-09-23)


### Bug Fixes

* **deps:** require zod ^4.6.5 to match @chrischall/mcp-utils 2.4.0 ([#160](https://github.com/chrischall/evite-mcp/issues/160)) ([a1c510c](https://github.com/chrischall/evite-mcp/commit/a1c510c18456e009219ca8112a1fd3a7639f4db4))
* **deps:** upgrade @chrischall/mcp-utils to 2.4.0 and @fetchproxy/* to 3.2.0 ([#158](https://github.com/chrischall/evite-mcp/issues/158)) ([96f766c](https://github.com/chrischall/evite-mcp/commit/96f766c9a533c1c54457bb919445ce52a8f9238f))

## [1.1.1](https://github.com/chrischall/evite-mcp/compare/v1.1.0...v1.1.1) (2026-09-21)


### Bug Fixes

* **deps:** bump zod in the production-dependencies group ([#155](https://github.com/chrischall/evite-mcp/issues/155)) ([cb38312](https://github.com/chrischall/evite-mcp/commit/cb38312d6da3fe25fd983f0e0cc9af88e34b52f1))
* **tools:** separate the draft edits from the things guests see ([#157](https://github.com/chrischall/evite-mcp/issues/157)) ([e25f787](https://github.com/chrischall/evite-mcp/commit/e25f787d23befb91eb505aac370d8479c184981c))

## [1.1.0](https://github.com/chrischall/evite-mcp/compare/v1.0.0...v1.1.0) (2026-09-19)


### Features

* **deps:** take mcp-utils 1.0.0, fixing server/discover ([#152](https://github.com/chrischall/evite-mcp/issues/152)) ([a5d640a](https://github.com/chrischall/evite-mcp/commit/a5d640a9fdfa55d7c0ea12ab4aa39028c3141cf8))


### Documentation

* correct two stale CLAUDE.md claims after the SDK v2 migration ([#150](https://github.com/chrischall/evite-mcp/issues/150)) ([562fc6c](https://github.com/chrischall/evite-mcp/commit/562fc6c2456508086e49ee9c0f33e1fea3d4fb2d)), closes [#147](https://github.com/chrischall/evite-mcp/issues/147)

## [1.0.0](https://github.com/chrischall/evite-mcp/compare/v0.8.3...v1.0.0) (2026-09-19)


### ⚠ BREAKING CHANGES

* **mcp:** migrate server to SDK v2 ([#146](https://github.com/chrischall/evite-mcp/issues/146))

### Features

* **mcp:** migrate server to SDK v2 ([#146](https://github.com/chrischall/evite-mcp/issues/146)) ([7e535e2](https://github.com/chrischall/evite-mcp/commit/7e535e23f7d0e7f7de61ced1d589a775465cb9e3))

## [0.8.3](https://github.com/chrischall/evite-mcp/compare/v0.8.2...v0.8.3) (2026-09-15)


### Bug Fixes

* **deps:** @fetchproxy/server 3.0.1 — capped peer frames, logged load drops, atomic identity writes ([#143](https://github.com/chrischall/evite-mcp/issues/143)) ([ca5ba1c](https://github.com/chrischall/evite-mcp/commit/ca5ba1ce867709e09876cf7e1fb344e738768207))

## [0.8.2](https://github.com/chrischall/evite-mcp/compare/v0.8.1...v0.8.2) (2026-09-14)


### Bug Fixes

* **deps:** @fetchproxy/server 2.11.3, so the hosted extension pin persists ([#138](https://github.com/chrischall/evite-mcp/issues/138)) ([5736450](https://github.com/chrischall/evite-mcp/commit/57364504afada4be491a5fe1529fc214b761e23b))
* **deps:** @fetchproxy/server 3.0.0 — protocol v4 (forward secrecy, AAD over the frame) ([#142](https://github.com/chrischall/evite-mcp/issues/142)) ([a626204](https://github.com/chrischall/evite-mcp/commit/a62620473a50de6f0fc46049e6e8799f0588e060))
* **deps:** bump the production-dependencies group with 3 updates ([#141](https://github.com/chrischall/evite-mcp/issues/141)) ([5233d14](https://github.com/chrischall/evite-mcp/commit/5233d142c072dce8b2c8296346fa6c356e9389f5))

## [0.8.1](https://github.com/chrischall/evite-mcp/compare/v0.8.0...v0.8.1) (2026-09-10)


### Bug Fixes

* **deps:** @fetchproxy/server 2.10.0 and @chrischall/mcp-utils 0.26.1 ([#135](https://github.com/chrischall/evite-mcp/issues/135)) ([1c78ecb](https://github.com/chrischall/evite-mcp/commit/1c78ecb54ec7244894132c0ec0c1271e3beeff54))
* **deps:** bump hono from 4.13.0 to 4.13.7 ([#133](https://github.com/chrischall/evite-mcp/issues/133)) ([9ef11ae](https://github.com/chrischall/evite-mcp/commit/9ef11aeef9a7b81c7a226e6abc989126f78962c6))
* **deps:** declare the peer floors mcp-utils 0.26.1 requires ([#136](https://github.com/chrischall/evite-mcp/issues/136)) ([e74efe7](https://github.com/chrischall/evite-mcp/commit/e74efe7d9f70a1e878901fd8c62863b3182d909b))

## [0.8.0](https://github.com/chrischall/evite-mcp/compare/v0.7.0...v0.8.0) (2026-09-04)


### Features

* **tools:** compact by default — strip media URLs, and minify every response ([#120](https://github.com/chrischall/evite-mcp/issues/120)) ([21200ef](https://github.com/chrischall/evite-mcp/commit/21200ef47d7c06132c964d02c8d0d4df97d38100))


### Bug Fixes

* **build:** restore the literal em dash in the package description ([#122](https://github.com/chrischall/evite-mcp/issues/122)) ([b7252bd](https://github.com/chrischall/evite-mcp/commit/b7252bd662198964faa9dc23268c3fd1f4082997))
* **deps:** pick up @chrischall/mcp-utils 0.23.2 ([#124](https://github.com/chrischall/evite-mcp/issues/124)) ([925c8ce](https://github.com/chrischall/evite-mcp/commit/925c8ce857af3701c42dc8230a70418b9569934c))


### Refactor

* **tools:** read the SDK-validated arguments instead of re-parsing them ([#125](https://github.com/chrischall/evite-mcp/issues/125)) ([11b5175](https://github.com/chrischall/evite-mcp/commit/11b51755375d506ab2e7f00c4bb43dc4c728db91))

## [0.7.0](https://github.com/chrischall/evite-mcp/compare/v0.6.1...v0.7.0) (2026-08-29)


### Features

* **deps:** take @fetchproxy/server 2.2.0 so the concentrator can bind its sandbox address ([#106](https://github.com/chrischall/evite-mcp/issues/106)) ([52bec5f](https://github.com/chrischall/evite-mcp/commit/52bec5f8a8e9b58c892e92d573d470a746ab55e7))

## [0.6.1](https://github.com/chrischall/evite-mcp/compare/v0.6.0...v0.6.1) (2026-08-28)


### Bug Fixes

* **egress:** declare only the hosts the server process dials in mint.yaml ([#104](https://github.com/chrischall/evite-mcp/issues/104)) ([1ba9a47](https://github.com/chrischall/evite-mcp/commit/1ba9a47d88722a0cc0713bc0670202a887835bb4))

## [0.6.0](https://github.com/chrischall/evite-mcp/compare/v0.5.1...v0.6.0) (2026-08-28)


### Features

* cache the resolved session so a restart skips re-resolving ([#100](https://github.com/chrischall/evite-mcp/issues/100)) ([e4dade6](https://github.com/chrischall/evite-mcp/commit/e4dade68f933767abf3120a9d283a879a1fa5ba1))


### Bug Fixes

* **cache:** stop caching the fetchproxy tier ([#103](https://github.com/chrischall/evite-mcp/issues/103)) ([5501c9f](https://github.com/chrischall/evite-mcp/commit/5501c9fc060ab74fbc4da02d6358bef5e311f03f)), closes [#101](https://github.com/chrischall/evite-mcp/issues/101)


### Documentation

* list the cache env vars in server.json and .env.example ([#102](https://github.com/chrischall/evite-mcp/issues/102)) ([281e7d6](https://github.com/chrischall/evite-mcp/commit/281e7d6224378740f0693328114868b600d24f14))
* **skill:** declare the name this skill actually publishes under ([#97](https://github.com/chrischall/evite-mcp/issues/97)) ([4bc234e](https://github.com/chrischall/evite-mcp/commit/4bc234ef69f6f6d6d01d7cffb60fa2b052b9094f))

## [0.5.1](https://github.com/chrischall/evite-mcp/compare/v0.5.0...v0.5.1) (2026-08-06)


### Bug Fixes

* **deps:** move to @fetchproxy/server 2.0.0 for the v3 handshake ([#86](https://github.com/chrischall/evite-mcp/issues/86)) ([584067b](https://github.com/chrischall/evite-mcp/commit/584067b23790176976b73764ca58d5bbaa7bd132))

## [0.5.0](https://github.com/chrischall/evite-mcp/compare/v0.4.2...v0.5.0) (2026-07-30)


### Features

* **messages:** implement per-guest messaging over Firebase RTDB REST ([#77](https://github.com/chrischall/evite-mcp/issues/77)) ([e3b3d36](https://github.com/chrischall/evite-mcp/commit/e3b3d36f8e52d3abb45ad40b7d2facdbc34f2794))

## [0.4.2](https://github.com/chrischall/evite-mcp/compare/v0.4.1...v0.4.2) (2026-07-30)


### Bug Fixes

* **deps:** bump @fetchproxy/* to 1.7.0 and @chrischall/mcp-utils to 0.14.0 ([#73](https://github.com/chrischall/evite-mcp/issues/73)) ([dda9f00](https://github.com/chrischall/evite-mcp/commit/dda9f0026561481368fe31bc9d4766f88b2617a4))
* **writes:** pin send body and reject unsupported per-guest messaging ([#76](https://github.com/chrischall/evite-mcp/issues/76)) ([4bf4bbe](https://github.com/chrischall/evite-mcp/commit/4bf4bbe0393eb79bfa8c37cf99dd9553fe4cd07c))

## [0.4.1](https://github.com/chrischall/evite-mcp/compare/v0.4.0...v0.4.1) (2026-07-19)


### Documentation

* replace duplicated fleet policy with a pointer ([#65](https://github.com/chrischall/evite-mcp/issues/65)) ([20c9f71](https://github.com/chrischall/evite-mcp/commit/20c9f71f7d3e59e8930e825506562c7919091f57))

## [0.4.0](https://github.com/chrischall/evite-mcp/compare/v0.3.5...v0.4.0) (2026-07-13)


### Features

* **skill:** add evite api access skill ([#61](https://github.com/chrischall/evite-mcp/issues/61)) ([5bc79c0](https://github.com/chrischall/evite-mcp/commit/5bc79c0c0bbf31c5507ec9c5f11df4e51be1311a))


### Documentation

* **evite-api:** add missing Content-Type header + chmod-restrict session jar ([#64](https://github.com/chrischall/evite-mcp/issues/64)) ([50c336e](https://github.com/chrischall/evite-mcp/commit/50c336e4df09abb26038ddc9faf50d394c1834c2)), closes [#62](https://github.com/chrischall/evite-mcp/issues/62)

## [0.3.5](https://github.com/chrischall/evite-mcp/compare/v0.3.4...v0.3.5) (2026-07-07)


### Bug Fixes

* bump @chrischall/mcp-utils to 0.12.0 ([#56](https://github.com/chrischall/evite-mcp/issues/56)) ([3d9833b](https://github.com/chrischall/evite-mcp/commit/3d9833b8679b131d10011e8b44089e9da2081c13))


### Refactor

* dedupe Set-Cookie parsing onto mcp-utils CookieJar ([#53](https://github.com/chrischall/evite-mcp/issues/53)) ([7638cea](https://github.com/chrischall/evite-mcp/commit/7638ceaaa6de8ba9b74c97a61693e7b7d2ba36ab))


### Documentation

* document first-party dependency-bump label exception ([#57](https://github.com/chrischall/evite-mcp/issues/57)) ([7683eec](https://github.com/chrischall/evite-mcp/commit/7683eece7ac97b98d22862291b9abd4b80788da7))

## [0.3.4](https://github.com/chrischall/evite-mcp/compare/v0.3.3...v0.3.4) (2026-06-29)


### Documentation

* document auto-review follow-up issue convention ([#44](https://github.com/chrischall/evite-mcp/issues/44)) ([35cdf4d](https://github.com/chrischall/evite-mcp/commit/35cdf4de17cd94d0140b3bcb30cfa48e4f3cb9e6))
* require Conventional Commit PR titles for release-please ([#40](https://github.com/chrischall/evite-mcp/issues/40)) ([6c0b500](https://github.com/chrischall/evite-mcp/commit/6c0b50031922661a381525f87fde698815a8a165))

## [0.3.3](https://github.com/chrischall/evite-mcp/compare/v0.3.2...v0.3.3) (2026-06-13)


### Bug Fixes

* bot PRs bypass the CI gate unconditionally ([#36](https://github.com/chrischall/evite-mcp/issues/36)) ([afddf44](https://github.com/chrischall/evite-mcp/commit/afddf44376c1b2e0f550b7f205a7c7330d9ab052))


### Documentation

* add CLAUDE.md ([#32](https://github.com/chrischall/evite-mcp/issues/32)) ([e837a53](https://github.com/chrischall/evite-mcp/commit/e837a537b0fafd2df5a2f6184914d370004fa75f))
* add MIT LICENSE file and README badges ([#34](https://github.com/chrischall/evite-mcp/issues/34)) ([5097e7c](https://github.com/chrischall/evite-mcp/commit/5097e7cc2ec9d6f3c2c8091cf8ba23a67d82ca24))

## [0.3.2](https://github.com/chrischall/evite-mcp/compare/v0.3.1...v0.3.2) (2026-06-09)


### Bug Fixes

* clear memoized session promise on rejection so resolution retries ([#28](https://github.com/chrischall/evite-mcp/issues/28)) ([af18089](https://github.com/chrischall/evite-mcp/commit/af1808952e47b259ce92e4caa3c57fec4170ecc6))
* read rotated CSRF fresh per write + re-login on session expiry ([#30](https://github.com/chrischall/evite-mcp/issues/30)) ([da697cc](https://github.com/chrischall/evite-mcp/commit/da697cc55c15b8d8b7249514573a439ffcc9af48))


### Refactor

* adopt CookieSessionManager for session lifecycle ([#31](https://github.com/chrischall/evite-mcp/issues/31)) ([17f42dd](https://github.com/chrischall/evite-mcp/commit/17f42ddbbd2bbf82db41abd8b8abfbca51cd0248))

## [0.3.1](https://github.com/chrischall/evite-mcp/compare/v0.3.0...v0.3.1) (2026-06-04)


### Bug Fixes

* adopt @fetchproxy/server 0.13.0 (bridge host failover + re-pairing) ([#22](https://github.com/chrischall/evite-mcp/issues/22)) ([b2ca0f9](https://github.com/chrischall/evite-mcp/commit/b2ca0f916bb87d48fe8e9298fa55d733b5a5ad9a))
* adopt @fetchproxy/server 1.0.0 + @chrischall/mcp-utils 0.5.0 ([#24](https://github.com/chrischall/evite-mcp/issues/24)) ([d2dc631](https://github.com/chrischall/evite-mcp/commit/d2dc6319f2eba904a8dcaedfca0fa5492029b8ef))

## [0.3.0](https://github.com/chrischall/evite-mcp/compare/v0.2.1...v0.3.0) (2026-06-02)


### Features

* evite_upload_photo — upload to an event's shared photo album ([#18](https://github.com/chrischall/evite-mcp/issues/18)) ([6f0784f](https://github.com/chrischall/evite-mcp/commit/6f0784fc9a25ca84700987fe7524cff535708856))


### Performance

* stream photo upload from disk instead of buffering the whole file ([#20](https://github.com/chrischall/evite-mcp/issues/20)) ([8304037](https://github.com/chrischall/evite-mcp/commit/8304037533e29503f96daccb88c7243f92681147))

## [0.2.1](https://github.com/chrischall/evite-mcp/compare/v0.2.0...v0.2.1) (2026-06-01)


### Bug Fixes

* tier-1 login was missing CSRF priming (cold POST 403s) ([#16](https://github.com/chrischall/evite-mcp/issues/16)) ([f534642](https://github.com/chrischall/evite-mcp/commit/f534642f30b855bf80b46452f8f5191284905389))

## [0.2.0](https://github.com/chrischall/evite-mcp/compare/v0.1.0...v0.2.0) (2026-06-01)


### Features

* add the four remaining write tools (add_guest, send, cancel, reinstate) ([76ef72c](https://github.com/chrischall/evite-mcp/commit/76ef72c8cec0e1956663b44ed0fd78386e5b3791))
* confirm-gated Evite write tools + wire into index ([209c5ae](https://github.com/chrischall/evite-mcp/commit/209c5ae04ace84ae1c0212a566880ef7093d3ccb))
* evite read tools (events, guests, rsvp summary, messages) ([88221cd](https://github.com/chrischall/evite-mcp/commit/88221cdd0d98ed8f7d72de2801d147aea2b07b22))
* evite session resolution (cookie env + fetchproxy bootstrap) ([0e7f347](https://github.com/chrischall/evite-mcp/commit/0e7f3476291678ab638cde64630b80880009d300))
* evite_duplicate_event + document settings endpoint ([ca5d60f](https://github.com/chrischall/evite-mcp/commit/ca5d60f8561a609e91855a7f1b55e9d382cb1dc5))
* evite_duplicate_event + document settings endpoint ([fbae959](https://github.com/chrischall/evite-mcp/commit/fbae9594977c90c2c5a6266978521b44245cb167))
* evite_healthcheck tool + runMcp bootstrap ([702039c](https://github.com/chrischall/evite-mcp/commit/702039c5dbcc76a3d631fa935306868de3f2a6d3))
* evite_list_templates — discover template_name slugs for create_event ([8edfeda](https://github.com/chrischall/evite-mcp/commit/8edfedad495b11232f86a8e84bd0dd9ddd5370b9))
* evite_update_guest + evite_remove_guest (draft guest edit/remove) ([290acf7](https://github.com/chrischall/evite-mcp/commit/290acf72069a346a79ac702e88b894caceb98837))
* EviteClient over the internal /services API ([590d110](https://github.com/chrischall/evite-mcp/commit/590d110fd6cf698883a45161747ab35bcb4e55e0))
* EviteClient write methods (rsvp, sendMessage, create/update event) ([abfd42a](https://github.com/chrischall/evite-mcp/commit/abfd42af989e01a59920549cb7cb623cefc299ac))
* refine CSRF header assumption to X-CSRFToken; record write-capture blocker ([888075c](https://github.com/chrischall/evite-mcp/commit/888075c5d8de0a3da17ac755ce9e6aa577376ef7))
* tier-1 email/password login via POST /ajax_login ([4a135ce](https://github.com/chrischall/evite-mcp/commit/4a135cea84f570f7694a588dba3ca1ef46af6ae2))
* verify createEvent + updateEvent (plain /services/, {event:{}} envelope) ([26d994c](https://github.com/chrischall/evite-mcp/commit/26d994ce96b6fb1b99ba87553bd59aba87883ae4))
* verify RSVP (PUT) + add reinstateEvent; nail add-guest body via live probe ([26caab5](https://github.com/chrischall/evite-mcp/commit/26caab5d86bcd400e7588bd77978479a0d6d6baa))
* verify the two broadcast writes — send-invitation + send-message (9/9) ([1a1400f](https://github.com/chrischall/evite-mcp/commit/1a1400f5a5be5ce34fd05e45742bd53dde7010f6))
* verify write convention (POST .../actions/{verb}/ → 202) + add cancelEvent ([8771e52](https://github.com/chrischall/evite-mcp/commit/8771e5259cec7e5ec39524f6d055e169038b4213))


### Bug Fixes

* bump src/auth.ts version marker in release-please extra-files ([#12](https://github.com/chrischall/evite-mcp/issues/12)) ([8c0c580](https://github.com/chrischall/evite-mcp/commit/8c0c580c88e0a98e0b7d8aee782bddfe4c018cc4))
* re-land evite_broadcast (lost in stacked merge) + address [#5](https://github.com/chrischall/evite-mcp/issues/5)/[#7](https://github.com/chrischall/evite-mcp/issues/7) review nits ([#10](https://github.com/chrischall/evite-mcp/issues/10)) ([0e79737](https://github.com/chrischall/evite-mcp/commit/0e797376279bafe5822bed8f748496902528e43e))


### Refactor

* drop stale 'UNVERIFIED' framing now that writes are verified; fix createEvent ([51ef6fe](https://github.com/chrischall/evite-mcp/commit/51ef6fe82f2f630446eb701ebf27f4b9cbd78375))


### Documentation

* capture second write API surface (/ajax/event/{id}/) from live create+send flow ([daf2012](https://github.com/chrischall/evite-mcp/commit/daf201203014fc410e51157ef5ea4c6cec505a07))
* capture tier-1 login flow (POST /ajax_login) ([7b3167f](https://github.com/chrischall/evite-mcp/commit/7b3167fa2debd79dd1d22f362358767a410c10da))
* complete Evite read-API discovery (all 5 read endpoints + shapes) ([ce1cc79](https://github.com/chrischall/evite-mcp/commit/ce1cc7938130c59cdcb55d83a31e758831415ddd))
* evite-mcp design spec ([253d7bf](https://github.com/chrischall/evite-mcp/commit/253d7bf0046de051315c098845365c5565a5ab76))
* evite-mcp Plan 1 — scaffold + discovery spike ([940ad64](https://github.com/chrischall/evite-mcp/commit/940ad6463083a62909c214718a87eefb0e2d5cf5))
* evite-mcp Plan 2 — auth (fetchproxy + cookie env) + 5 read tools ([a32dc4b](https://github.com/chrischall/evite-mcp/commit/a32dc4b165fc1e8eaccf68416cc8bdc314850665))
* list confirm-gated write tools (live payloads pending [#3](https://github.com/chrischall/evite-mcp/issues/3)) ([bf25e91](https://github.com/chrischall/evite-mcp/commit/bf25e91d9ff047a9783316af45ca546410e796fd))
* README (status, architecture, roadmap) ([5e99ae0](https://github.com/chrischall/evite-mcp/commit/5e99ae0b5dddf0357f19a93a3982fd2065c33bfa))
* real Evite API discovery from live spike (events-list + auth confirmed) ([a447398](https://github.com/chrischall/evite-mcp/commit/a4473984bc9e9c265b19ebd35f86dfea4483bed2))
* verify X-CSRFToken (+ token rotates) and reverse-engineer add-guest body shape ([77cf3a2](https://github.com/chrischall/evite-mcp/commit/77cf3a237f9966763b01eccf8215c991ff1aa51a))
