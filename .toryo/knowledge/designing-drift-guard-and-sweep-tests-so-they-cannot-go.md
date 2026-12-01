---
id: 7e19a47a-26e5-4228-9991-17e9d2915b31
subject: "Designing drift-guard and sweep tests so they cannot go green vacuously"
basis: ["pr#111", "pr#115", "test:tests/test-fan-out.test.ts", "test:tests/script-flag-parsing.test.ts", "test:tests/format-gate.test.ts", "commit:b415d71", "commit:5995196"]
verified_at: 2026-12-01
anchors: ["tests/test-fan-out.test.ts", "tests/test-preload.test.ts", "tests/script-flag-parsing.test.ts", "tests/format-gate.test.ts", "scripts/check-bun-version.ts"]
---

# Designing drift-guard and sweep tests so they cannot go green vacuously

The repo leans on drift guards (fan-out list, preload wiring, flag parsing, format gate,
bun version). Each failure mode below has shipped once.

- **Tokenize, never substring.** Compare script or job lists with
  `split(/\s+/)` and set membership. `.includes()` reads `test:task` as covered by
  `bun:test:tasks` and misses the exact drift the guard exists for.
- **Match the workspace glob's depth.** Root `workspaces` is `apps/**`, `packages/**`;
  a guard walking `apps/*` silently exempts nested packages.
- **"Nothing to check" is a failure.** An empty glob result or a missing pin exits 1
  with a named reason (`scripts/check-bun-version.ts`). Otherwise the guard can sit
  green forever with nothing compared.
- **Allowlists need their own test.** Assert each allowlisted file still trips the
  pattern it is exempted from (`script-flag-parsing.test.ts` does this for
  `scripts/lib/flags.ts`), or a rename leaves a stale exemption.
- **Scope grep heuristics to the identifier.** Match `args[i + 1]`/`argv[...]`, not a bare
  `[i + 1]`, which also hits byte decoding in `scripts/extract-zen-tabs.ts` and would
  force a whole-file suppression that blinds the sweep to that file.
- **Ask the tool, don't copy its config.** `format-gate.test.ts` resolves ignored paths
  with `prettier --file-info` instead of hardcoding them, asserts each ignored path
  exists, and parses `checks.yml` structurally (several jobs share identical steps, so
  substring checks prove nothing).
- **Prove it with a mutation.** Disarm the thing guarded (delete the CI job, flip a
  flag, widen an ignore to `**`) and confirm the guard fails before trusting it.

To prove a mass `prettier --write` commit is formatting-only: run each changed file's
base version through Prettier and byte-compare with the committed version. Every match
means no logic changed.
