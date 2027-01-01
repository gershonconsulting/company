# company (company.gershoncrm.com) STATUS
Updated 2026-12-29. Version in main after PR #7: 1.0.55 (deploy workflow then auto-bumps patch, so live shows 1.0.56+).

## Done
- ✅ 2027-01-01 (Olivier: Campaign's dashboard display is the norm for "All our platforms"): raised tiles, numbers that count up, dials next to percentages. Shared file ga-dash.js, copied unchanged from gershonconsulting/campaign docs/dashboard-standard. Display only, no figure changes.
- ✅ 2026-12-29 Monday reports (GC Pipeline weekly + GC Sales Weekly, to sales@ unless changed in /settings) moved from GitHub's timer (failed every run, no key) to Cloudflare Worker gershon-company-cron (cron-worker/, deploy-cron.yml), Mondays 7:05 AM New York. Random COMPANY_CRON_KEY made by the workflow on the Worker + both Pages projects, never seen. The X-Report-Key route still works.
- ✅ 2026-12-24 (security, PR waiting): Next 15.5.15 -> 15.5.31; package-lock.json was out of sync (`npm ci` failed), regenerated; deploy.yml now uses `npm ci`. An `overrides` entry lets @cloudflare/next-on-pages (caps Next at 15.5.2) accept it. First tests: `npm test` = session tokens (forged/expired/revoked refused), login lock, sign-in gate, momentum and lifetime numbers. They run before the version bump and as `prebuild`, so a failing test stops the deploy.
- ✅ 2026-11-30: /reports upgrade — month picker (defaults to last complete month, MTD warning + pace projection), 3-mo baseline, Closing/New %, 'Focus for the coming weeks' box, funnel snapshot, freshness bar, stalest-leads list, Streak links on leads, Copy summary / CSV / Print-PDF (sidebar hidden on print)
- 2026-11-17: public /version.txt (app/version.txt/route.ts, edge, reads lib/version APP_VERSION); login footer already shows vX.Y.Z
- v1.0.55: indigo leftovers replaced by brand red #FE1B04 / neutral slate (PR #7)

## Open
- ❌ 2026-12-01 nightly: #11 (389ea32) bumped to 1.0.62 (52d6358) but live stayed 1.0.61 on both Pages projects. next build + next-on-pages pass locally on Node 20 and 22 (worker ~0.8 MB gz), so no repo cause found; this line is a redeploy trigger.
- ❌ tsc --noEmit: 20 errors (app/settings, two chart components), pre-existing, so typecheck is not in the deploy gate; next build passes
- Old unified-design PR #2 and HANDOFF-only PR #4 closed as obsolete

## Deploy route
Merge to main -> .github/workflows/deploy.yml: bumps patch version, next-on-pages build, wrangler pages deploy to gershon-company and gershoncrm-company.
