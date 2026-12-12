# Awesome AI API — static directory

GitHub Pages serves the repository root. Edit `scripts/generate-static-page.mjs`
or `scripts/assets/`, not the generated HTML, CSS or JS at the root. Node.js 22
is used in CI. The default snapshot is `data/data.json` (not the older
`data.json` at the root).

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

The daily workflow runs these commands at 03:17 UTC or on manual dispatch.
It stages the root output, not `dist/`. Owner-supplied verification files are
not generated. `NOTES.md` records the earlier design and historical baselines.
