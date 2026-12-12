#!/usr/bin/env node
// Independent check of dist/ against data/data.json and TASK.md rules.
// Run after `node scripts/generate-static-page.mjs`:
//   node scripts/verify-build.mjs
// Exits non-zero and prints every failure. No network access.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { stationUrl } from "./hvoyai-url.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
// SITE_OUT_DIR lets the daily CI job verify the site at the repo root (".").
const distDirectory = path.resolve(projectRoot, process.env.SITE_OUT_DIR || "dist");
const origin = "https://awesomeapis.github.io";

const failures = [];
const notes = [];
const fail = (message) => failures.push(message);

const dataFile = process.env.SITE_DATA_FILE
  ? path.resolve(projectRoot, process.env.SITE_DATA_FILE)
  : path.join(projectRoot, "data", "data.json");
const data = JSON.parse(await readFile(dataFile, "utf8"));
const sites = data.sites;
const updatedDate = (data.updatedDate || "").slice(0, 10);

const EXPECTED_VENDORS = [
  ["Anthropic", "claude-code"],
  ["OpenAI", "openai-gpt"],
  ["Google", "gemini"],
  ["DeepSeek", "deepseek"],
  ["智谱", "zhipu-glm"],
  ["月之暗面", "kimi"],
  ["xAI", "xai-grok"],
  ["MiniMax", "minimax"],
  ["阿里云", "alibaba-qwen"],
  ["ByteDance", "bytedance-doubao"],
  ["小米", "xiaomi"],
  ["腾讯", "tencent-hunyuan"],
];

// The family list is config; which pages exist is data. The generator builds a
// page only for a family with at least one relay, so derive the expected page
// set the same way instead of assuming all 12 are always present.
const familySize = (key) => sites.filter((site) => (site.models || []).includes(key)).length;
const ACTIVE_VENDORS = EXPECTED_VENDORS.filter(([key]) => familySize(key) > 0);
const ABSENT_VENDORS = EXPECTED_VENDORS.filter(([key]) => familySize(key) === 0);
// Losing one small family is a data change; losing many at once is far more
// likely an upstream schema change (e.g. renamed `models` keys), so gate on it.
const MIN_ACTIVE_FAMILIES = Math.ceil(EXPECTED_VENDORS.length * 0.75);

const read = (relative) => readFile(path.join(distDirectory, relative), "utf8");
const exists = async (relative) => {
  try {
    await stat(path.join(distDirectory, relative));
    return true;
  } catch {
    return false;
  }
};

function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#8599;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function rowCount(html) {
  const body = html.match(/<tbody id="ranking-body">([\s\S]*?)<\/tbody>/);
  if (!body) return -1;
  return (body[1].match(/<tr[\s>]/g) || []).length;
}

function firstParagraph(html) {
  const match = html.match(/<p class="hero-description">([\s\S]*?)<\/p>/);
  return match ? textOf(match[1]) : "";
}

function h1Of(html) {
  const match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  return match ? textOf(match[1]) : "";
}

function titleOf(html) {
  const match = html.match(/<title>([\s\S]*?)<\/title>/);
  return match ? textOf(match[1]) : "";
}

function metaContent(html, attribute, value) {
  const pattern = new RegExp(`<meta\\s+${attribute}="${value}"\\s+content="([^"]*)"`);
  const match = html.match(pattern);
  return match ? match[1] : null;
}

function jsonLdBlocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((match) => match[1]);
}

// ---------------------------------------------------------------- required files
const required = [
  "index.html", "sitemap.xml", "robots.txt", "favicon.svg", "styles.css",
  "app.js", "ranking.js", "search-index.js", ".nojekyll", "og-image.svg",
  ...ACTIVE_VENDORS.map(([, slug]) => `vendor/${slug}/index.html`),
];
for (const file of required) {
  if (!(await exists(file))) fail(`missing dist/${file}`);
}
if (!failures.length) notes.push(`all ${required.length} required files exist`);
if (ACTIVE_VENDORS.length < MIN_ACTIVE_FAMILIES) {
  fail(`only ${ACTIVE_VENDORS.length} of ${EXPECTED_VENDORS.length} model families have relays in data.json (minimum ${MIN_ACTIVE_FAMILIES}); check the upstream \`models\` keys`);
}
for (const [key, slug] of ABSENT_VENDORS) {
  notes.push(`WARN no relays list "${key}" in data.json; vendor/${slug}/ is not built`);
  if (await exists(`vendor/${slug}/index.html`)) fail(`vendor/${slug}/index.html exists but data.json has no "${key}" relays (stale page)`);
}

const home = await read("index.html");

// ---------------------------------------------------------------- data coverage
const EN_STATION = /^https:\/\/www\.hvoyai\.com\/en\/sites\/[^/]+\/$/;
const pageSize = 50;
const pageCount = Math.ceil(sites.length / pageSize);
const rankingFile = n => n === 1 ? "index.html" : `page/${n}/index.html`;
const sortedSites = sites.map((site, i) => ({ ...site, rank: Number(site.rank) || i + 1 }))
  .sort((a, b) => a.rank - b.rank);
