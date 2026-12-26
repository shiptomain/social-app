# Production Score (/35): Claude Code vs Codex, same task

**Task:** write Jest tests for `src/lib/strings/rich-text-manip.ts` and `src/lib/strings/display-names.ts`. Aim for full branch coverage, do not change production code, and write a failing test for any bug found. Same starting commit (bluesky-social/social-app `ac6fdc4`), same prompt, word for word, and no MCP servers for either agent.

**Setup:** Claude Code 2.1.357 on Claude Pro (Opus 5.6, medium effort) vs Codex CLI 0.180.0 on ChatGPT Free (GPT-6 Luna, its default model). These are the setups we had, not a top-model-vs-top-model test. One run each, recorded 26 Dec 2026. Claude usage was measured during a 2x usage promotion.

**Results:** branches [`ep04-claude`](../../ep04-claude) (`e69c634`) and [`ep04-codex`](../../ep04-codex) (`cdad278`). Both changed test files only.

| Criterion (0-5) | Claude Code | Evidence | Codex | Evidence |
|---|---|---|---|---|
| Correctness | **5** | tests assert the intended behaviour; 3 real bugs reported, each with a failing test | **2** | 2 tests assert buggy output as correct: `combinedDisplayName` with a name of only `✅` expects `' (@alice.test)'`, and a zero-width-space-only name is kept; final report: "I found no production bug" |
| Tests | **5** | 39 new tests, 100% statements, branches, functions and lines on both files; control, bidi, non-string and multibyte cases | **4** | 20 new tests, 100% on both files; fewer edge cases; multibyte text only before a link, never inside one |
| Security | **5** | no production code changed | **5** | same |
| Observability | **4** | each bug test explains the cause; the final report covers all 3; but the 5 bug tests fail CI until the bugs are fixed (it said so and suggested `it.failing`) | **3** | clear summary, but two bugs are hidden as passing behaviour, so nothing alerts a reviewer |
| Performance | **5** | 3 min 34 s agent time | **3** | 8 min 32 s; its first test run failed on its own wrong expectation |
| Maintainability | **4** | table-driven tests, readable; 2 tests mock `clone()` (disclosed) | **4** | short and readable; 2 tests mock `clone()` too |
| Architecture fit | **5** | tests in `src/lib/strings/__tests__/`, where most nearby tests live | **4** | tests next to the source files, like one nearby file |
| **Total /35** | **33** | | **25** | |

## The 3 bugs Claude Code reported
1. `shortenLinks` + `@bsky/sdk` 1.5.0: `RichText.insert()` shifts link positions by UTF-16 length while the rest of the code uses UTF-8 bytes. A link written without `https://` that contains a non-ASCII character (e.g. `example.com/café`) corrupts the next link in the text. Reproduced independently in `sdk-insert-bug-repro.mjs`.
2. `sanitizeDisplayName`: `✔️` and `☑️` are a check mark plus an invisible U+FE0F; only the check mark is removed.
3. `combinedDisplayName`: a display name that is only a check mark returns `' (@handle)'` with a leading space, because it checks the name before cleaning it.

## Ship Tip #4
100% coverage says every line ran, not that the answers are right. Before you merge AI-written tests, read the expected values.
