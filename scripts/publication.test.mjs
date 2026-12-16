import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkTrackedFiles, verifyArtifact } from "./publication.mjs";
import { syncData } from "./sync-data.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
async function scratch(t) {
  const dir = await mkdtemp(path.join(root, ".publication-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("Git cannot track snapshots or built files", () => {
  checkTrackedFiles();
  for (const file of ["data.json", "data/export", "dist/index.html", "search-index.js", "raw.JSON.tmp", "old/relay.jsonl"]) {
    assert.throws(() => checkTrackedFiles([file]), /in Git/);
  }
});

test("artifact rejects extra, disguised, missing and linked files", async t => {
  const dir = await scratch(t);
  const home = path.join(dir, "index.html");
  const extra = path.join(dir, "data.json");
  const verify = () => verifyArtifact(dir, ["index.html"]);
  await assert.rejects(verify(), /Missing Pages/);
  await writeFile(home, "<html></html>");
  await verify();
  await writeFile(extra, "{}");
  await assert.rejects(verify(), /Unexpected Pages/);
  await rm(extra);
  await writeFile(home, 'export default {"sites":[]}');
  await assert.rejects(verify(), /snapshot/);
  await rm(home);
  await symlink(path.join(root, "README.md"), home);
  await assert.rejects(verify(), /Unexpected Pages/);
});

test("clean sync creates all six inputs and rejects root/dist targets and date regressions", async t => {
  const dir = await scratch(t);
  const out = path.join(dir, "data");
  const oldKey = process.env.EXPORT_DATA_API_KEY;
  t.after(() => {
    if (oldKey === undefined) delete process.env.EXPORT_DATA_API_KEY;
    else process.env.EXPORT_DATA_API_KEY = oldKey;
  });
  process.env.EXPORT_DATA_API_KEY = "test-key";
  const directory = {
    updatedDate: "2026-01-02", generatedAt: "2026-01-02T00:00:00Z",
    sites: [{ name: "Site", url: "https://example.org" }],
  };
  const request = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/relay-sites")) return Response.json(directory);
    assert.equal(options.headers.Authorization, undefined);
    const productKey = new URL(url).searchParams.get("product");
    if (productKey) return Response.json({ ok: true, productKey, plans: [{ planKey: "example" }] });
    if (url.endsWith("trends.json")) return Response.json({ schema: "intelligence-trends/1", batches: [{}], models: { example: {} } });
    return Response.json({ contract: "deng-quota-estimates/1", groups: [{}] });
  });
  for (const target of [root, path.join(root, "dist", "nested")]) {
    await assert.rejects(syncData(["--out-dir", target]), /must not be written/);
  }
  assert.equal(request.mock.callCount(), 0);
  await syncData(["--out-dir", out]);
  assert.equal((await readdir(out)).length, 6);
  directory.updatedDate = "2026-01-01";
  await assert.rejects(syncData(["--out-dir", out]), /older directory/);
  assert.equal(JSON.parse(await readFile(path.join(out, "data.json"))).updatedDate, "2026-01-02");
});