const expectedUrls = sortedSites.map(site => stationUrl(site.url));
if (new Set(expectedUrls).size !== sites.length) fail("duplicate relay URLs in the source snapshot");
for (let n = 1; n <= pageCount; n++) {
  const file = rankingFile(n);
  if (!(await exists(file))) { fail(`missing ${file}`); continue; }
  const html = await read(file);
  const offset = (n - 1) * pageSize;
  const expected = expectedUrls.slice(offset, offset + pageSize);
  const urls = [...html.matchAll(/<a class="site-link" href="([^"]+)"/g)].map(m => m[1]);
  const ranks = [...html.matchAll(/<span class="rank-number[^"]*">(\d+)<\/span>/g)].map(m => Number(m[1]));
  if (rowCount(html) !== expected.length || urls.length !== expected.length || ranks.length !== expected.length
    || expected.some((url, i) => url !== urls[i] || !EN_STATION.test(url) || ranks[i] !== offset + i + 1)) {
    fail(`${file}: wrong relay count, rank or URL for this slice of data.json`);
  }
  const links = [...html.matchAll(/<a href="([^"]+)" rel="(prev|next)">/g)];
  for (const [rel, target] of [["prev", n - 1], ["next", n + 1]]) {
    const found = links.filter(m => m[2] === rel);
    const needed = target >= 1 && target <= pageCount;
    if (found.length !== (needed ? 2 : 0) || found.some(m =>
      new URL(m[1], `${origin}/${file}`).pathname !== `/${rankingFile(target).replace("index.html", "")}`)) {
      fail(`${file}: invalid ${rel} pagination links`);
    }
  }
}
const indexSource = await read("search-index.js");
const searchIndex = JSON.parse(indexSource.match(/^export default (.+);$/m)?.[1] ?? "[]");
if (searchIndex.length !== sites.length || searchIndex.some((row, i) => row[1] !== expectedUrls[i])) {
  fail("cross-page search index does not match the directory");
}
notes.push(`directory: ${pageCount} pages covering ${sites.length} relays in order`);

// ---------------------------------------------------------------- vendor pages
for (const [key, slug] of ACTIVE_VENDORS) {
  if (!(await exists(`vendor/${slug}/index.html`))) continue; // already reported as missing
  const html = await read(`vendor/${slug}/index.html`);
  const expected = sites.filter((site) => (site.models || []).includes(key)).length;
  const actual = rowCount(html);
  if (actual !== expected) fail(`vendor/${slug}: ${actual} rows, data.json has ${expected} relays for "${key}"`);
  else notes.push(`vendor/${slug}: ${actual} relays (data.json "${key}")`);

  const links = [...html.matchAll(/<a class="site-link" href="([^"]+)"/g)].map((m) => m[1]);
  const bad = links.filter((url) => !EN_STATION.test(url));
  if (bad.length) fail(`vendor/${slug}: ${bad.length} outbound relay links not in the /en/sites/ form`);
  const byEnglishUrl = new Map(sites.map((site) => [stationUrl(site.url), site]));
  const wrongSet = links.filter((url) => {
    const site = byEnglishUrl.get(url);
    return !site || !(site.models || []).includes(key);
  });
  if (wrongSet.length) fail(`vendor/${slug}: ${wrongSet.length} links point at relays without "${key}"`);
}

// ---------------------------------------------------------------- lead-term rules
const allFiles = [];
async function walk(relative) {
  for (const entry of await readdir(path.join(distDirectory, relative), { withFileTypes: true })) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) await walk(child);
    else allFiles.push(child);
  }
}
// The repo root is the published site, so it also holds data/, scripts/,
// reference/ and the dist/ staging copy. When SITE_OUT_DIR points at the root,
// scan only the artefacts the generator publishes there.
const PUBLISHED_ENTRIES = [
  "index.html", "page", "vendor", "styles.css", "app.js", "ranking.js", "search-index.js", "favicon.svg",
  "og-image.svg", "robots.txt", "sitemap.xml", "llms.txt", ".nojekyll",
];
const scanRoots = path.resolve(distDirectory) === projectRoot ? PUBLISHED_ENTRIES : [""];
for (const root of scanRoots) {
  if (!(await exists(root))) continue;
  const info = await stat(path.join(distDirectory, root));
  if (info.isDirectory()) await walk(root);
  else allFiles.push(root);
}

for (const file of allFiles.filter((name) => name.endsWith(".html"))) {
  const html = await read(file);
  const hvoyaiHrefs = [...html.matchAll(/href="(https:\/\/www\.hvoyai\.com[^"]*)"/g)].map((m) => m[1]);
  const nonEnglish = hvoyaiHrefs.filter((url) => !url.startsWith("https://www.hvoyai.com/en/"));
  if (nonEnglish.length) fail(`${file}: ${nonEnglish.length} hvoyai links outside /en/ (e.g. ${nonEnglish[0]})`);
}
const hvoyaiHrefTotal = allFiles.filter((name) => name.endsWith(".html")).length;

