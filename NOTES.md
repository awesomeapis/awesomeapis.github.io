# NOTES — awesomeaiapi.github.io

English long-tail satellite site for hvoyai.com. Static GitHub Pages, no framework, no
runtime data fetch: `dist/` is fully pre-rendered from `reference/data.json`.

```
node scripts/generate-static-page.mjs   # wipes and rewrites dist/
node scripts/verify-build.mjs           # independent checks; non-zero exit on failure
```

Input snapshot: 1,082 relays, `updatedDate` 2026-12-07 → all `lastmod` and "updated"
strings come from that field. Output: 20 files, 3.65 MB.

---

## 1. Structure and design decisions

### Build shape
- One generator, `scripts/generate-static-page.mjs`, with three CONFIG blocks at the top:
  `SITE`, `HOME`, `VENDORS`. Every string that might be tuned per round (title,
  description, lede, intro paragraphs, pitfalls, tip, FAQ, GPT deep-dive sections)
  lives there and is filled from live data with `{count}`, `{date}` etc. placeholders.
  Iteration = edit config, re-run. No template surgery.
- `scripts/hvoyai-url.mjs` is the single link transform (see §2). Imported by both the
  generator and the verifier so the rule can't drift between build and check.
- `scripts/assets/` holds `favicon.svg`, `og-image.svg`, `styles.css`, `app.js`; the
  generator copies them into `dist/` on every run. `dist/` is never hand-edited.
- Placeholder comment in the generator marks where `BingSiteAuth.xml` and the Google
  verification file will go; neither is fabricated.

### Home page (`/`)
- `<title>` answers the head query directly and carries the live count:
  "AI API Relay Rankings 2026 — 1,082 Relays Compared". Meta description names what is
  compared (uptime, latency, model coverage, billing, refunds, invoices) and the update
  date. This is a deliberate correction of the reference site's weak homepage
  (24,680 impressions, 3.17% CTR): no brand slogan, query language first.
- H1 "AI API Relay Rankings 2026", subtitle with the count, lede defining the term.
- Body order: what a relay is → how relay pricing really works → how to choose (uptime,
  latency, model authenticity, itemised billing, balance risk) → the full 1,082-row
  ranking table → FAQ (7 entries).
- Leads with "AI API relay"; "relay station" and "API proxy" appear once each in the
  whole build, as synonyms. "AI gateway" appears zero times.
- Methodology wording stays high-level ("independent monitoring", "model-authenticity
  checks"); no detection internals are exposed.

### Vendor pages (`/vendor/<slug>/`)
Twelve pages, one per family actually present in the data. Each has a hand-written,
family-specific intro (not a translated template): the failure mode that matters for
that family, a pitfalls list, one actionable tip, 5 FAQ entries (6 for GPT), the
filtered relay table with live row counts, and links to the other families.

| slug | family | unique angle in the copy |
|---|---|---|
| claude-code | Anthropic Claude / Claude Code | prompt-cache loss on upstream rotation, tool_use/streaming breakage in agent runs |
| openai-gpt | OpenAI GPT | protocol depth: Responses API, structured output, snapshot drift, throttling behaviour; plus two extra editorial sections (10-minute evaluation, relay vs official comparison) |
| gemini | Google Gemini | long-context billing and quota, model-version churn |
| deepseek | DeepSeek | off-peak pricing, reasoning-model output accounting |
| zhipu-glm | Zhipu GLM | coding-plan vs token billing |
| kimi | Moonshot Kimi | long-context truncation |
| xai-grok | xAI Grok | model naming confusion, streaming |
| minimax | MiniMax | multimodal endpoints |
| alibaba-qwen | Alibaba Qwen | regional endpoints, model-family sprawl |
| bytedance-doubao | ByteDance Doubao | domestic-only availability, latency from outside CN |
| xiaomi | Xiaomi MiMo | new-family supply, thin catalogues |
| tencent-hunyuan | Tencent Hunyuan | enterprise-only auth, invoice needs |

The GPT page is intentionally the deepest (extra sections + comparison table + 6 FAQs),
because it is the reference site's weakest vendor page (position 4.3, 12.26% CTR vs
~1.0–1.2 for Claude/DeepSeek/Gemini) and the English "gpt api" query is under-served.

### SEO plumbing
- Full head per page: title, description, keywords, canonical, OG + Twitter,
  robots/googlebot/bingbot, hreflang `en` + `x-default`, theme-color.
