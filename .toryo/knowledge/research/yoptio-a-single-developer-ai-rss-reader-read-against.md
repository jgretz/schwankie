---
id: 130b1eb9-69c6-45cc-b854-8ace93e8a810
title: "Yoptio: a single-developer AI RSS reader, read against schwankie's feed and digest pipeline"
category: rnd
tags: ["schwankie", "competitor", "product"]
---

# Yoptio: a single-developer AI RSS reader, read against schwankie's feed and digest pipeline

**Date:** 2026-08-03

## Context

yoptio.com is an AI-powered RSS reader. Its feature set overlaps schwankie in exactly
one place, and that place is one of schwankie's newest and least-settled surfaces: the
RSS ingest path (`apps/www/src/routes/feeds.index.tsx`, `packages/domain/src/queries/list-rss-items.ts`)
and the clustered daily digest (`.toryo/sequences/daily-summary.yaml`,
`packages/database/schema/daily-summary.schema.ts`). Yoptio has shipped two things
schwankie has not built at all: per-article AI summaries at read time, and an audio
briefing. It is worth knowing precisely how it did them and at what cost before
schwankie either copies or explicitly declines.

No prior toryo finding covers Yoptio. `brain_search` returned nothing on the name.

## Findings

### What it is

Yoptio is a hosted, multi-user, free-to-signup RSS reader by Steven Platt
(telecomsteve on HN). The landing headline is "Yoptio, the AI-powered RSS Reader",
subtitled: "Yoptio is an RSS reader that gathers the feeds you choose into one
chronological stream, summarizes articles with AI, reads them aloud, and builds you a
daily news briefing. Your feeds, your way — mute keywords, spoilers, ragebait, and ads."

Audience, in its own words: "an RSS reader for news junkies who want control over their
news feed." Positioning is explicitly anti-algorithm ("You decide what you see, not an
algorithm") and anti-doomscroll. Standard-source logos on the landing page are BBC, CNN,
TechCrunch, El Pais, NBC, The Verge: mainstream news, not developer or niche feeds.

### The complete product surface

The shipped route chunks enumerate the entire app. There are six authenticated screens
and nine backend calls, no more:

| Screen chunk | Endpoint(s) | What it does |
|---|---|---|
| `FeedPage` | `GET /api/feed` | one merged reverse-chronological stream |
| `SummaryPage` | `/brief-summary/stream`, `/fetch-article`, `POST /api/feed-click` | per-article AI summary, full-text toggle, click telemetry |
| `BriefingPage` | `/generate-briefing/stream` | the daily briefing, with a "Next briefing in ..." countdown |
| `FiltersPage` | `GET/POST/DELETE /api/filters` | user-managed keyword mute list ("What would you like to mute?") |
| `SourcesPage` | `/api/sources`, `/api/standard-sources` | custom feeds plus a toggleable curated catalog |
| `AudioControls` | `POST /synthesize` | text-to-speech over summary or briefing text |
| `LoginPage` | Firebase Auth | email/password plus Google popup |

There is no search, no saving or read-later, no tags, no folders, no cross-source
deduplication, and no per-item scoring anywhere in the bundle. It is a reader, not a
library.

### How it is built

- **Frontend:** React SPA built with Vite/rolldown (`rolldown-runtime-*.js` chunks),
  served as static assets from Cloudflare (`cloudflareinsights` beacon, `cdn-cgi/rum`).
  Landing page is entirely client-rendered from one static `index.html` carrying a single
  meta description; `/privacy` returns HTTP 404 from the origin and is rescued by the
  client router.
- **Auth:** Firebase Auth. Firebase project id is `telecomsteve`. The client attaches
  `Authorization: Bearer <firebase id token>` per request and force-signs-out on 401 or
  an opaque redirect (`assets/apiClient-*.js`).
- **API:** a separate origin, `https://app.yoptio.com`. Google Cloud, per the Firebase
  project. A secondary directory listing claims Vertex AI and Gemini power the AI
  features; that is consistent with the GCP footprint but is not primary-sourced.
- **Streaming:** both `/brief-summary/stream` and `/generate-briefing/stream` are SSE,
  parsed as `data:` deltas accumulated into a growing string. Summaries and briefings are
  generated on demand, per read, not precomputed at ingest.