for (const file of allFiles.filter((name) => /\.(html|xml|txt|js|css|svg)$/.test(name))) {
  const content = await read(file);
  const lower = content.toLowerCase();
  if (lower.includes("ai gateway")) fail(`${file}: contains "AI gateway"`);
  if ((lower.match(/api proxy/g) || []).length > 1) fail(`${file}: "API proxy" used more than once`);
  if ((lower.match(/relay station/g) || []).length > 1) fail(`${file}: "relay station" used more than once`);
}
notes.push("no \"AI gateway\"; synonym terms appear at most once each");

// The home page must lead with "AI API relay" in title, H1 and first paragraph.
if (!/AI API Relay/i.test(titleOf(home))) fail("home title does not lead with \"AI API Relay\"");
if (!/AI API Relay/i.test(h1Of(home))) fail("home H1 does not contain \"AI API Relay\"");
if (!/AI API relay/i.test(firstParagraph(home))) fail("home first paragraph does not use \"AI API relay\"");

// ---------------------------------------------------------------- vendor SEO requirements
for (const [key, slug] of ACTIVE_VENDORS) {
  if (!(await exists(`vendor/${slug}/index.html`))) continue; // already reported as missing
  const html = await read(`vendor/${slug}/index.html`);
  const title = titleOf(html);
  const h1 = h1Of(html);
  const lede = firstParagraph(html);
  const faq = (html.match(/<details class="faq-item">[\s\S]*?<\/details>/g) || []).map(textOf).join(" ");
  const apiWords = {
    "claude-code": "Claude API",
    "openai-gpt": "GPT API",
    "gemini": "Gemini API",
    "deepseek": "DeepSeek API",
    "zhipu-glm": "GLM API",
    "kimi": "Kimi API",
    "xai-grok": "Grok API",
    "minimax": "MiniMax API",
    "alibaba-qwen": "Qwen API",
    "bytedance-doubao": "Doubao API",
    "xiaomi": "MiMo API",
    "tencent-hunyuan": "Hunyuan API",
  }[slug];
  const relayWords = {
    "claude-code": "Claude relay",
    "openai-gpt": "GPT relay",
    "gemini": "Gemini relay",
    "deepseek": "DeepSeek relay",
    "zhipu-glm": "GLM relay",
    "kimi": "Kimi relay",
    "xai-grok": "Grok relay",
    "minimax": "MiniMax relay",
    "alibaba-qwen": "Qwen relay",
    "bytedance-doubao": "Doubao relay",
    "xiaomi": "MiMo relay",
    "tencent-hunyuan": "Hunyuan relay",
  }[slug];

  if (!title.includes(apiWords)) fail(`vendor/${slug}: title lacks "${apiWords}"`);
  if (!new RegExp(`${relayWords}s?`, "i").test(title)) fail(`vendor/${slug}: title lacks "${relayWords}"`);
  if (!h1.includes(apiWords)) fail(`vendor/${slug}: H1 lacks "${apiWords}"`);
  if (!new RegExp(`${relayWords}s?`, "i").test(h1)) fail(`vendor/${slug}: H1 lacks "${relayWords}"`);
  if (!lede.includes(apiWords)) fail(`vendor/${slug}: first paragraph lacks "${apiWords}"`);
  if (!new RegExp(`${relayWords}s?`, "i").test(lede)) fail(`vendor/${slug}: first paragraph lacks "${relayWords}"`);
  if (!new RegExp(`${relayWords}s?`, "i").test(faq) || !faq.includes(apiWords)) {
    fail(`vendor/${slug}: FAQ does not cover both "${apiWords}" and "${relayWords}"`);
  }
  if (!html.includes(`<link rel="canonical" href="${origin}/vendor/${slug}/"`)) {
    fail(`vendor/${slug}: canonical is not ${origin}/vendor/${slug}/`);
  }
  if (!/hreflang="en"/.test(html) || !/hreflang="x-default"/.test(html)) {
    fail(`vendor/${slug}: missing hreflang en/x-default`);
  }
  if (!/name="bingbot"/.test(html) || !/name="googlebot"/.test(html)) {
    fail(`vendor/${slug}: missing bingbot/googlebot meta`);
  }
  // OpenAI page must be deeper than the template baseline.
  if (slug === "openai-gpt") {
    const sections = (html.match(/class="explainer-section shell"/g) || []).length;
    const details = (html.match(/<details class="faq-item">/g) || []).length;
    if (sections < 2) fail("vendor/openai-gpt: expected extra deep-dive sections");
    if (details < 5) fail(`vendor/openai-gpt: expected 5+ FAQ entries, found ${details}`);
  }
}

// ---------------------------------------------------------------- home SEO
if (!home.includes(`<link rel="canonical" href="${origin}/"`)) fail("home canonical missing or wrong");
if (!/hreflang="en"/.test(home) || !/hreflang="x-default"/.test(home)) fail("home hreflang missing");
if (!/property="og:title"/.test(home) || !/name="twitter:card"/.test(home)) fail("home OG/Twitter tags missing");
if (!/name="keywords"/.test(home)) fail("home keywords meta missing");
if (!/name="robots"/.test(home) || !/name="bingbot"/.test(home) || !/name="googlebot"/.test(home)) {
  fail("home robots/bingbot/googlebot meta missing");
}
const description = metaContent(home, "name", "description");
if (!description || description.length < 80) fail("home meta description missing or too short");
if (!/AI API relay/i.test(description)) fail("home meta description does not lead with the term");
if (!home.includes(`href="https://www.hvoyai.com/en/"`)) fail("home has no brand link to the hvoyai.com English home");

