#!/usr/bin/env node
// Daily CI wrapper: build the static site from the freshly synced data and
// publish it at the REPO ROOT (the repo root is what GitHub Pages serves).
//
// Local builds keep working exactly as before:
//   node scripts/generate-static-page.mjs   # reads data/data.json, writes dist/
//
// This wrapper is only for the daily job:
//   1. runs the generator with SITE_DATA_FILE=data/data.json, so it
//      writes dist/ from the synced copy of the dataset;
//   2. copies every top-level dist/ entry to the repo root, deleting only the
//      previous build's copies of those same names.
//
// Nothing outside the generated artefact names is touched (scripts/, data/,
// .github/, NOTES.md, reference/, dist/ itself all stay). The verify script is
// run as a separate CI step against the root output.

import { cp, readdir, rm, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const distDirectory = path.join(projectRoot, "dist");
const dataFile = path.join(projectRoot, "data", "data.json");

// Never overwrite these even if a future generator emits a colliding entry.
const RESERVED = new Set([
  ".git", ".github", "dist", "data", "scripts", "reference", "node_modules", "repo-files",
]);

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(dataFile))) {
    throw new Error("data/data.json is missing — run `node scripts/sync-data.mjs` first");
  }

  process.stdout.write("build-site-root: generating dist/ from data/data.json\n");
  execFileSync(process.execPath, [path.join(scriptDirectory, "generate-static-page.mjs")], {
    cwd: projectRoot,
    stdio: "inherit",
    env: { ...process.env, SITE_DATA_FILE: path.relative(projectRoot, dataFile) },
  });

  const entries = await readdir(distDirectory, { withFileTypes: true });
  const copied = [];
  for (const entry of entries) {
    if (RESERVED.has(entry.name)) {
      throw new Error(`refusing to publish dist/${entry.name}: reserved path`);
    }
    const source = path.join(distDirectory, entry.name);
    const target = path.join(projectRoot, entry.name);
    await rm(target, { recursive: true, force: true });
    await cp(source, target, { recursive: true });
    copied.push(entry.name);
  }

  // Keep the historic public /data.json endpoint in sync with the actual build input.
  await cp(dataFile, path.join(projectRoot, "data.json"));
  copied.push("data.json");

  process.stdout.write(
    `build-site-root: published ${copied.length} top-level entries at the repo root: ${copied.sort().join(", ")}\n`,
  );
}

try {
  await main();
} catch (error) {
  process.stderr.write(`build-site-root: ERROR ${error.message}\n`);
  process.exitCode = 1;
}
