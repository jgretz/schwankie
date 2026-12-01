---
id: c9c5bc54-c07c-46fe-b2dd-6940a8bca600
subject: "Promote path: fitting source rows into bounded link columns, and API error classification"
basis: ["pr#103", "pr#104", "commit:fa7d21f", "commit:9f1b59c", "test:packages/domain/tests/lib/fit-link-fields.test.ts"]
verified_at: 2026-12-01
anchors: ["packages/domain/src/lib/fit-link-fields.ts", "packages/database/schema/link.schema.ts", "packages/domain/src/commands/promote-rss-item.ts", "packages/domain/src/commands/promote-email-item.ts", "apps/api/src/lib/promote-error-code.ts", "apps/api/src/middleware/error-handler.ts"]
---

# Promote path: fitting source rows into bounded link columns, and API error classification

## Bounded destination, unbounded source

`link` has `varchar` bounds (url 2048, title 500, description 800, image_url 2048);
`rss_item` and `email_item` source columns are unbounded `text`. Copying a source field
straight into `link` can raise SQLSTATE 22001 and abort the insert with no link created.

`fitLinkFields` (`packages/domain/src/lib/fit-link-fields.ts`), used by `promoteRssItem`,
`promoteEmailItem` and `createLink`, decides per field: truncate title and description
with an ellipsis, drop an over-long image_url, and reject an over-long url with
`DomainValidationError` (a truncated URL is a wrong link, not a shorter one).

The root cause was established by data, not assumed: bucketing rss_item rows by summary
length against the 800 bound showed 0 of 4,712 over-limit items had ever promoted
(`clicked`), against 161 of 53,430 within bounds. That pointed at description, not
title, url or image_url.

**varchar(n) counts characters, not UTF-16 code units.** Count and cut with
`Array.from(value)` (code points), never `.length`/`.slice()`, which can split a
surrogate pair. Reuse this anywhere user text is fitted to a bounded column.

## Classifying errors

- `promoteErrorCode` checks typed domain errors first (`DomainValidationError`,
  `NotFoundError`), then falls back to the `postgres` driver's `error.code` SQLSTATE.
  Use the same precedence for other error grouping in the API.
- The Hono `onError` handler (`middleware/error-handler.ts`) must return
  `err.getResponse()` for `HTTPException`. Without that branch, middleware that signals
  status by throwing (auth 401, body-limit 413) collapses into a generic 500.
- Never echo raw driver text (Postgres messages) to the client: map to a typed error or
  the fixed `'Internal server error'`.

The never-throw rule for the capture wrapper (`capture-promote-failure.ts`) is in
`.claude/rules/error-handling.md`.
