---
id: d9ae5b8b-db1a-4165-9a55-48e28ea7a807
subject: "Mobile lists: FlatList headers, optimistic removal and scroll stability"
basis: ["pr#118", "commit:159a5a3"]
verified_at: 2026-12-01
anchors: ["apps/mobile/src/app/(tabs)/daily/index.tsx", "apps/mobile/src/app/(tabs)/(queue)/index.tsx", "apps/mobile/src/app/(tabs)/emails/index.tsx", "apps/mobile/src/app/(tabs)/feeds/index.tsx", "apps/mobile/src/services/links.ts"]
---

# Mobile lists: FlatList headers, optimistic removal and scroll stability

## Header components

Passing a function defined in the screen body to `ListHeaderComponent`
(`ListHeaderComponent={renderHeader}`) gives FlatList a new component type every
render, so it remounts the header subtree instead of re-rendering it. Pass an element
instead (`ListHeaderComponent={<DigestHeader ... />}`), as `daily/index.tsx` does. The
emails and feeds screens still pass an inline `renderHeader` function.

## Removing an item without the list jumping

- Do not `invalidateQueries` on the infinite query the user is scrolling. It replaces
  `data.pages` wholesale, which invalidates VirtualizedList's index-keyed frame-height
  cache and makes the viewport jump.
- Remove optimistically with `queryClient.setQueriesData({queryKey: ['links', status]},
  ...)`, filtering each page's `items`. That keeps page structure and cursors.
  Snapshot with `getQueriesData` first and restore it in `onError`. The key matches by
  prefix (not `exact`), so every cached variant of that list updates at once.
- Invalidate only the destination list (and `['tags']`), never the list on screen.
- Add `maintainVisibleContentPosition={{minIndexForVisible: 0}}` to the FlatList (the
  queue screen does) so removals above the fold do not shift the viewport.

See `services/links.ts` for the mutation hooks that follow this.