- **TTS:** `POST /synthesize` takes `{text}` and returns base64 MP3 inside a JSON body.
  The client `atob`s it into a Blob and an object URL. Nothing is persisted; every play
  re-synthesizes and re-transfers the whole file.
- **Mobile:** no native app. The FAQ answer is "Use 'Add to homescreen'", backed by a
  `site.webmanifest` with `display: standalone`.

### Traction and monetization

There is no monetization. Two of the three FAQ answers, extracted verbatim from
`assets/HomeGate-*.js`, are the same string:

- "Can I import feeds from another RSS reader?" → "This feature is coming soon."
- "Is there a premium version with extended features?" → "This feature is coming soon."

The Show HN post is dated Jan 3, 2025 and has 1 point and zero comments. A "Yoptio RSS
Reader" Chrome extension is indexed by search engines but its store page now returns
"Item not available." Read the feature list as one developer's judgment about what is
cheap and pleasant to build, not as demand that has been validated by users.

### Where schwankie already does more

schwankie's digest path is materially more sophisticated than anything Yoptio ships:

- `packages/domain/src/lib/digest-filters.ts` does deterministic, unit-tested noise
  removal (puzzle posts, deal copy, deal slugs) with a measured result recorded in the
  file: roughly 230 of 1,855 items on a sample week. Yoptio's equivalent is a
  user-typed keyword list.
- `dedupeByUrl` collapses the same article arriving from two feeds, keyed on
  `normalizeUrl`. Yoptio's merged `/api/feed` shows no dedupe.
- `daily_summary` persists ranked topics as jsonb plus `itemCount` and `coveredCount`,
  where the gap between the two is deliberately kept as a quality signal on clustering.
  Yoptio regenerates its briefing on demand and stores no such telemetry.
- schwankie has embeddings (`link_embedding`, `get-related-by-vector`,
  `score-queued-by-similarity`), tags with normalization and merging, full-text
  enrichment via `r.jina.ai` in `apps/tasks/src/jobs/enrich-link.ts`, and an email
  ingest path. Yoptio has none of these.

### Where Yoptio has something schwankie does not

1. **Per-article AI summary at read time**, streamed. schwankie's `rss_item.summary` is
   whatever the feed emitted; there is no model in the RSS read path at all.