- JSON-LD per page: `WebSite`/`CollectionPage` + `ItemList` (all table rows) + `FAQPage`.
- `sitemap.xml`: home + 12 vendor pages = 13 URLs, `lastmod` = data.json `updatedDate`.
- `robots.txt`: allow all + sitemap line. `favicon.svg`, `og-image.svg`, `.nojekyll` present.
- Internal links are relative and verified to resolve on disk.

### Mobile and progressive enhancement
- All content and all 1,082 rows exist in static HTML; `app.js` only adds sort/filter on
  the home table.
- Responsive CSS: tables collapse to stacked rows with labelled cells under 720 px, no
  horizontal-scroll-only table (Bing mobile CTR on the reference is 21.7% vs 15.38%
  desktop with a better average position, so phone reading quality is treated as core).
- `details/summary` FAQ needs no JS; the page is readable with JS disabled.

### Link policy (last correction, 2026-12-08)
Every outbound hvoyai link uses the English URL form, produced by one helper in
`scripts/hvoyai-url.mjs`:
- per-station: `https://www.hvoyai.com/sites/<slug>/` → `https://www.hvoyai.com/en/sites/<slug>/`
- brand-level: `https://www.hvoyai.com/en/`
- Already language-prefixed URLs (`/en/`, `/ru/`, `/es/`, …) are left untouched, so the
  helper is idempotent; non-hvoyai hosts pass through unchanged.

## 2. Page → keyword map

| Page | H1 | Primary keyword | Secondary / supporting |
|---|---|---|---|
| `/` | AI API Relay Rankings 2026 | AI API relay rankings | AI API relay, AI API relay list, relay pricing, AI API comparison |
| `/vendor/claude-code/` | Claude API Relay Rankings: 99 Claude Relay Options Compared | Claude API relay | Claude relay, Claude Code relay, Claude API |
| `/vendor/openai-gpt/` | GPT API Relay Rankings: 106 GPT Relay Options Compared | GPT API relay | GPT relay, OpenAI API relay, GPT API |
| `/vendor/gemini/` | Gemini API Relay Rankings: 84 Gemini Relay Options Compared | Gemini API relay | Gemini relay, Gemini API |
| `/vendor/deepseek/` | DeepSeek API Relay Rankings: 78 DeepSeek Relay Options Compared | DeepSeek API relay | DeepSeek relay, DeepSeek API |
| `/vendor/zhipu-glm/` | GLM API Relay Rankings: 65 GLM Relay Options Compared | GLM API relay | GLM relay, Zhipu GLM API |
| `/vendor/kimi/` | Kimi API Relay Rankings: 63 Kimi Relay Options Compared | Kimi API relay | Kimi relay, Moonshot API |
| `/vendor/xai-grok/` | Grok API Relay Rankings: 78 Grok Relay Options Compared | Grok API relay | Grok relay, Grok API |
| `/vendor/minimax/` | MiniMax API Relay Rankings: 35 MiniMax Relay Options Compared | MiniMax API relay | MiniMax relay |
| `/vendor/alibaba-qwen/` | Qwen API Relay Rankings: 36 Qwen Relay Options Compared | Qwen API relay | Qwen relay, Alibaba API |
| `/vendor/bytedance-doubao/` | Doubao API Relay Rankings: 14 Doubao Relay Options Compared | Doubao API relay | Doubao relay, ByteDance API |
| `/vendor/xiaomi/` | MiMo API Relay Rankings: 23 MiMo Relay Options Compared | MiMo API relay | MiMo relay, Xiaomi API |
| `/vendor/tencent-hunyuan/` | Hunyuan API Relay Rankings: 21 Hunyuan Relay Options Compared | Hunyuan API relay | Hunyuan relay, Tencent API |

Titles follow the pattern `<Model> API Relay Rankings 2026 — N <Model> relays compared`
and are shortened at 75 characters if needed. Each title, H1, first paragraph and FAQ
block covers both the `<model> api` head form and the `<model> relay` form, per the
Bing evidence that Chinese pages rank 6–9 for English "<model> api" queries and lose
the click on intent mismatch.

## 3. Self-check (verified 2026-12-08, `node scripts/verify-build.mjs`)

