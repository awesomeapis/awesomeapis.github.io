#!/usr/bin/env node
// Daily data sync for https://awesomeapis.github.io/.
//
// Fetches every network data source the site is built from, validates the
// shape, and writes the raw JSON under data/ in the repo:
//   data/data.json                          relay dataset (same upstream as aiapirank)
//   data/official-plans-chatgpt.json        official ChatGPT plan pricing
//   data/official-plans-claude.json         official Claude plan pricing
//   data/official-plans-gemini.json         official Gemini plan pricing
//   data/codexradar-intelligence-trends.json  per-model intelligence trends (codexradar.com)
//   data/codexradar-quota-estimates.json      per-plan quota estimates  (codexradar.com)
//
// Usage:
//   node scripts/sync-data.mjs                 # write into <repo>/data/
//   node scripts/sync-data.mjs --out-dir DIR   # write into DIR (local testing)
//
// Behaviour:
//   * Every source is fetched and validated in memory BEFORE anything is
//     written. One bad source aborts the whole run and leaves the previous
//     data/ untouched (per-file atomic rename).
//   * HTTP errors, non-JSON bodies and schema surprises are fatal: the script
//     reports the failing source, then exits non-zero.
//   * Raw response bytes are preserved so an unchanged upstream produces a
//     byte-identical file in the ignored input directory.

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { downloadDirectory } from "./exports.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");

const HTTP_TIMEOUT_MS = 60_000;
const ATTEMPTS = 3;
const USER_AGENT = "awesomeapis-daily-sync/1.0 (+https://awesomeapis.github.io/)";

const OFFICIAL_PLAN_PRODUCTS = ["chatgpt", "claude", "gemini"];

