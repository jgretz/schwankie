---
id: e1ab521e-c1f0-4acc-abbd-8d460c78d55f
subject: "Bun, CI and test-runner gotchas in this repo"
basis: ["pr#114", "pr#118", "commit:5096b7a", "command:gh api repos/jgretz/schwankie/branches/main/protection", "command:gh api repos/jgretz/schwankie/rulesets", "test:apps/mobile/tests/lib/format-summary-date.test.ts"]
verified_at: 2026-12-01
anchors: ["package.json", ".github/workflows/checks.yml", "apps/mobile/tests/lib/format-summary-date.test.ts", "packages/database/package.json", "packages/domain/package.json"]
---

# Bun, CI and test-runner gotchas in this repo

## CI is advisory

`main` has no branch protection and no rulesets (`.../branches/main/protection` returns
404, `.../rulesets` returns `[]`, checked 2026-12-01). The `checks.yml` jobs run on every
PR but a red run does not block merge. Adding a job does not make it gating; only the
repo owner can by setting required status checks.

## package.json

- `trustedDependencies` **replaces** bun's default trusted-postinstall list rather than
  extending it. That is why `esbuild` is listed explicitly. Removing it, or replacing
  the list to trust one native addon, disables esbuild's postinstall. For a broken
  native transitive dep (e.g. `re2`), prefer an `overrides` bump.
- Keep `overrides` keys alphabetical: bun.lock writes them sorted, so an out-of-order
  key produces a pure key-order lockfile diff on the next install.
- `drizzle-orm` is pinned exactly (`0.30.10`) in `packages/database` and
  `packages/domain`. A consumer on a different version gets type errors across the
  package boundary.

## bun:test

- There is no `expect.fail()`. Calling it throws a TypeError, which can make a
  "should throw" test pass for the wrong reason. Use
  `await expect(promise).rejects.toThrow(...)`. A test dir excluded from a tsconfig
  `include` hides this from typecheck, so check `tests/**` is included.
- Assigning `process.env.TZ = undefined` does not unset TZ in bun; the pinned zone
  leaks into every later file in the process. Capture a real fallback before pinning:
  `process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone`.

How the runner itself behaves (bunfig cwd-only, the refused bare root `bun test`,
`--isolate`) is in `.claude/rules/testing.md`.
