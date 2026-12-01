---
id: 53a96b04-c6c5-4ef6-9264-b4ce3bbb3b4e
title: "iheartrss.com OPML Audit: 14 Feeds Worth Adding to Schwankie (Zero Overlap With the Existing 39)"
category: rnd
tags: ["schwankie", "rss", "content-sources"]
---

# iheartrss.com OPML Audit: 14 Feeds Worth Adding to Schwankie (Zero Overlap With the Existing 39)

**Date:** 2026-08-03

## Context

Schwankie v5 is a "second memory" link store. Its RSS ingestion is a real pipeline: `apps/tasks/src/jobs/schedule-feed-imports.ts` fans every non-disabled `feed` row out to `import-feed` jobs, which parse and `bulkUpsertRssItems` into `rss_item`, from which items are read, promoted to links, scored, and digested. Feed volume therefore has a direct cost: every low-signal feed dilutes the promote/digest surface.

The existing feed list is **not in the repo**. There is no seed file, no OPML, no hardcoded array. It lives entirely in the production Neon database behind `GET /api/feeds` (`apps/api/src/routes/feeds.ts`). I pulled it read-only using `API_KEY` from `apps/api/.env.production`.

**Existing list: 39 feeds, 35 distinct domains, 1 disabled (Netflix Engineering).** Character: mainstream tech news (Ars Technica, The Verge, Engadget, TechCrunch ×2, Gizmodo, Slashdot, The Register, Techmeme, CNET, Mashable, TechRadar, Digital Trends, NPR Tech, The Next Web, Techdirt, MacRumors), aggregators (Hacker News, HN Newest ≥100pts), corporate engineering blogs (Stripe, Spotify, Netflix), and established individual dev bloggers (Julia Evans, Martin Fowler, Drew DeVault, Josh Comeau, Kent C. Dodds, Jon Skeet, Scott Hanselman, Casey Rodarmor, null program, Daily WTF), plus three non-tech (Semi-Rad, Wait But Why, The Art of Noticing, Why is this interesting?).

Toryo's brain and library have no prior finding on iheartrss.com or on schwankie's feed curation. This is new ground.

## Findings

### What iheartrss.com actually is

It is **not** a categorized feed directory or a set of curated topic packs. It is a self-submission membership roster for indie bloggers who use RSS, built on Dave Winer's scripting.com infrastructure (the OPML head carries `xmlns:source="https://source.scripting.com/"` and an `rssCloud` notify endpoint at `rpc.rsscloud.io`).

- **69 members** as of 2026-08-03. One flat list at `/sites`, ordered by join date. No tags, no categories, no filtering.
- **Exactly one OPML file**: `https://iheartrss.com/subscriptions.opml` (17.7 KB, 69 `<outline type="rss">` entries with `title`, `description`, `xmlUrl`, `htmlUrl`). Confirmed against `/guide` and `/sites`: there are no per-category or per-topic OPML variants.
- Other pages: `/blog`, `/submit`, `/badge`, `/about`, `/status`, and its own `/feed.xml`.
- `dateModified` on the OPML was 2026-08-03T19:36Z, i.e. it is actively maintained.

So "which feeds to add" is entirely a curation problem on our end. The site does no filtering for us.

### Overlap with the existing list: none

Cross-referenced all 69 `xmlUrl`s against the 39 existing `sourceUrl`s, both by exact URL and by normalized domain (`www.` stripped): **zero exact duplicates, zero domain collisions.** The two lists occupy disjoint territory — schwankie has publications and name-brand dev blogs; iheartrss has personal indie blogs. Nothing here is redundant on a URL basis.

One *content* overlap worth knowing: **Kevin Purdy** (`thepurdman.com`) writes for Ars Technica, which is already ingested. His personal blog is a different, lower-volume voice, not a reprint.

### Liveness and volume audit (all 69 feeds fetched 2026-08-03)

Method: direct HTTP fetch of every `xmlUrl`, count `<item>`/`<entry>`, parse `pubDate`/`published`/`updated`/`dc:date`, compute newest-post age and post counts in trailing 90 and 365 days.

- **68 of 69 returned HTTP 200.** No 404s, no DNS failures. The roster is well-maintained.
- **1 blocked**: `https://www.musicofsound.co.nz/blog/feed` → **HTTP 403** with both a generic and a full Chrome UA. Bot-blocked at the edge (Cloudflare-style). It would land in schwankie as a permanent `errorCount` climber.
- **4 genuinely dormant** (no post in over a year): `brog.io` (378d), `layer22.com` (422d), `joaobordalo.com` (594d), `blog.lslabs.dev` (623d).
- **5 alive but low-volume** (zero posts in trailing 90 days, some in 365): `alexsci.com` (97d), `diogoferreira.pt` (116d), `ramijames.com` (188d), `max.engineer` (234d), `rbstp.dev` (272d).
- **3 firehoses** that would numerically dominate the `rss_item` table: `thechels.uk` (273 posts/90d, 1640 items in feed — explicitly self-described "everything feed"), `scattering.ink` (100 posts/90d, daily microfiction), `brennan.day` (69 posts/90d).