2. **Audio.** No occurrence of TTS, speech, or audio anywhere in schwankie's source.
3. **A curated starter catalog** (`/api/standard-sources`, "Toggle any of these standard
   sources to quickly pre-fill your feed with high-signal reads") as the onboarding
   answer to the cold-start problem.

## Implications

### Copy: on-demand item summarization, not batch

Yoptio's most useful structural decision is that summarization is triggered by a read,
not by ingest. Cost scales with what you actually open. schwankie's RSS volume makes this
the right shape too: roughly 1,855 items arrived in a sample week, and the Feeds tab
exists to triage them into promotions, so most are never opened. Precomputing a summary
for every `rss_item` at ingest would pay a model cost on nearly two thousand rows a week
to serve the few dozen that get read.

The concrete version for schwankie: an API route that summarizes one `rss_item` on
demand and caches the result back onto the row (a new nullable `ai_summary` column), so
the second read is free. `apps/tasks/src/lib/ollama.ts` already provides `generate()`
against a local Ollama, so the marginal token cost is zero. Note the divergence from
Yoptio worth keeping: Yoptio streams and discards, schwankie should persist, because
schwankie's read path feeds a promote decision that benefits from a stable summary.

### Copy, cheaply: audio over the digest that already exists

schwankie is much closer to a briefing than Yoptio was. `daily_summary` already holds
`notable` plus ranked topics whose `body` is, by the sequence prompt, "exactly two
sentences saying what happened and why it matters". That is a script. Yoptio has to
generate its briefing text at play time; schwankie's is already written and persisted,
keyed by a unique index on `summary_date`.

So the whole feature is a synth step and a player. Do **not** copy Yoptio's transport:
base64 MP3 inside a JSON response, unstored, re-synthesized per play, is the wrong shape
for an artifact that changes once a day. Synthesize once per `summary_date` as a
post-publish step in `.toryo/sequences/daily-summary.yaml`, store the audio, serve a URL.
This is a genuinely small addition with an obvious payoff on the Expo app, where the
digest is currently text on a phone.

### Avoid: the user-managed mute list, and the multi-user shape

Yoptio's `FiltersPage` is a settings screen for typed keyword strings. schwankie already
solved the same problem better for its own case, and the reasoning is written into
`digest-filters.ts`: filler is "a stable, checkable rule", server-side and unit-tested,
rather than something re-derived per run or maintained by hand. Adding a mute-list UI
would trade a tested deterministic rule set for user-typed strings, and schwankie's only
user is the person who can edit the rules.

The one real idea inside Yoptio's muting pitch is the *category* it names that schwankie
does not cover: spoilers. `digest-filters.ts` handles puzzles and deals. If spoilers ever
become a problem, the fix is another pattern group in that file, not a settings screen.

Likewise, do not drift toward Yoptio's multi-user model. schwankie has no `user_id` on
any table in `packages/database/schema/`, and `/auth/login` is a Google OAuth gate for
one owner. Per-user filters and per-user sources would be a schema rewrite for zero
benefit.

### Avoid: the client-rendered marketing shell

Yoptio serves one static `index.html` with a single meta description and renders
everything after that on the client; `/privacy` 404s at the origin. schwankie's www is
TanStack Start with per-route `head` meta (see `apps/www/src/routes/about.tsx` and
`daily-summary.tsx`). For a public link compendium that wants its pages indexed, the
existing setup is strictly better. No lesson to import here.

### Do not chase reader parity

Yoptio's `/fetch-article` extraction and full-text toggle look like a gap, but they are
not. schwankie already extracts full content via `r.jina.ai` in `enrich-link.ts`, on the
saved-link side, which is where reading actually happens. The Feeds tab's job is triage
to promote, not reading. Building a reader view would duplicate an existing capability on
the wrong surface.

More broadly: Yoptio is a news-consumption product and schwankie is a personal second
memory whose feeds are an *input* to a saved-link library. They are not competitors, and
most of Yoptio's surface has no bearing on schwankie. The honest yield from this research
is two features (on-demand item summaries, digest audio) and one confirmation that
schwankie's existing digest filtering is ahead of the comparable commercial product.
`docs/exploration-ideas.md` already lists higher-value work than anything Yoptio has
shipped, in particular "Promotion prioritization for RSS & email items", which scores
incoming items against the saved library. That remains the better bet.

## Sources

- [yoptio.com](https://yoptio.com/) — landing page, headline, feature copy, FAQ
- `https://yoptio.com/assets/HomeGate-Ct_s0sQ2.js` — verbatim FAQ answers ("This feature is coming soon."), landing feature data, standard-source logo list
- `https://yoptio.com/assets/apiClient-DoxJ0V5l.js` — API base `https://app.yoptio.com`, Firebase bearer-token auth, SSE and JSON helpers
- `https://yoptio.com/assets/AudioControls-DW06AenS.js` — `POST /synthesize`, base64 MP3 to Blob, SSE delta parser
- `https://yoptio.com/assets/{FeedPage,SummaryPage,BriefingPage,FiltersPage,SourcesPage,LoginPage}-*.js` — endpoint and UI-string inventory
- [`https://yoptio.com/site.webmanifest`](https://yoptio.com/site.webmanifest) — PWA standalone config
- [Show HN: Yoptio – An RSS reader with headline filtering](https://news.ycombinator.com/item?id=42589884) — Jan 3, 2025, 1 point, 0 comments, submitted by telecomsteve
- [telecomsteve.com](https://telecomsteve.com/) — author; `/portfolio.html` returns 404 as of this date
- [Creati.ai listing for Yoptio](https://creati.ai/ai-tools/yoptio/) — secondary source for the Vertex AI / Gemini claim, unverified
- [Chrome Web Store: Yoptio RSS Reader](https://chromewebstore.google.com/detail/yoptio-rss-reader/hpjeneabmiohigpiimhnmobpmoaffggn) — indexed but returns "Item not available"
- schwankie repo: `packages/domain/src/lib/digest-filters.ts`, `packages/domain/src/queries/list-digest-source-items.ts`, `packages/database/schema/daily-summary.schema.ts`, `packages/database/schema/rss-item.schema.ts`, `.toryo/sequences/daily-summary.yaml`, `apps/tasks/src/jobs/enrich-link.ts`, `apps/tasks/src/lib/ollama.ts`, `docs/exploration-ideas.md`