- 20 required files exist; 3.65 MB total (largest: home 2.18 MB, all 1,082 rows inline).
- Home table: 1,082 rows = data.json sites; 1,082 relay links.
- Vendor row counts equal data.json `models` membership exactly:
  claude-code 99, openai-gpt 106, gemini 84, deepseek 78, zhipu-glm 65, kimi 63,
  xai-grok 78, minimax 35, alibaba-qwen 36, bytedance-doubao 14, xiaomi 23,
  tencent-hunyuan 21.
- Outbound hvoyai links: 1,828 total, 1,083 unique — 1,787 `/en/sites/<slug>/` + 41 `/en/`
  brand links; **0** hvoyai links outside `/en/`, 0 bare-domain hrefs.
- Every table URL derives from a data.json URL via the shared transform; every vendor
  row belongs to a relay that lists that family.
- Titles intact on all 13 pages (sample: "AI API Relay Rankings 2026 — 1,082 Relays
  Compared", "Claude API Relay Rankings 2026 — 99 Claude relays compared").
- Sitemap: 13 URLs, lastmod 2026-12-07 on all; robots.txt allow-all + correct sitemap
  line; home canonical `https://awesomeaiapi.github.io/`; hreflang en/x-default on every page.
- "AI gateway": 0 occurrences. "API proxy": 1. "Relay station": 1.
- FAQ: home 7, vendor pages 5 (GPT 6); all `<details>` static.
- JSON-LD parses on home and all 12 vendor pages; ItemList + FAQPage present.
- No fabricated BingSiteAuth.xml or Google verification file; internal links all resolve.

## 4. Data requests (ADDENDUM4)

Four small, high-leverage additions. The generator reads optional fields defensively
(`??`, `Number.isFinite`), so new keys can land without breaking the current build.

1. **Per-station profile data behind `/sites/<slug>/`** — price multiplier vs official
   API, tested model list with versions, latency history, payment/refund/invoice flags.
   *Powers:* the station-brand page cluster and extra table columns (price, model
   freshness) on home and vendor pages. *Evidence:* station names are a large, cheap
   vein — Bing: totokens 7,218 imp (pos 5.2, CTR 9.28%), rightcode 3,485 (pos 8.8,
   CTR 0.89%), a6api 2,800, heyroute 2,334, 9527code 1,639, modelflare 1,105; Google:
   xingchiapi 2,146, totokens 1,823 (CTR 17%), linkapi 1,066, packycode 780.
2. **Per-model leaderboard data behind `/leaderboard/<slug>/`** — model id, price per 1M
   tokens, context window, measured throughput, relay availability.
   *Powers:* a "<model> API pricing/leaderboard" comparison block on each vendor page
   (and later its own page cluster). *Evidence:* `/leaderboard/` 18,326 imp / 1,169
   clicks (pos 5.57); deepseekv4pro pos 2.52 CTR 29%, opus55 202 clicks, gemini4argon
   176; "gemini api" 14,641 imp at only 1.73% CTR, "deepseek api" 2,914 imp.
3. **Official subscription plan pricing behind `/official-plans/<model>/`** — plan name,
   monthly price, quota, regional pricing.
   *Powers:* "official plan vs relay" cost section, the highest-intent comparison on the
   GPT and Claude pages. *Evidence:* chatgpt 全球价格对比 sits at pos ~1.8–1.95 with strong
   clicks; gpt价格 1,136 imp, chatgpt价格 983; `/official-plans/chatgpt/` 30,518 imp /
   3,939 clicks (pos 5.42).
4. **Free-token / API-key listings behind `/free-tokens/api-keys/`** — which relays offer
   trial credit, how much, expiry, signup requirements.
   *Powers:* a free-credit filter on the tables and a "free AI API keys" long-tail page.
   *Evidence:* 免费token 1,229 imp (CTR 13%), 免费api 727; `/free-tokens/api-keys/`
   6,790 imp / 650 clicks (pos 6.36).

Optional, low priority: **Codex radar series data** (per-day model availability/incidents)
for an English "Codex radar / GPT radar" page — Bing: codex radar 4,143 imp, codex雷达
9,530 imp / 1,089 clicks, gpt雷达 pos 2.0 with 401 clicks.

## 5. Round 1 baseline + what to measure next round

### Baseline this build is measured against
- Reference homepage: 24,680 imp, 782 clicks, **CTR 3.17%**, avg pos 8.5 — the bar to beat.
- Reference vendor pages: claude-code 31,114 imp / 10,015 clicks (CTR 32.19%, pos 2.2);
  deepseek 46,558; gemini 42,641; openai-gpt 40,762 imp (weakest CTR of the four).
- English gap queries: gemini api 14,641 imp CTR 1.73% (pos 7.9); gpt api 1,447 imp
  CTR 2.42%; deepseek api 2,914 imp / 2 clicks (pos 8.9); grokapi 1,036 imp.
- hvoyai itself: Bing 中转站 60,397 imp / 8,061 clicks (pos 4.1); Google 3 months
  1.64 M imp, 33,449 clicks; US 118,979 imp but only 4.08% CTR.
- Devices: reference desktop CTR 15.38%, mobile 21.7% at better average position.

### What to measure next round (Bing Webmaster first, GSC if available)
1. **Per page, 28-day window:** impressions, clicks, CTR, average position for all 13
   pages — the direct comparison set for the reference figures above.
2. **Homepage CTR vs 3.17%.** Target ≥ 8%. If impressions grow but CTR stays flat, the
   title/description still don't match the query mix; rewrite the first 60 characters.
3. **Vendor query coverage:** position and CTR for `<model> api` and `<model> api relay`
   per family. Any family with impressions but CTR < 5% gets a new title/H1 test; any
   family with near-zero impressions gets its keyword form moved earlier in the title.
4. **Query-to-page mismatch report:** queries with ≥100 impressions and 0 clicks —
   these name the next titles to write (this is how the reference's "gemini api" gap was
   found).
5. **Mobile vs desktop split per page.** If mobile CTR trails desktop, the first screen
   (H1 + count + table entry) needs shortening, not the CSS.
6. **Indexation:** URLs indexed vs 13 submitted, crawl errors, lastmod pickup after a
   rebuild.
7. **Change log discipline:** one copy change per page per round, recorded here with the
   date and the metric it targeted, so the next diff is attributable.

---

## 6. Daily static refresh pipeline (2026-12-08)

Standing rule from the owner: every satellite site is SEO-friendly — all data is
fetched at build time, baked into fully pre-rendered static HTML, and refreshed
**once daily**. Pages never fetch content at runtime. This section documents the
implementation added on 2026-12-08.

### Schedule and flow

`.github/workflows/daily-update.yml` runs on:

- **cron `47 0 * * *`** — 00:47 UTC daily (08:47 Beijing time). GitHub may queue runs.
- `workflow_dispatch` for manual runs on `main`.

Job steps, in order:

1. `actions/checkout` + `actions/setup-node` (Node 22).
2. `node scripts/sync-data.mjs` — fetch and validate every source into `data/`.
3. `node scripts/build-site-root.mjs` — run the generator from the synced data
   and publish its output at the **repo root** (the repo root is what GitHub
   Pages serves).
4. `node scripts/verify-build.mjs` with `SITE_OUT_DIR=.` and
   `SITE_DATA_FILE=data/data.json` — the existing independent checks run against
   the published root output.
5. Commit and push **only if the working tree changed**, with the commit message
   `Daily data refresh YYYY-MM-DD` (UTC date). The root `data.json` mirrors
   `data/data.json`. `dist/` is excluded from the commit.
6. Package `dist/` with the public snapshots and verification files, deploy
   via `actions/deploy-pages`, then check the live homepage date and relay count.
   This does not rely on a second workflow being triggered by the bot's push.

### Where each data file comes from

Everything is written under `data/` in the repo. Only the build reads these
files; the browser never does.

| File under `data/` | Source | Validated before write |
|---|---|---|
| `data.json` | `https://raw.githubusercontent.com/hvoyai/awesome-ai-api/main/data.json` (same upstream as aiapirank) | object with a non-empty `sites` array; every site has string `name` and `url` |
| `official-plans-chatgpt.json` | `https://www.hvoyai.com/__provider-price/official-ai-plans?version=2&product=chatgpt` | `ok:true`, `productKey:"chatgpt"`, non-empty `plans` with `planKey` |
| `official-plans-claude.json` | same endpoint, `product=claude` | same checks for `claude` |
| `official-plans-gemini.json` | same endpoint, `product=gemini` | same checks for `gemini` |
| `codexradar-intelligence-trends.json` | `https://codexradar.com/data/intelligence-trends.json` (the `?v=` hash is not part of the source and may change) | `schema:"intelligence-trends/1"`, non-empty `batches`, non-empty `models` map |
| `codexradar-quota-estimates.json` | `https://speed-api.codexradar.com/api/agent-speed/public/quota-estimates` | `contract:"deng-quota-estimates/1"`, non-empty `groups` array/object |

Codexradar data is licensed to this project; credit **codexradar.com** as the
data source on any page built from it (see `DATA-SOURCES.md`).

`sync-data.mjs` behaviour:

- Fetches and validates **all** sources in memory before writing anything. One
  bad source aborts the run with exit code 1 and leaves `data/` untouched.
- HTTP non-2xx, non-JSON bodies and schema surprises are fatal and name the
  source URL plus the exact problem (e.g. `data.json has no \`sites\` array`).
- Network errors, HTTP 5xx and 429 are retried up to 3 attempts with backoff;
  4xx fails immediately.
- Raw response bytes are preserved, so an unchanged upstream produces a
  byte-identical file and the daily job has nothing to commit for it.
- Writes are atomic (temp file + rename), and the log reports each file as
  `new` / `updated` / `unchanged` with record count and size.

First local run (2026-12-08, `--out-dir /tmp/...`):

| File | Size | Records |
|---|---:|---:|
| `data.json` | 876.7 KiB | 1,095 relays (`updatedDate` 2026-12-08) |
| `official-plans-chatgpt.json` | 1,020.3 KiB | 5 plans (720 items) |
| `official-plans-claude.json` | 789.1 KiB | 3 plans (432 items) |
| `official-plans-gemini.json` | 742.0 KiB | 4 plans (484 items) |
| `codexradar-intelligence-trends.json` | 2,119.0 KiB | 51 batches, 10 models |
| `codexradar-quota-estimates.json` | 47.7 KiB | 46 plan groups |

### Publishing at the repo root

Local development is unchanged:

```
node scripts/generate-static-page.mjs   # reads reference/data.json, writes dist/
node scripts/verify-build.mjs           # verifies dist/
```

The daily job needs a different input and output path, so the change is kept to
two environment overrides plus a small wrapper:

- `scripts/generate-static-page.mjs`: `SITE_DATA_FILE` overrides the input path
  (default remains `reference/data.json`). The daily job passes
  `data/data.json`.
- `scripts/verify-build.mjs`: `SITE_OUT_DIR` overrides the directory under test
  (default remains `dist/`) and `SITE_DATA_FILE` overrides the dataset it checks
  against (default remains `reference/data.json`). When the output directory is
  the repo root, it scans only the published artefacts (`index.html`, `vendor/`,
  assets, sitemap, robots, `.nojekyll`) rather than the whole repo, so
  `data/`, `scripts/`, `reference/` and the `dist/` staging copy are not
  mistaken for published pages.
- `scripts/build-site-root.mjs`: runs the generator with the synced data, then
  copies every top-level `dist/` entry to the repo root. It deletes only
  previous copies of those generated names and refuses to overwrite reserved
  paths (`.git`, `.github`, `data`, `scripts`, `reference`, `dist`,
  `node_modules`, `repo-files`). `scripts/`, `data/`, `NOTES.md` and the rest of
  the repo are untouched by the publish step.

Generated root artefacts: `index.html`, `vendor/`, `styles.css`, `app.js`,
`favicon.svg`, `og-image.svg`, `robots.txt`, `sitemap.xml`, `.nojekyll`.

### No runtime data fetching

The published HTML is complete: every relay row, vendor table and FAQ is inline
in the HTML at build time. `app.js` only adds client-side sort/filter on the
already-rendered home table. There are no `fetch`/XHR calls for content, no
client-side data loading, and no API calls from the browser. The only refresh
path is the daily scheduled rebuild — real-time/live fetching is explicitly not
used.

### Operational notes

- If a source changes schema, the job fails **before** writing; fix the
  validator in `scripts/sync-data.mjs` and re-run. The previous data and the
  published site stay live meanwhile.
- `codexradar-quota-estimates.json` changes on every fetch (`asOf` timestamp),
  so the daily job will normally have at least that file to commit.
- Manual refresh: Actions → “Daily data refresh and static rebuild” → Run
  workflow.
- Local dry run of the sync only:
  `node scripts/sync-data.mjs --out-dir /tmp/awesomeaiapi-data`.


## REPAIR1 — daily workflow failed at "Verify the root output" (2026-12-09)

GitHub Actions run 48081673653 (2026-12-08T14:27:44Z, the only schedule run) failed at Step 6
"Verify the root output"; Steps 4 (sync) and 5 (rebuild) succeeded, Step 7 (commit) was skipped.
Reproduced locally in the workflow's exact order — `sync-data.mjs`, `build-site-root.mjs`, then
`verify-build.mjs` with `SITE_OUT_DIR=.` and `SITE_DATA_FILE=data/data.json` — against the live
upstream (1,095 relays, `updatedDate` 2026-12-09). The run failed with exactly one line:
`FAIL BingSiteAuth.xml must not be fabricated`. Every data-derived check passed.

### Root cause
Not the data growth. The failing assertion, `if (await exists("BingSiteAuth.xml")) fail(...)`, was
written when no verification file existed and the generator was forbidden to invent one. The real
Bing code file was later committed by hand at the repo root (da600d8, a830509, 202650a, 2026-12-08
~04:43Z). Because the daily job verifies the published site at the repo root (`SITE_OUT_DIR=.`),
the check cannot tell the owner's file apart from one the build fabricated, so it fails on every
run. It would have failed on the very first schedule run regardless of how many relays the
upstream held — the 1,082 → 1,095 growth was a coincidence of timing.

Two neighbouring assertions were equally brittle and would have broken the daily job on the next
ordinary data change, so they were fixed in the same pass:

- The verifier assumed all 12 model families always have relays and always have a page
  (`EXPECTED_VENDORS` used as a fixed page list; sitemap "exactly 13 URLs"). The generator already
  skips a family with zero relays, so one upstream key rename or one family dropping to zero would
  make the verifier crash with `ENOENT` instead of reporting, and the home page and the other
  vendor pages would keep linking to a page that was not built.
- Home ItemList positions were copied from upstream `site.rank` and the verifier accepted either
  sequential positions or positions equal to `rank`. That passes only while upstream ranks are
  exactly `1..n` with unique site names. A gap, a tie or a duplicated name fails SEO-3, and the
  visible table numbering (`renderRow(site, site.rank)`) would show the same gap.

### What changed
`scripts/verify-build.mjs`:

- Verification files are checked in two layers. The generator's own output (`dist/`, and the
  `dist/` staging copy when verifying the repo root) must contain none — a `BingSiteAuth.xml` or
  `google<hex>.html` there still fails as fabricated. A verification file committed at the repo
  root is accepted only if it is well-formed: Bing codes must be 32 hex characters and not a
  repeated single character, inside `<users><user>…</user></users>`; a Google file must contain
  exactly `google-site-verification: <its own filename>`. Anything else fails.
