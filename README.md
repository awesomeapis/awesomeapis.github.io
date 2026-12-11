# Daily static refresh — repo files

These files implement the owner's standing rule: all site data is fetched at
build time, baked into fully pre-rendered HTML, and refreshed once a day. Pages
never fetch data at runtime.

Copy this tree over the repo root (paths are already repo-relative):

```
scripts/sync-data.mjs                  new — fetch + validate all data sources into data/
scripts/build-site-root.mjs            new — build from data/data.json, publish at repo root
scripts/generate-static-page.mjs       patched — SITE_DATA_FILE env override (default unchanged)
scripts/verify-build.mjs               patched — SITE_OUT_DIR / SITE_DATA_FILE env overrides
.github/workflows/daily-update.yml     new — daily cron 03:17 UTC + workflow_dispatch
NOTES.md                               existing file + new section 6 documenting the pipeline
```

Do **not** copy `dist/` or change anything else. Local builds keep working
exactly as before:

```
node scripts/generate-static-page.mjs   # reads reference/data.json, writes dist/
node scripts/verify-build.mjs           # verifies dist/
```

## What changed in the two existing scripts

Only path resolution, with the old defaults preserved:

- `generate-static-page.mjs`
  ```js
  const dataPath = process.env.SITE_DATA_FILE
    ? path.resolve(projectRoot, process.env.SITE_DATA_FILE)
    : path.join(projectRoot, "reference", "data.json");
  ```
- `verify-build.mjs`
  ```js
  const distDirectory = path.resolve(projectRoot, process.env.SITE_OUT_DIR || "dist");
  // and the dataset read uses SITE_DATA_FILE, defaulting to reference/data.json
  ```
  When `SITE_OUT_DIR` is the repo root, the file walk is restricted to the
  published artefacts (`index.html`, `vendor/`, assets, sitemap, robots,
  `.nojekyll`), so `data/`, `scripts/`, `reference/` and `dist/` are not scanned
  as pages.

## Testing the sync locally

```
node scripts/sync-data.mjs --out-dir /tmp/awesomeaiapi-data
```

It prints a per-file status (`new` / `updated` / `unchanged`), record count and
size. It exits non-zero and writes nothing if any source returns an HTTP error,
invalid JSON, or an unexpected shape (for example a `data.json` without a
`sites` array).