// FAQ presence on home
if ((home.match(/<details class="faq-item">/g) || []).length < 5) fail("home FAQ has fewer than 5 entries");

// ---------------------------------------------------------------- JSON-LD
for (const file of ["index.html", ...ACTIVE_VENDORS.map(([, slug]) => `vendor/${slug}/index.html`)]) {
  if (!(await exists(file))) continue; // already reported as missing
  const html = await read(file);
  const blocks = jsonLdBlocks(html);
  if (!blocks.length) fail(`${file}: no JSON-LD block`);
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block);
      const graph = parsed["@graph"] || [];
      if (!graph.some((node) => node["@type"] === "ItemList")) fail(`${file}: JSON-LD has no ItemList`);
      if (!graph.some((node) => node["@type"] === "FAQPage")) fail(`${file}: JSON-LD has no FAQPage`);
    } catch (error) {
      fail(`${file}: JSON-LD does not parse (${error.message})`);
    }
  }
}
notes.push("JSON-LD parses on home and all vendor pages");

// ---------------------------------------------------------------- sitemap / robots
const sitemap = await read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (locs.length !== pageCount + ACTIVE_VENDORS.length) fail(`sitemap has ${locs.length} URLs, expected ${pageCount + ACTIVE_VENDORS.length}`);
if (!locs.includes(`${origin}/`)) fail("sitemap missing home URL");
for (const [, slug] of ACTIVE_VENDORS) {
  if (!locs.includes(`${origin}/vendor/${slug}/`)) fail(`sitemap missing vendor/${slug}/`);
}
const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
if (!lastmods.length || lastmods.some((value) => value !== updatedDate)) {
  fail(`sitemap lastmod should all be ${updatedDate}, got ${[...new Set(lastmods)].join(",")}`);
} else notes.push(`sitemap: ${locs.length} URLs, lastmod ${updatedDate}`);

const robots = await read("robots.txt");
if (!/^User-agent: \*/m.test(robots) || !/^Allow: \/$/m.test(robots)) fail("robots.txt missing allow-all");
if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) fail("robots.txt sitemap line wrong");

// ---------------------------------------------------------------- verification files
// The generator must never invent search-engine verification codes. Real,
// owner-issued files are committed by hand at the repo root, which is also the
// published site in CI (SITE_OUT_DIR=.). So the rule is split in two:
//   1. generator output (dist/, or the dist/ staging copy in root mode) holds none;
//   2. any verification file at the published root must look like a real issued code.
const rootMode = path.resolve(distDirectory) === projectRoot;
const isVerificationFile = (name) => name === "BingSiteAuth.xml" || /^google[0-9a-f]+\.html$/.test(name);
async function listFiles(directory, relative = "") {
  const out = [];
  for (const entry of await readdir(path.join(directory, relative), { withFileTypes: true })) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await listFiles(directory, child)));
    else out.push(child);
  }
  return out;
}
const stagingDirectory = rootMode ? path.join(projectRoot, "dist") : distDirectory;
let generatorFiles = null;
try {
  generatorFiles = await listFiles(stagingDirectory);
} catch {
  fail(`generator output ${path.relative(projectRoot, stagingDirectory) || "."}/ is missing; cannot confirm no verification file was generated`);
}
for (const file of (generatorFiles || []).filter((name) => isVerificationFile(path.posix.basename(name)))) {
  fail(`generator output contains ${file}: verification files must not be fabricated by the build`);
}
for (const file of allFiles.filter((name) => isVerificationFile(path.posix.basename(name)))) {
  fail(`published output contains generated ${file}: verification files must not be fabricated by the build`);
}
if (rootMode) {
  const ownerFiles = (await readdir(projectRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && isVerificationFile(entry.name))
    .map((entry) => entry.name);
  for (const name of ownerFiles) {
    const content = await readFile(path.join(projectRoot, name), "utf8");
    if (name === "BingSiteAuth.xml") {
      const codes = [...content.matchAll(/<user>([^<]*)<\/user>/g)].map((m) => m[1].trim());
      const wellFormed = /^\s*(<\?xml[^>]*\?>\s*)?<users>\s*(<user>[^<]*<\/user>\s*)+<\/users>\s*$/.test(content);
      const bad = codes.filter((code) => !/^[0-9A-F]{32}$/.test(code) || /^(.)\1+$/.test(code));
      if (!wellFormed || !codes.length || bad.length) {
        fail(`BingSiteAuth.xml at the site root is not a valid Bing code file (${bad.length ? `bad code "${bad[0]}"` : "malformed XML"})`);
      } else notes.push(`owner-supplied BingSiteAuth.xml: ${codes.length} code(s), well-formed`);
    } else if (content.trim() !== `google-site-verification: ${name}`) {
      fail(`${name} at the site root does not match Google's verification file format`);
    } else notes.push(`owner-supplied ${name}: well-formed`);
  }
}

// ---------------------------------------------------------------- dynamic/internal links
for (const file of allFiles.filter((name) => name.endsWith(".html"))) {
  const html = await read(file);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    const base = path.posix.dirname(file);
    const target = path.posix.normalize(path.posix.join(base, href.split("#")[0].split("?")[0]));
    const resolved = target.endsWith("/") ? `${target}index.html` : target;
    const full = resolved === "." ? "index.html" : resolved.replace(/^\.\//, "");
    if (!(await exists(full))) fail(`${file}: internal link ${href} does not resolve (${full})`);
  }
}

// ===========================================================================
// SEO + GEO acceptance standard (SEO-GEO-STANDARD.md, owner 2026-12-08).
// Every numbered item below is an automated check: a violation fails the build.
// ===========================================================================
const htmlFiles = allFiles.filter((name) => name.endsWith(".html")).sort();
const sitemapText = sitemap;
const robotsText = robots;
const pageUrl = (file) => `${origin}/${file.replace(/index\.html$/, "")}`;
const htmlByFile = new Map();
for (const file of htmlFiles) htmlByFile.set(file, await read(file));
const parseJsonLd = (html) => jsonLdBlocks(html).map((block) => JSON.parse(block));
const ldNodes = (html) => parseJsonLd(html).flatMap((doc) => doc["@graph"] || [doc]);
const numberTokens = (text) => [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0]);
const hasDate = (text) => /\b20\d{2}-\d{2}-\d{2}\b/.test(text) || /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}, 20\d{2}\b/.test(text);

