import { execFileSync } from "node:child_process";
import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

export function checkTrackedFiles(files = execFileSync("git", ["ls-files", "-z"], {
  cwd: root, encoding: "utf8",
}).split("\0")) {
  for (const file of files) {
    if (/(^|\/)(data|dist)(\/|$)|\.json[5l]?(\.|$)|\.ndjson(\.|$)|(^|\/)search-index\.js$/i.test(file)) {
      throw new Error(`Snapshot or build output in Git: ${file}`);
    }
  }
}

export async function ownerFiles() {
  const google = (await readdir(root)).filter(name => /^google[0-9a-f]+\.html$/.test(name));
  return ["BingSiteAuth.xml", "ByteDanceVerify.html", ...google];
}

// Compare the whole tree, including dotfiles, against the expected rendered routes.
export async function verifyArtifact(directory, expected) {
  const pending = new Set(expected);
  const directories = new Set([""]);
  for (const file of pending) {
    for (let dir = path.posix.dirname(file); dir !== "."; dir = path.posix.dirname(dir)) directories.add(dir);
  }
  async function walk(relative) {
    const current = path.join(directory, relative);
    const info = await lstat(current);
    if (info.isDirectory() && directories.has(relative)) {
      for (const name of await readdir(current)) await walk(relative ? `${relative}/${name}` : name);
      return;
    }
    if (!info.isFile() || info.nlink !== 1 || !pending.delete(relative)) {
      throw new Error(`Unexpected Pages entry: ${relative}`);
    }
    const text = await readFile(current, "utf8");
    if (/^\s*[\[{]/.test(text) || /"(?:sites|generatedAt|updatedDate|sourceUpdatedDate)"\s*:/.test(text)) {
      throw new Error(`Possible raw snapshot in ${relative}`);
    }
  }
  await walk("");
  if (pending.size) throw new Error(`Missing Pages files: ${[...pending].join(", ")}`);
}