- The expected vendor page set is derived from the data: a page is required only for a family with
  at least one relay, a family with none is a warning plus a stale-page check, and fewer than 75%
  of the 12 configured families having relays fails outright (that pattern means renamed upstream
  `models` keys, not a data change).
- ItemList positions must be strictly sequential `1..n` and `numberOfItems` must equal the entry
  count. The rank fallback is gone.
- Missing vendor pages are reported as `missing dist/vendor/<slug>/index.html` instead of an
  uncaught `ENOENT`.

`scripts/generate-static-page.mjs`:

- Home and vendor pages only link families that have at least one relay, matching the pages the
  generator actually builds.
- Home table numbering and ItemList positions are the rank-sorted index (`1..n`). Identical to
  upstream `rank` while it stays contiguous; still sequential if upstream has gaps or ties.

Nothing in the SEO/GEO/FUNNEL gates was relaxed: captions, `llms.txt`, FAQ mirroring, JSON-LD,
sitemap completeness, row counts and link derivation are all still hard failures. On the current
upstream the patched generator's output is byte-identical to the previous generator's.

### Verified
- Full pipeline green on the live upstream (1,095 relays, 2026-12-09) and on the 1,082-relay snapshot.
- Still fails on bad output: a `BingSiteAuth.xml` planted in `dist/` ("must not be fabricated");
  an owner file containing the placeholder code `000…0` or malformed XML ("not a valid Bing code
  file"); a stripped `<caption>` (GEO-4); a vendor page with one row removed (row count);
  a deleted vendor page (`missing dist/vendor/xiaomi/index.html`).
- Robust to data change: 1,295 and 548 relays both pass; removing the 小米 family rebuilds 11 pages
  and passes with a warning; renaming 6 upstream `models` keys fails the 75% family gate.

REPAIR1 COMPLETE
