# Awesome AI API — static directory

Edit `scripts/generate-static-page.mjs` or `scripts/assets/`, not the generated
HTML, CSS or JS at the root. Node.js 22 is used in CI. The build reads
`data/data.json`; the root build mirrors it to the public `/data.json` URL.

## Local preview

```sh
node scripts/generate-static-page.mjs
node scripts/verify-build.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8000/ over HTTP so browser modules work. The generator
replaces `dist/` on every build. To use a different snapshot, set `SITE_DATA_FILE`
for both generator and verifier.

## Directory and search

- `/` is page 1. `/page/2/` onwards are pre-rendered, self-canonical pages with
  consecutive ranks, HTML links and page-specific ItemLists. The table shows
  50 entries per page. The homepage alone contains the full guide and FAQ.
- `vendor/<slug>/` contains the complete filtered list per model family.
- With JavaScript disabled the full directory is navigable via links. With JS,
  the directory pages share one cacheable `search-index.js` built from the same
  snapshot. No runtime API calls or live updates. Search, filters and sorting
  span the full snapshot, preserve original ranks, and render at most 50 matches
  at a time. Reset restores the original page. `ranking.js` renders rows at
  build time and for filtered results.

## Refresh the published files locally

```sh
# Optional: refresh all upstream snapshots before building
node scripts/sync-data.mjs
# Replace generated files at the repository root, including page/ and vendor/
node scripts/build-site-root.mjs
SITE_OUT_DIR=. SITE_DATA_FILE=data/data.json node scripts/verify-build.mjs
```

## Daily publication

`.github/workflows/daily-update.yml` is scheduled for **08:47 Beijing time**
(00:47 UTC; GitHub may queue runs). Run it manually on `main` from Actions →
Daily data refresh and Pages deployment → Run workflow if needed.

The workflow rejects a snapshot older than the last root build, and warns if
the upstream date is not today. After verification it commits changed snapshots
and generated files to `main`. It then uploads `dist/` plus the public JSON
files and verification files, and explicitly deploys via `actions/deploy-pages`.
Deployment runs even without a new commit, so a failed deployment can be retried.
The last step checks the public homepage's snapshot date and relay count.

The repository must have Pages enabled and allow deployments from `main` to
`github-pages`. The refresh job needs `contents: write`; only the deploy job
needs `pages: write` and `id-token: write`. No personal token is required.
