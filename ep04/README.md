# EP04 evidence: Claude Code vs Codex on the same task

- `SCORE.md`: the Production Score /35 for both runs, with evidence for each line.
- `sdk-insert-bug-repro.mjs` + `sdk-insert-bug-repro.out.txt`: our reproduction of the `@bsky/sdk` 1.5.0 `RichText.insert()` bug, using this repo's `shortenLinks` and `toShortUrl` code at ac6fdc4. Run: `npm i @bsky/sdk@1.5.0 && node sdk-insert-bug-repro.mjs`.
- The runs themselves: branches `ep04-claude` and `ep04-codex` (test files only; no production code changed).

Video: Ship To Main, EP04 (YouTube @ShipToMain).