// ---------------------------------------------------------------------------
// Validators. Each returns { records, detail } or throws a schema error.
// ---------------------------------------------------------------------------
function assert(condition, message) {
  if (!condition) throw new Error(`schema surprise: ${message}`);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateDataset(json) {
  assert(isObject(json), "data.json is not a JSON object");
  assert(Array.isArray(json.sites), "data.json has no `sites` array");
  assert(json.sites.length > 0, "data.json `sites` array is empty");
  const bad = json.sites.findIndex(
    (site) => !isObject(site) || typeof site.name !== "string" || typeof site.url !== "string",
  );
  assert(bad === -1, `data.json sites[${bad}] is missing a string name/url`);
  return {
    records: json.sites.length,
    detail: `updatedDate=${json.updatedDate ?? "?"}`,
  };
}

function validateOfficialPlans(product) {
  return (json) => {
    assert(isObject(json), `official-ai-plans (${product}) is not a JSON object`);
    assert(json.ok === true, `official-ai-plans (${product}) did not return ok:true`);
    assert(json.productKey === product, `official-ai-plans productKey is ${JSON.stringify(json.productKey)}, expected "${product}"`);
    assert(Array.isArray(json.plans), `official-ai-plans (${product}) has no plans array`);
    assert(json.plans.length > 0, `official-ai-plans (${product}) returned 0 plans`);
    const bad = json.plans.findIndex((plan) => !isObject(plan) || typeof plan.planKey !== "string");
    assert(bad === -1, `official-ai-plans (${product}) plans[${bad}] has no string planKey`);
    return {
      records: json.plans.length,
      detail: `generatedAt=${json.generatedAt ?? "?"} items=${Array.isArray(json.items) ? json.items.length : "?"}`,
    };
  };
}

function validateIntelligenceTrends(json) {
  assert(isObject(json), "intelligence-trends is not a JSON object");
  assert(json.schema === "intelligence-trends/1", `intelligence-trends schema is ${JSON.stringify(json.schema)}, expected "intelligence-trends/1"`);
  assert(Array.isArray(json.batches), "intelligence-trends has no batches array");
  assert(json.batches.length > 0, "intelligence-trends batches array is empty");
  assert(isObject(json.models) && Object.keys(json.models).length > 0, "intelligence-trends has no models map");
  return {
    records: json.batches.length,
    detail: `models=${Object.keys(json.models).length} timezone=${json.timezone ?? "?"}`,
  };
}

function validateQuotaEstimates(json) {
  assert(isObject(json), "quota-estimates is not a JSON object");
  assert(json.contract === "deng-quota-estimates/1", `quota-estimates contract is ${JSON.stringify(json.contract)}, expected "deng-quota-estimates/1"`);
  assert(Array.isArray(json.groups) || isObject(json.groups), "quota-estimates has no groups array/object");
  const groupCount = Array.isArray(json.groups) ? json.groups.length : Object.keys(json.groups).length;
  assert(groupCount > 0, "quota-estimates groups is empty");
  return {
    records: groupCount,
    detail: `asOf=${json.asOf ?? "?"}`,
  };
}

// ---------------------------------------------------------------------------
// Sources. `file` is relative to the output directory.
// ---------------------------------------------------------------------------
const SOURCES = [
  {
    id: "data.json",
    file: "data.json",
    privateDirectory: true,
    validate: validateDataset,
  },
  ...OFFICIAL_PLAN_PRODUCTS.map((product) => ({
    id: `official-plans-${product}`,
    file: `official-plans-${product}.json`,
    url: `https://www.hvoyai.com/__provider-price/official-ai-plans?version=2&product=${product}`,
    validate: validateOfficialPlans(product),
  })),
  {
    id: "codexradar-intelligence-trends",
    file: "codexradar-intelligence-trends.json",
    // The ?v= query is a version hash that may change; the base URL is the source.
    url: "https://codexradar.com/data/intelligence-trends.json",
    validate: validateIntelligenceTrends,
  },
  {
    id: "codexradar-quota-estimates",
    file: "codexradar-quota-estimates.json",
    url: "https://speed-api.codexradar.com/api/agent-speed/public/quota-estimates",
    validate: validateQuotaEstimates,
  },
];

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  let outDir = path.join(projectRoot, "data");
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out-dir" || arg === "--out") {
      const value = argv[index + 1];
      if (!value) throw new Error(`${arg} needs a directory`);
      outDir = path.resolve(value);
      index += 1;
    } else if (arg.startsWith("--out-dir=")) {
      outDir = path.resolve(arg.slice("--out-dir=".length));
    } else if (arg === "--help" || arg === "-h") {
      process.stdout.write("Usage: node scripts/sync-data.mjs [--out-dir DIR]\n");
      process.exit(0);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  const relative = path.relative(projectRoot, outDir);
  if (!relative || relative === "dist" || relative.startsWith(`dist${path.sep}`)) {
    throw new Error("API snapshots must not be written to the site root or dist/");
  }
  return { outDir };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchSource(source) {
  if (source.privateDirectory) {
    const { data, text } = await downloadDirectory(process.env.EXPORT_DATA_API_KEY);
    return { json: data, text, bytes: Buffer.byteLength(text) };
  }
  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(source.url, {
        redirect: "follow",
        headers: { accept: "application/json", "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      });
      if (!response.ok) {
        const snippet = (await response.text()).replace(/\s+/g, " ").slice(0, 300);
        const error = new Error(
          `${source.url} -> HTTP ${response.status} ${response.statusText}${snippet ? `: ${snippet}` : ""}`,
        );
        // Retry transient failures only; a 4xx will not fix itself.
        error.retryable = response.status >= 500 || response.status === 429;
        throw error;
      }
      const text = await response.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (error) {
        throw new Error(`${source.url} returned invalid JSON: ${error.message}`);
      }
      return { json, text, bytes: Buffer.byteLength(text) };
    } catch (error) {
      lastError = error;
      const retryable = error.retryable !== false;
      if (!retryable || attempt === ATTEMPTS) break;
      process.stderr.write(`  retry ${attempt}/${ATTEMPTS - 1} for ${source.id}: ${error.message}\n`);
      await sleep(2_000 * attempt);
    }
  }
  throw new Error(`${source.id}: fetch failed from ${source.url}: ${lastError.message}`);
}

async function existingBytes(file) {
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}

export async function syncData(args = process.argv.slice(2)) {
  const { outDir } = parseArgs(args);
  process.stdout.write(`sync-data: ${SOURCES.length} sources -> ${outDir}\n`);

  // 1. Fetch + validate everything before touching the output directory.
  const results = [];
  for (const source of SOURCES) {
    process.stdout.write(`  fetching ${source.id} ...\n`);
    const { json, text, bytes } = await fetchSource(source);
    let validation;
    try {
      validation = source.validate(json);
    } catch (error) {
      throw new Error(`${source.id}: ${error.message}`);
    }
    results.push({ source, text, bytes, ...validation });
  }

  // 2. Write atomically (temp file + rename), all sources or none.
  await mkdir(outDir, { recursive: true });
  const rows = [];
  for (const result of results) {
    const target = path.join(outDir, result.source.file);
    const previous = await existingBytes(target);
    if (previous && result.source.privateDirectory) {
      const old = JSON.parse(previous);
      const nextDate = JSON.parse(result.text).updatedDate;
      if (nextDate < old.updatedDate) throw new Error("Refusing older directory snapshot");
    }
    const next = Buffer.from(result.text, "utf8");
    const changed = previous === null || !previous.equals(next);
    if (changed) {
      const temporary = `${target}.tmp-${process.pid}`;
      await writeFile(temporary, next);
      await rename(temporary, target);
    }
    rows.push({
      file: result.source.file,
      status: previous === null ? "new" : changed ? "updated" : "unchanged",
      bytes: result.bytes,
      records: result.records,
      detail: result.detail,
    });
  }

  // 3. Report.
  const width = Math.max(...rows.map((row) => row.file.length));
  for (const row of rows) {
    process.stdout.write(
      `  ${row.file.padEnd(width)}  ${row.status.padEnd(9)}  ${String(row.records).padStart(6)} records  ${(row.bytes / 1024).toFixed(1).padStart(8)} KiB  ${row.detail}\n`,
    );
  }
  const updated = rows.filter((row) => row.status !== "unchanged").length;
  process.stdout.write(`sync-data: done — ${updated} of ${rows.length} files changed.\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await syncData();
  } catch (error) {
    process.stderr.write(`sync-data: ERROR ${error.message}\n`);
    process.exitCode = 1;
  }
}
