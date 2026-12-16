# History

What was tried and measured, and how the current setup came to be. The docs say only how things stand.

## The default

- 2026-11-20: `scripts/overrules.ts` found `hold` in about 20 minutes' work. `hold` gained 5 to 17 points. Until `hold`, the default had never learned from the model.

## Hard

- 2026-11-20: round 9 gained 0.5 to 0.9 points over round 8. Round 10 trained on twice the games and gained 0.3 to 0.7 over round 9.
- 2026-11-21: today's model reading today's default's pick in place of `hint` won 0.2 to 1.7 points less (10,000 games). The default's pick matters little to Hard.

## The site

- A Vercel project made from the CLI had no framework preset and served 404s. We named the framework in `vercel.json`.
- CLI uploads of `dataset/` hit the free plan's limit of 5,000 files a day. We added `.vercelignore`.
- 2026-11-19, Next 16.4.6: `next dev --webpack` avoids Turbopack's stale dev server. We passed on it to keep Turbopack.
