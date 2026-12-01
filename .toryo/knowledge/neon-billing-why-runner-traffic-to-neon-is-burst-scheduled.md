---
id: 68a9b1ab-1a05-484e-94db-b5cfef10fbfd
subject: "Neon billing: why runner traffic to Neon is burst-scheduled, and how to verify it"
basis: ["pr#120", "commit:faf0ee2", "doc:docs/neon-idle-cadence.md", "test:apps/tasks/tests/job-definitions.test.ts"]
verified_at: 2026-12-01
anchors: ["docs/neon-idle-cadence.md", "apps/tasks/src/lib/burst-schedule.ts", "apps/tasks/src/job-definitions.ts", "apps/tasks/tests/job-definitions.test.ts", "apps/tasks/src/index.ts", "apps/api/src/lib/runner-status.ts"]
---

# Neon billing: why runner traffic to Neon is burst-scheduled, and how to verify it

The mechanism (BURST_MINUTES `[0, 45]` UTC, BURST_CRON, burst-aligned heartbeat,
hinted `process-work-requests` poll plus `sweep-work-requests` safety net, runner-status
thresholds) is in `docs/neon-idle-cadence.md`. This page holds the evidence behind it.

## Why it matters

- The Neon org is on the paid Launch plan, billed per CU-hour. The idle-but-awake
  baseline is the bill; it does not fit inside a free allowance.
- Neon suspends only after 5 min with zero queries, and Launch cannot shorten that.
  Traffic more often than ~5 min pins the compute at 0.25 CU = 900 CU-seconds/hour,
  about 180 CU-h (~$19) per month per database.
- Measured September 2026 (Neon consumption API): the schwankie project
  (`old-truth-04371171`) sat flat at 900/hour, ~188 CU-h over Sept 1-28. When the runner
  host was down overnight Sept 24-25 the database fell to near zero, which identified
  the runner as the keep-alive source.
- Spacing crons alone does nothing while any heartbeat or poll reaches Neon more often
  than every 5 min. Every runner path that touches Neon has to share the burst clock.

## Rules that are easy to break

- A new cron uses `BURST_CRON`, or joins the `NEON_FREE_WHEN_IDLE` allowlist only if it
  provably does not reach Neon while idle. The job-definitions test enforces this.
- Keep the immediate boot heartbeat in `main()` (`apps/tasks/src/index.ts`): the mac-mini
  supervisor's post-update health gate (default `staleThresholdMs` 120000) needs a fresh
  beat from the new child.
- The heartbeat is a recursive `setTimeout` to the next burst minute, not a 45-min
  `setInterval`, which would drift off the crons.
- The work-request hint lives in API memory and assumes one API instance. The Fly
  machine count was never verified (`flyctl` returned unauthorized), and the burst sweep
  bounds a lost hint to one gap.

## Verifying in production

Not checkable from CI. Query Neon
`GET /api/v2/consumption_history/v2/projects?granularity=hourly&metrics=compute_unit_seconds`
(hourly lookback is about 7 days). 900 per hour means the compute never suspended;
idle hours should come in well below that.
