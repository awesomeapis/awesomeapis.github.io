# Awesome AI API — static directory

For online refreshes, add `EXPORT_DATA_API_KEY` under Settings → Secrets and variables → Actions (token only, without `Bearer `). Locally, set the same environment variable. Only the Hvoy AI directory request uses it; subscription and CodexRadar feeds remain separate. Offline builds need no key.

Edit `scripts/generate-static-page.mjs` or `scripts/assets/`, not the generated
HTML, CSS or JS at the root. Node.js 22 is used in CI. The build reads
`data/data.json` and writes only `dist/`. A fresh checkout contains no API data:
run `node scripts/sync-data.mjs` with the key first, or supply an offline copy.
Never commit `data/`, raw JSON, `search-index.js` or `dist/`. The former JSON
endpoints are not published. Only the projected public table fields are used
for the search module in `dist/`.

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

## Local publication checks

```sh
node --test scripts/*.test.mjs
node scripts/build-site-root.mjs  # clean dist/ build and verification, no root writes
```

Edit ownership verification files at the root. The build copies the Bing and
ByteDance files and any owner-issued `google<hex>.html` verification file.
New page types or assets must also be added to the verifier's allowlist.

## Daily publication

`.github/workflows/daily-update.yml` is scheduled for **09:49, 13:49, 17:49, 21:49 Beijing time**
(GitHub may queue runs). Run it manually on `main` from Actions →
Daily data refresh and Pages deployment → Run workflow if needed.

Pushes to `main` also rebuild the site. In Settings → Pages select **GitHub Actions**
and allow `main` to deploy to `github-pages`. No additional secret or personal
token is needed. Only the download step receives `EXPORT_DATA_API_KEY`.

When a previous public homepage is available the workflow rejects an older
snapshot. It warns on a non-current date and checks the live date and relay
count after deployment. The build job has `contents: read`, checks for tracked
snapshots and uploads only verified `dist/`. Only the deployment job gets
`pages: write` and `id-token: write`. Nothing is pushed back to the repository.
