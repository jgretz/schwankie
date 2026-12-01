---
id: 6b39920d-df20-45c3-b311-a8dbe407d4a9
subject: "Domain test harness: mock-db blind spots, toSQL rendering, mutation checks"
basis: ["pr#128", "pr#124", "pr#105", "commit:35d3ad4", "commit:128cd43", "test:packages/domain/tests/lib/history-candidates.test.ts"]
verified_at: 2026-12-01
anchors: ["packages/domain/tests/helpers/mock-db.ts", "packages/domain/tests/lib/history-candidates.test.ts", "packages/domain/src/lib/history-candidates.ts"]
---

# Domain test harness: mock-db blind spots, toSQL rendering, mutation checks

`packages/domain/tests/helpers/mock-db.ts` is a hand-written in-memory mock, not pglite.

## Where mock-db matches every row

`evaluateCondition` returns `true` for anything it cannot interpret: an unknown operator
(`default: return true`), a condition with no column, and a raw sql`` `... IN (subquery)`
whose tag ids `extractTagIdsFromSubquery` cannot extract. A test of such a filter passes
whether or not the filter exists.

- `inArray(col, <drizzle select builder>)` is evaluated for real: drizzle binds the
  builder as a Param value, and mock-db resolves it synchronously
  (`matchesSelectSubquery`). Prefer that form for subquery filters.
- FTS (`@@`) and other raw SQL: do not route through mock-db. Render the builder with
  `.toSQL()` against `createDatabase('postgres://nobody@127.0.0.1:1/none')` and assert
  the SQL text and params array. postgres-js connects lazily, so nothing reaches the
  network or Neon. See `history-candidates.test.ts`.

## Adding a column

A new column on a domain table needs three edits in mock-db: the row type (e.g.
`EmailItemRow`), the table's snake_case-to-camelCase column map, and the table's
`case '<table>':` branch in the default-row builder. Miss one and every test on that
table silently reads `undefined`.

## drizzle-orm 0.30 parameter duplication

Each interpolated JS value becomes a fresh `$n` at every occurrence, so an expression
repeated in SELECT and ORDER BY is textually different and Postgres computes it twice.
Order by the select alias (sql`` `"rank" desc` ``) and inline numeric constants with
`sql.raw` (`history-candidates.ts`).

## Making guard tests fail when they should

- A "no row returns null" test for a key-scoped lookup must seed a row for a different
  key. With an empty table, deleting the key filter still returns null.
- To mutation-test a domain command without dirtying the worktree: `git archive HEAD`
  into a temp dir, symlink root `node_modules` (plus `packages/domain` and
  `packages/database` ones if present), mutate the copy, and run `bun test` from the
  copy's `packages/domain` so its `bunfig.toml` preload applies. Delete the filter each
  guard claims to cover and confirm the guard goes red. The same copy can render real
  SQL via `.toSQL()` to show what mock-db cannot, such as whether a subquery is inlined
  or bound.
