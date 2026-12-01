// Backfill for the Short-Term Letting Law Tracker: loads every matching
// planning application since the fetch-from date into Sanity as DRAFTS, for
// review before anything is counted or shown.
//
//   node --env-file=.env.local scripts/tracker/backfill.mjs --dry-run            list what would be loaded
//   node --env-file=.env.local scripts/tracker/backfill.mjs                      create the drafts (needs SANITY_WRITE_TOKEN)
//   node --env-file=.env.local scripts/tracker/backfill.mjs --from=2026-04-04    start from another date
//
// It is the weekly job run in backfill mode: auto-publish is forced off,
// so even unambiguous matches arrive as "needs review". Safe to re-run:
// records already in Sanity are only updated, never duplicated, and review
// decisions are kept.

if (!process.argv.includes("--backfill")) process.argv.push("--backfill");
await import("./weekly.mjs");
