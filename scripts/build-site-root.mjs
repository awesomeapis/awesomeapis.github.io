#!/usr/bin/env node
// Legacy entry point. The only site root is now dist/, never the checkout.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkTrackedFiles } from "./publication.mjs";

checkTrackedFiles();
for (const script of ["generate-static-page.mjs", "verify-build.mjs"]) {
  execFileSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], {
    stdio: "inherit",
  });
}