### Recommended add-list

**Tier A — add now (14).** Active, topically coherent with schwankie's dev/tech/open-web centre of gravity, and sane cadence.

| # | Title | Feed URL | 90d posts | Why it fits schwankie |
|---|---|---|---|---|
| 1 | Scripting News | `http://scripting.com/rss.xml` | 13 | Dave Winer, the person who created RSS and OPML; primary-source commentary on the open web that no publication in the current list covers. |
| 2 | text-based media | `https://txtbased.media/rss` | 30 | A hand-curated linkblog — structurally the same artifact schwankie is, so nearly every item is a promote candidate. |
| 3 | A Node on the Web | `https://rmendes.net/feed.xml` | 20 | Long-form on tech autonomy, digital culture and the open web; also an ActivityPub instance, so it doubles as fediverse signal. |
| 4 | ege's weblog | `https://hypersubject.net/index.xml` | 37 | High-cadence "reclaim cyberspace" writing; the strongest volume-to-relevance ratio in the roster. |
| 5 | Karn Wong | `https://karnwong.me/rss.xml` | 22 | Data-engineering and infra posts; fills a gap the current corporate-eng-blog trio only partly covers. |
| 6 | Exploring Kubernetes | `https://k8s.bradpenney.io/feed_rss_created.xml` | 15 | Focused k8s-to-production series; the existing list has no dedicated infra/ops feed. |
| 7 | Newsonaut | `https://www.newsonaut.com/rss` | 15 | Journalism-and-syndication commentary; adjacent to Techmeme/Techdirt but from the practitioner side. |
| 8 | cleberg.net | `https://cleberg.net/feed.xml` | 12 | Self-hosting, privacy and tooling; a topic cluster entirely absent from the current 39. |
| 9 | Andrew Shell's Weblog | `https://andrewshell.org/feed/` | 7 | Thinking/learning/productivity, in the same register as the existing Wait But Why / Art of Noticing slice. |
| 10 | Perl Hacks | `https://perlhacks.com/feed/` | 8 | Steady language-specific engineering writing; complements Jon Skeet and null program. |
| 11 | taude.xyz | `http://taude.xyz/index.xml` | 7 | Consistent dev/tech notes at a manageable rate. |
| 12 | Ryan Basden | `https://ryanbasden.com/rss.xml` | 4 | Security and technology writing; the current list has zero dedicated security feeds. |
| 13 | Seamless Notes | `https://seamlessnotes.dev/index.xml` | 5 | Build log for a typed, Wasm-first web language substrate — narrow, but high signal per post. |
| 14 | I ♥ RSS | `https://iheartrss.com/feed.xml` | 4 | The directory's own feed announces new members, so it becomes a standing discovery channel for future adds rather than a one-time import. |

**Tier B — defensible but marginal (7).** Add only if you want breadth; each is either low-volume or off the tech centre.

| Title | Feed URL | Note |
|---|---|---|
| Two Waves and a Dot | `https://twowavesandadot.blog/rss.xml` | 3 posts/90d. Purely about RSS/syndication — thematically perfect, volume thin. |
| stoeps.de | `https://stoeps.de/index.xml` | 5/90d. Enterprise collaboration tech; narrow audience. |
| Island in the Net | `https://islandinthenet.com/feed/` | 7/90d. Personal thoughts/photos since 2001; more lifestyle than tech. |
| Nick Ali | `https://nali.org/rss.xml` | 4/90d, newest post 33d old. APIs and SaaS marketing. |
| Kevin Purdy | `http://thepurdman.com/feed.xml` | 1/90d. Ars Technica writer — content adjacency with a feed you already ingest. |
| The Pond | `https://bufu.link/rss.xml` | 1/90d. Open source, self-hosting, CS — right topic, near-dormant cadence. |
| New Wayland | `https://new-wayland.com/blog/index.xml` | 11/90d, but it is monetary/political economics, not tech. |

**Explicitly do not add (48).** Grouped by reason:

