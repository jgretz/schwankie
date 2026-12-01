---
id: 8e591cc0-ea55-4cfd-a255-35616ddf5b95
subject: "www conventions: route sections, lib typing, memoized rows, render tests"
basis: ["pr#109", "pr#124", "commit:109e3a1", "commit:e7e3305", "test:apps/www/tests/lib/current-section.test.ts", "test:apps/www/tests/components/history/history-result-row.test.tsx"]
verified_at: 2026-12-01
anchors: ["apps/www/src/lib/current-section.ts", "apps/www/src/components/shell/types.ts", "apps/www/src/components/shell/app-shell.tsx", "apps/www/src/components/shell/sidebar.tsx", "apps/www/src/components/shell/nav-drawer.tsx", "apps/www/src/lib/types.ts", "apps/www/src/components/admin/feed-row.tsx", "apps/www/src/components/admin/tag-row.tsx", "apps/www/src/lib/format-feed-timestamp.ts"]
---

# www conventions: route sections, lib typing, memoized rows, render tests

## Adding a top-level route

Add a branch to `currentSectionFor` (`src/lib/current-section.ts`) and a member to
`CurrentSection` (`components/shell/types.ts`). The fallback is `'public'`, a tag section,
so an unlisted path renders the tag sidebar and fires a tags query (hit with `/about`,
then `/history`).

The tag-section set `{public, queue}` exists four times: `TAG_SECTIONS` in
`app-shell.tsx`, `sidebar.tsx` and `nav-drawer.tsx`, plus `isLinkSection`. The test over
the helper does not cover the three component copies; check all four when section
visibility is wrong.

## Layering

Pure helpers in `src/lib/` type against API response shapes in `src/lib/types.ts`
(e.g. `TagsResponse['tags'][number]`), never against a type exported from
`src/components/**`. The other direction makes the pure layer depend on UI.

## Memoization

`useMemo` on a parent's derived arrays is worthless unless the rows are `React.memo`
**and** get stable props: `useCallback` handlers that take an id, not per-row inline
closures, with per-row draft state owned by the row (`FeedRow`/`TagRow` in
`components/admin/`, used by the admin feeds and tags routes). Land both halves together.

## Render tests

www has `renderToStaticMarkup` component tests (`tests/components/**`). Button class
lists contain `disabled:` Tailwind variants, so assert the attribute with
`/\sdisabled=""/`, not `toContain('disabled')`, which always passes. Biome 1.5.3 rejects
non-null assertions in tests; destructure `match(...) ?? []` instead of `match(...)!`.

## Singletons

`reset()` (`.claude/rules/singleton-pattern.md`) is for singletons whose cached value
depends on injected config (`db.ts`, `client/config.ts`). A lazily cached pure value
with no input, like the `Intl.DateTimeFormat` in `format-feed-timestamp.ts`, needs none.