const verdicts = new Map();
async function item(id, title, run) {
  const before = failures.length;
  try {
    await run();
  } catch (error) {
    fail(`[${id}] check crashed: ${error.message}`);
  }
  const newFailures = failures.slice(before);
  verdicts.set(id, { title, ok: newFailures.length === 0, failures: newFailures });
}

// ---- SEO 1: fully static pre-rendered HTML -------------------------------
await item("SEO-1", "Static pre-rendered HTML; content in initial HTML, no runtime fetch", async () => {
  for (const [file, html] of htmlByFile) {
    const body = html.split(/<body[\s>]/)[1] || "";
    if (textOf(body).length < 500) fail(`[SEO-1] ${file}: body has too little pre-rendered text`);
    if (file.endsWith("index.html") && file.includes("vendor/") && rowCount(html) < 1) {
      fail(`[SEO-1] ${file}: ranking rows are not present in the initial HTML`);
    }
    const externalScripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((src) => /^(https?:)?\/\//.test(src));
    if (externalScripts.length) fail(`[SEO-1] ${file}: external script ${externalScripts[0]} (no runtime dependencies allowed)`);
  }
  for (const script of ["app.js", "ranking.js"]) {
    const source = await read(script);
    if (/\bfetch\s*\(|XMLHttpRequest|import\s*\(/.test(source)) fail(`[SEO-1] ${script} performs runtime fetching`);
  }
});

// ---- SEO 2: title/description/canonical/H1/headings/slugs ----------------
await item("SEO-2", "Unique title + description, self canonical, one H1, heading order, clean slugs", async () => {
  const titles = new Map();
  const descriptions = new Map();
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const title = titleOf(html);
    const description = metaContent(html, "name", "description");
    if (!title) fail(`[SEO-2] ${file}: missing <title>`);
    if (!description) fail(`[SEO-2] ${file}: missing meta description`);
    if (title && titles.has(title)) fail(`[SEO-2] ${file}: duplicate title also used by ${titles.get(title)}`);
    if (description && descriptions.has(description)) fail(`[SEO-2] ${file}: duplicate description also used by ${descriptions.get(description)}`);
    if (title) titles.set(title, file);
    if (description) descriptions.set(description, file);

    const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    if (canonical !== pageUrl(file)) fail(`[SEO-2] ${file}: canonical ${canonical || "(none)"} is not self-referencing ${pageUrl(file)}`);

    const h1s = [...html.matchAll(/<h1[\s>][\s\S]*?<\/h1>/g)];
    if (h1s.length !== 1) fail(`[SEO-2] ${file}: ${h1s.length} H1 elements, expected exactly 1`);

    let previous = 0;
    for (const match of html.matchAll(/<h([1-6])[\s>]/g)) {
      const level = Number(match[1]);
      if (previous === 0 && level !== 1) fail(`[SEO-2] ${file}: first heading is H${level}, expected H1`);
      if (previous > 0 && level > previous + 1) fail(`[SEO-2] ${file}: heading jumps H${previous} -> H${level}`);
      previous = level;
    }

    if (file !== "index.html") {
      const slug = path.posix.basename(path.posix.dirname(file));
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(`[SEO-2] ${file}: slug "${slug}" is not lowercase kebab-case`);
    }
  }
});

// ---- SEO 3: JSON-LD on every page, matched to page type ------------------
await item("SEO-3", "JSON-LD on every page: ItemList, FAQPage, BreadcrumbList, Dataset/Offer, dateModified", async () => {
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    if (!jsonLdBlocks(html).length) {
      fail(`[SEO-3] ${file}: no JSON-LD block`);
      continue;
    }
    let nodes;
    try {
      nodes = ldNodes(html);
    } catch (error) {
      fail(`[SEO-3] ${file}: JSON-LD does not parse (${error.message})`);
      continue;
    }
    const types = nodes.map((node) => node["@type"]);
    const isRanking = file === "index.html" || file.startsWith("page/") || file.startsWith("vendor/");
    if (isRanking && !types.includes("ItemList")) fail(`[SEO-3] ${file}: ranking page has no ItemList`);
    const hasFaqInHtml = /<details class="faq-item">/.test(html);
    if (hasFaqInHtml && !types.includes("FAQPage")) fail(`[SEO-3] ${file}: page has a FAQ but no FAQPage node`);
    if (file !== "index.html" && !types.includes("BreadcrumbList")) fail(`[SEO-3] ${file}: sub-page has no BreadcrumbList`);
    if (!nodes.some((node) => typeof node.dateModified === "string" && /^\d{4}-\d{2}-\d{2}$/.test(node.dateModified))) {
      fail(`[SEO-3] ${file}: no dateModified in JSON-LD`);
    }
    // Every ItemList entry must have position + name + url.
    for (const list of nodes.filter((node) => node["@type"] === "ItemList")) {
      const items = list.itemListElement || [];
      if (!items.length) fail(`[SEO-3] ${file}: ItemList is empty`);
      const page = Number(file.match(/^page\/(\d+)\//)?.[1] || 1);
      const offset = (page - 1) * pageSize;
      const urls = [...html.matchAll(/<a class="site-link" href="([^"]+)"/g)].map(m => m[1]);
      if (urls.length !== items.length || items.some((entry, i) => entry.url !== urls[i])) {
        fail(`[SEO-3] ${file}: ItemList must match the visible relay links in order`);
      }
      if (items.some((entry, index) => entry.position !== offset + index + 1)) {
        fail(`[SEO-3] ${file}: ItemList positions are not sequential`);
      }
      if (Number.isFinite(list.numberOfItems) && list.numberOfItems !== items.length) {
        fail(`[SEO-3] ${file}: ItemList numberOfItems ${list.numberOfItems} != ${items.length} entries`);
      }
      if (items.some((entry) => !entry.name || !entry.url)) fail(`[SEO-3] ${file}: ItemList entry missing name/url`);
    }
    // FAQ questions in JSON-LD must match the visible FAQ.
    if (hasFaqInHtml) {
      const node = nodes.find((entry) => entry["@type"] === "FAQPage");
      const jsonQuestions = (node?.mainEntity || []).map((q) => q.name);
      const visible = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => textOf(m[1]));
      if (!jsonQuestions.length) fail(`[SEO-3] ${file}: FAQPage has no questions`);
      if (jsonQuestions.sort().join("|") !== visible.sort().join("|")) {
        fail(`[SEO-3] ${file}: FAQPage questions do not match the visible FAQ`);
      }
    }
  }
});

// ---- SEO 4: sitemap + robots ----------------------------------------------
await item("SEO-4", "sitemap.xml lists every page with lastmod = data date; robots allows all and points to it", async () => {
  const sitemap = sitemapText;
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const pages = htmlFiles.map(pageUrl).filter((url) => url !== `${origin}/llms.txt`);
  for (const url of pages) if (!trlocs(locs).has(url)) fail(`[SEO-4] sitemap missing ${url}`);
  if (locs.length !== pages.length) fail(`[SEO-4] sitemap has ${locs.length} URLs, pages are ${pages.length}`);
  const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
  if (!lastmods.length) fail("[SEO-4] sitemap has no lastmod values");
  if (lastmods.some((value) => value !== updatedDate)) fail(`[SEO-4] sitemap lastmod should all be ${updatedDate}, got ${[...new Set(lastmods)].join(",")}`);
});

function trlocs(locs) {
  return new Set(locs);
}

// ---- SEO 5: internal linking ----------------------------------------------
await item("SEO-5", "Every page reachable within 2 clicks from home; descriptive anchors", async () => {
  const linkGraph = new Map();
  for (const [file, html] of htmlByFile) {
    const out = new Set();
    for (const href of [...html.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => m[1])) {
      if (/^(https?:|mailto:|#)/.test(href)) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), href.split("#")[0]));
      const resolved = target.endsWith("/") ? `${target}index.html` : target;
      out.add(resolved);
    }
    linkGraph.set(file, out);
  }
  const homeLinks = linkGraph.get("index.html") || new Set();
  for (const file of htmlFiles) {
    if (file === "index.html") continue;
    const oneClick = homeLinks.has(file);
    const twoClick = [...homeLinks].some((mid) => (linkGraph.get(mid) || new Set()).has(file));
    if (!oneClick && !twoClick) fail(`[SEO-5] ${file}: not reachable within 2 clicks from home`);
  }
  for (const [file, html] of htmlByFile) {
    for (const match of html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const label = textOf(match[2]);
      if (/^(https?:|mailto:|#)/.test(match[1])) continue;
      if (!label || /^(click here|here|more|read more|link)$/i.test(label)) {
        fail(`[SEO-5] ${file}: non-descriptive anchor text "${label}" -> ${match[1]}`);
      }
    }
  }
});

// ---- SEO 6: freshness ------------------------------------------------------
await item("SEO-6", "Visible data-updated date on data pages + dateModified in JSON-LD", async () => {
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const text = textOf(html);
    if (!text.includes(updatedDate)) fail(`[SEO-6] ${file}: no visible "${updatedDate}" data-updated date`);
    if (!/Data updated/i.test(text)) fail(`[SEO-6] ${file}: no visible "Data updated" label`);
    const nodes = ldNodes(html);
    if (!nodes.some((node) => node.dateModified === updatedDate)) {
      fail(`[SEO-6] ${file}: dateModified is not ${updatedDate}`);
    }
  }
});

// ---- SEO 7: performance / mobile ------------------------------------------
await item("SEO-7", "Light JS, no external assets, mobile-readable tables", async () => {
  const app = await read("app.js") + await read("ranking.js");
  if (Buffer.byteLength(app) > 30 * 1024) fail(`[SEO-7] app.js + ranking.js are ${(Buffer.byteLength(app) / 1024).toFixed(1)} KB (limit 30 KB)`);
  for (const [file, html] of htmlByFile) {
    if (!/<meta name="viewport"/.test(html)) fail(`[SEO-7] ${file}: no mobile viewport meta`);
    const assetTags = [
      ...[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]),
      ...[...html.matchAll(/<link\s+rel="(?:stylesheet|icon|preload|preconnect)"[^>]*href="([^"]+)"/g)].map((m) => m[1]),
    ];
    const externals = assetTags.filter((url) => /^(?:https?:)?\/\//.test(url));
    if (externals.length) fail(`[SEO-7] ${file}: external asset ${externals[0]}`);
  }
  const css = await read("styles.css");
  if (!/@media\s*\(max-width:/.test(css)) fail("[SEO-7] styles.css has no mobile breakpoint");
  if (!/table-scroll/.test(css)) fail("[SEO-7] styles.css has no horizontally scrollable table wrapper");
});

// ---- GEO 1: llms.txt --------------------------------------------------------
await item("GEO-1", "llms.txt at site root: what the site is, key facts, links to main pages", async () => {
  if (!(await exists("llms.txt"))) {
    fail("[GEO-1] dist/llms.txt is missing");
    return;
  }
  const llms = await read("llms.txt");
  if (!/^#\s+\S/m.test(llms)) fail("[GEO-1] llms.txt has no H1 title");
  if (!/^>\s+\S/m.test(llms)) fail("[GEO-1] llms.txt has no one-line site summary");
  if (!/^##\s+Key facts/m.test(llms)) fail("[GEO-1] llms.txt has no key-facts section");
  if (!llms.includes(`Data updated: ${updatedDate}`)) fail("[GEO-1] llms.txt does not state the data date");
  const links = [...llms.matchAll(/\[[^\]]+\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]);
  for (const file of htmlFiles.map(pageUrl)) {
    if (!links.includes(file)) fail(`[GEO-1] llms.txt does not link to ${file}`);
  }
  if (!/hvoyai\.com/.test(llms)) fail("[GEO-1] llms.txt does not name the data source");
});

// ---- GEO 2: answer-first summary --------------------------------------------
await item("GEO-2", "Answer-first summary block with concrete numbers and date", async () => {
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const summary = html.match(/<div class="seo-ranking-summary">([\s\S]*?)<\/div>/);
    if (!summary) {
      fail(`[GEO-2] ${file}: no answer-first summary block`);
      continue;
    }
    const text = textOf(summary[1]);
    if (!/\d/.test(text)) fail(`[GEO-2] ${file}: summary block has no concrete numbers`);
    if (!hasDate(text)) fail(`[GEO-2] ${file}: summary block has no date`);
  }
});

// ---- GEO 3: quotable facts ---------------------------------------------------
await item("GEO-3", "Facts quotable: numbers with units, named source", async () => {
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const text = textOf(html);
    if (!text.includes("hvoyai.com")) fail(`[GEO-3] ${file}: source hvoyai.com is not named`);
    // Directory slices may legitimately contain no samples, including the last page.
    const page = Number(file.match(/^page\/(\d+)\//)?.[1]);
    const sample = page ? sortedSites.slice((page - 1) * pageSize, page * pageSize) : sites;
    if (sample.some(s => s.uptime != null) && !/\d%/.test(text)) fail(`[GEO-3] ${file}: no percentage figures`);
    if (sample.some(s => s.latencyMs != null) && !/\d (ms|s)\b/.test(text)) fail(`[GEO-3] ${file}: no latency figures with units`);
  }
});

// ---- GEO 4: table captions + headers ----------------------------------------
await item("GEO-4", "Every data table has a caption and explicit column headers", async () => {
  for (const [file, html] of htmlByFile) {
    for (const match of html.matchAll(/<table[\s>][\s\S]*?<\/table>/g)) {
      const table = match[0];
      const caption = table.match(/<caption[^>]*>([\s\S]*?)<\/caption>/);
      if (!caption || !textOf(caption[1])) fail(`[GEO-4] ${file}: table without a caption`);
      const headers = [...table.matchAll(/<th[^>]*scope="col"[^>]*>([\s\S]*?)<\/th>/g)];
      if (!headers.length) fail(`[GEO-4] ${file}: table without column headers`);
      if (/<thead/.test(table) && headers.some((m) => !textOf(m[1]))) fail(`[GEO-4] ${file}: empty column header`);
    }
  }
});

// ---- GEO 5: FAQ in question form + markup ------------------------------------
await item("GEO-5", "FAQ sections in question form, mirrored by FAQPage markup", async () => {
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const questions = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => textOf(m[1]));
    if (file.startsWith("page/")) {
      if (questions.length || ldNodes(html).some(node => node["@type"] === "FAQPage")) fail(`[GEO-5] ${file}: repeated landing-page FAQ`);
      continue;
    }
    if (!questions.length) fail(`[GEO-5] ${file}: no FAQ questions`);
    for (const question of questions) {
      if (!question.trim().endsWith("?")) fail(`[GEO-5] ${file}: FAQ entry is not a question: "${question}"`);
    }
  }
});

// ---- GEO 6: AI crawlers allowed --------------------------------------------
await item("GEO-6", "robots.txt explicitly allows GPTBot, ClaudeBot, PerplexityBot, Google-Extended, CCBot", async () => {
  const robots = robotsText;
  if (/^Disallow:\s*\/\s*$/m.test(robots)) fail("[GEO-6] robots.txt blocks all crawlers");
  const allowAll = /User-agent:\s*\*/i.test(robots) && /^Allow:\s*\/\s*$/m.test(robots);
  for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"]) {
    const group = robots.match(new RegExp(`User-agent:\\s*${bot}\\s*\\n([\\s\\S]*?)(?:\\n\\s*\\n|$)`, "i"));
    const explicitlyAllowed = group && /Allow:\s*\//i.test(group[1]) && !/Disallow:\s*\/(?:\s*$|\s*\n)/i.test(group[1]);
    if (!allowAll && !explicitlyAllowed) fail(`[GEO-6] robots.txt does not allow ${bot}`);
  }
});

// ---- GEO 7: fact consistency -------------------------------------------------
await item("GEO-7", "Same fact reads identically across pages and llms.txt", async () => {
  const formattedCount = new Intl.NumberFormat("en-US").format(sites.length);
  const llms = await read("llms.txt");
  if (!llms.includes(`Relays ranked: ${formattedCount}`)) fail(`[GEO-7] llms.txt relay count is not ${formattedCount}`);
  if (!llms.includes(`Data updated: ${updatedDate}`)) fail(`[GEO-7] llms.txt data date is not ${updatedDate}`);
  if (!home.includes(formattedCount)) fail(`[GEO-7] home does not state ${formattedCount} relays`);
  if (llms.includes(String(sites.length)) && formattedCount !== String(sites.length) && !llms.includes(` ${sites.length} `)) {
    // raw unformatted count is acceptable only when formatted form is also present
    if (new RegExp(`(?:^|[^,\\d])${sites.length}(?:$|[^\\d])`).test(llms) && !llms.includes(`Relays ranked: ${sites.length}\n`)) {
      // no-op: the formatted form already passed above
    }
  }
  for (const [file, html] of htmlByFile) {
    if (!file.endsWith("index.html")) continue;
    const nodes = ldNodes(html);
    const list = nodes.find((node) => node["@type"] === "ItemList");
    if (list && list.numberOfItems !== rowCount(html)) {
      fail(`[GEO-7] ${file}: ItemList numberOfItems ${list.numberOfItems} != ${rowCount(html)}`);
    }
    const dateModified = nodes.map((node) => node.dateModified).filter(Boolean);
    if (dateModified.some((value) => value !== updatedDate)) fail(`[GEO-7] ${file}: dateModified disagrees with ${updatedDate}`);
  }
});

// ---------------------------------------------------------------- report
const totalBytes = (await Promise.all(allFiles.map(async (file) => (await stat(path.join(distDirectory, file))).size)))
  .reduce((sum, size) => sum + size, 0);

console.log("Verified dist/ against data/data.json and SEO-GEO-STANDARD.md");
for (const note of notes) console.log(`  ok  ${note}`);
console.log(`  ok  ${allFiles.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MB total`);
console.log("");
console.log("SEO + GEO checklist:");
for (const id of ["SEO-1", "SEO-2", "SEO-3", "SEO-4", "SEO-5", "SEO-6", "SEO-7", "GEO-1", "GEO-2", "GEO-3", "GEO-4", "GEO-5", "GEO-6", "GEO-7"]) {
  const verdict = verdicts.get(id);
  console.log(`  ${verdict.ok ? "PASS" : "FAIL"}  ${id}  ${verdict.title}`);
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed:`);
  for (const message of failures) console.error(`  FAIL ${message}`);
  process.exit(1);
}
console.log("\nAll checks passed.");