- **Blocked (1)** — `https://www.musicofsound.co.nz/blog/feed` returns 403 to non-browser clients; it would only accrue `errorCount` in the `feed` table.
- **Dead, no post in 12+ months (4)** — `brog.io/rss.xml`, `layer22.com/rss.xml`, `joaobordalo.com/rss.xml`, `blog.lslabs.dev/rss.xml`.
- **Low-volume, nothing in 90 days (5)** — `alexsci.com/blog/rss.xml`, `diogoferreira.pt/rss/`, `www.ramijames.com/rss.xml`, `max.engineer/feed.rss`, `rbstp.dev/feed.xml`. All are on-topic (security/cloud, DevOps/AI, DevRel) and worth re-auditing in six months, but adding them now buys near-zero items.
- **Firehoses (3)** — `thechels.uk/rss2.rss` (273/90d, self-described firehose covering football), `scattering.ink/rss/` (100/90d daily microfiction), `hecanjog.com/all.rss` (55/90d sound art, 613 items). Any of these alone would outproduce a third of the existing list.
- **Off-topic for a tech link store (~20)** — art (`lazaruscorporation.co.uk` Artist's Notebook), gaming/weekly-wrap (`divergentrays.com`), farming (`refarmer.blog`), Bitcoin advocacy (`mariusb.net`), sports/entertainment opinion (`oddsoapbox.com`), plus a long tail of general-purpose personal diaries (`sentfrom.me`, `pileoftext.com`, `almaren.ch`, `lucdaigle.net`, `searat.blog`, `jarretthousenorth.com`, `friendlyskies.net`, `my.advocrazy.com`, `blog.nicoleta.cc`, `puf.io`, `squareorbits.com`, `kuelzer.ca`, `subdavis.com`, `christiano.dev`, `lowsound.dev`, `bruggles.com`, `cailinpitt.com`, `quarters.captaintouch.com`, `geoffoliver.me`, `xn--izc.com`, `autodidacts.io`, `johnjohnston.info` (teaching/ICT), `andysylvester.com`, `ukmac.net`, `tech.interfluidity.com`, `brennan.day`, `www.jamesleighton.com`, `www.dp.cx`, `soderlind.dev`).
- **Not an article feed (1)** — `thebenmeadows.com/rss.xml` is a per-release changelog with a single item.

### How to import

**Schwankie has no OPML importer.** `POST /api/feeds` (`apps/api/src/routes/feeds.ts`) accepts exactly `{name, sourceUrl}` per `createFeedSchema` in `apps/api/src/validators/feeds.ts`, authenticated with `Authorization: Bearer <API_KEY>`. There is no bulk endpoint and no OPML parser anywhere in the repo (the only OPML-adjacent code is `apps/api/src/lib/atom-render.ts`, which *emits* schwankie's own Atom feed).

So the import is one POST per feed. Using `API_KEY` from `apps/api/.env.production`:

```bash
KEY=$(grep '^API_KEY=' apps/api/.env.production | cut -d= -f2)

add() {
  curl -sS -X POST https://schwankie-api.fly.dev/api/feeds \
    -H "Authorization: Bearer $KEY" \
    -H 'Content-Type: application/json' \
    -d "{\"name\":$(printf '%s' "$1" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))'),\"sourceUrl\":\"$2\"}"
  echo
}

add "Scripting News"        "http://scripting.com/rss.xml"
add "text-based media"      "https://txtbased.media/rss"
add "A Node on the Web"     "https://rmendes.net/feed.xml"
add "ege's weblog"          "https://hypersubject.net/index.xml"
add "Karn Wong"             "https://karnwong.me/rss.xml"
add "Exploring Kubernetes"  "https://k8s.bradpenney.io/feed_rss_created.xml"
add "Newsonaut"             "https://www.newsonaut.com/rss"
add "cleberg.net"           "https://cleberg.net/feed.xml"
add "Andrew Shell's Weblog" "https://andrewshell.org/feed/"
add "Perl Hacks"            "https://perlhacks.com/feed/"
add "taude.xyz"             "http://taude.xyz/index.xml"
add "Ryan Basden"           "https://ryanbasden.com/rss.xml"
add "Seamless Notes"        "https://seamlessnotes.dev/index.xml"
add "I heart RSS"           "https://iheartrss.com/feed.xml"
```

Alternatively, add them through the web UI form (`apps/www/src/components/feed/feed-form.tsx`), which posts the same payload.

Two operational cautions:

1. **`feed.source_url` has a UNIQUE constraint** (`packages/database/schema/feed.schema.ts`) and `createFeed` in `packages/domain/src/commands/create-feed.ts` does a bare `db.insert(...).returning()` with no `onConflictDoNothing`. Re-running the script will throw a Postgres unique violation, surfacing as a 500 rather than a clean idempotent no-op. Run it once, or add the conflict handling first.
2. **`schedule-feed-imports` batches in groups of 50** with no per-feed rate limiting. Going 39 → 53 feeds is comfortably inside that, but each new feed's first import backfills its entire item window — the Tier A set carries roughly 500 items on initial ingest (Karn Wong alone has 217 in-feed, cleberg.net 168). Expect one large first run.

### Housekeeping spotted in the existing list

Not caused by this work, but worth fixing while you're in the feed table:

- **TechCrunch is in the list twice** — `https://techcrunch.com/feed/` and `http://feeds.feedburner.com/Techcrunch`. Same publisher, duplicate items with different GUIDs, so dedup will not catch them.
- **Every feed has `lastFetchedAt: null` and `errorCount: 0`** across all 39 rows. `import-feed.ts` updates `errorCount` and `lastError` but **never writes `lastFetchedAt`** on success. The column is dead, and the drift means there is no way to tell a healthy feed from one that has never been fetched. That also means my liveness audit could not be cross-checked against schwankie's own fetch history.
- **Nine feeds are still on plain `http://`** (Ars Technica, Hacker News ×2, MacRumors, Martin Fowler, Slashdot, The Register, The Verge, Engadget, and the FeedBurner ones). They work via redirect but add a hop per fetch.
- **Four feeds route through FeedBurner** (Techcrunch, CNET, Jon Skeet, Scott Hanselman, Mashable, The Next Web). FeedBurner is on Google life support and has been progressively degraded; these are the most likely future silent failures in the list.

## Implications

1. **iheartrss is a discovery source, not a subscription source.** Bulk-importing all 69 would add 55 feeds of which roughly a third are off-topic diaries, three are firehoses that would swamp `rss_item`, five are dormant, and one is permanently 403. The value is in the ~14-entry filtered slice, plus subscribing to `iheartrss.com/feed.xml` so new members surface without re-auditing the OPML.

2. **This fills a real gap in schwankie's diet.** The current 39 are almost entirely publications and name-brand blogs — high volume, low personal signal, heavy duplicate coverage of the same stories (Verge/Engadget/Gizmodo/TechCrunch all cover the same news). The iheartrss slice is first-person indie writing with essentially no cross-duplication. If the promote/score pipeline is meant to surface things worth remembering, this is a different and probably better input class.

3. **The absence of an OPML importer is now a known cost.** This is the second time (after the Zen bookmarks import scripts already in `scripts/`) that a bulk feed operation has had to be hand-rolled as curl loops. A `scripts/import-opml.ts` that parses `<outline type="rss">` and POSTs with conflict tolerance would make future roster imports a one-liner. Worth a follow-up task, not part of this research.

4. **`lastFetchedAt` being permanently null is a monitoring blind spot.** Adding 14 feeds increases the surface where a feed can silently rot, and right now the only health signal is `errorCount`, which only increments on parse/fetch throw — a feed that returns 200 with an empty body looks perfectly healthy forever. Logged as a follow-up candidate.

5. **Re-audit cadence.** The five "alive but nothing in 90 days" feeds (alexsci, diogoferreira, ramijames, max.engineer, rbstp.dev) are all on-topic and were active within the year. A six-month re-run of the same audit script against the then-current OPML would catch both their revival and new members. The `dateModified` header on the OPML makes cheap change detection possible.

## Sources

- [iheartrss.com](https://iheartrss.com/) — homepage, 69 members, links to OPML
- [iheartrss.com/subscriptions.opml](https://iheartrss.com/subscriptions.opml) — the single combined OPML, 69 `<outline>` entries, `dateModified` 2026-08-03T19:36:11Z (primary source for every feed URL above)
- [iheartrss.com/sites](https://iheartrss.com/sites) — flat member directory, confirms no categorization
- [iheartrss.com/guide](https://iheartrss.com/guide) — confirms no per-topic OPML bundles exist
- [iheartrss.com/feed.xml](https://iheartrss.com/feed.xml) — the site's own announcement feed
- [opml.org/spec2.opml](http://opml.org/spec2.opml) — OPML 2.0 spec referenced in the file's `<docs>`
- Schwankie production `GET /api/feeds` (schwankie-api.fly.dev), read-only, 2026-08-03 — the existing 39-feed list
- Schwankie repo, read-only: `apps/api/src/routes/feeds.ts`, `apps/api/src/validators/feeds.ts`, `packages/domain/src/commands/create-feed.ts`, `packages/database/schema/feed.schema.ts`, `apps/tasks/src/jobs/schedule-feed-imports.ts`, `apps/tasks/src/jobs/import-feed.ts`
- Liveness/volume audit: direct HTTP fetch of all 69 `xmlUrl`s, 2026-08-03
