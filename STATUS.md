# company (company.gershoncrm.com) STATUS
Updated 2026-11-30. Version in main after PR #7: 1.0.55 (deploy workflow then auto-bumps patch, so live shows 1.0.56+).

## Done
- ✅ 2026-11-30: /reports upgrade — month picker (defaults to last complete month, MTD warning + pace projection), 3-mo baseline, Closing/New %, 'Focus for the coming weeks' box, funnel snapshot, freshness bar, stalest-leads list, Streak links on leads, Copy summary / CSV / Print-PDF (sidebar hidden on print)
- 2026-11-17: public /version.txt (app/version.txt/route.ts, edge, reads lib/version APP_VERSION); login footer already shows vX.Y.Z
- v1.0.55: indigo leftovers replaced by brand red #FE1B04 / neutral slate (PR #7)

## Open
- tsc --noEmit: 20 errors, identical on main and PR (pre-existing, not introduced); next build passes
- Old unified-design PR #2 and HANDOFF-only PR #4 closed as obsolete

## Deploy route
Merge to main -> .github/workflows/deploy.yml: bumps patch version, next-on-pages build, wrangler pages deploy to gershon-company and gershoncrm-company.
