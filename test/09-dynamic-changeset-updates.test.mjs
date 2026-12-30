import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_BIN = path.join(REPO_ROOT, "bin", "openspec-aihero.mjs");

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("changeset update supports add, split, remove, reorder with x-change-set sync and blocks edits after archive", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-"));
  try {
    assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "dyn", "--changes", "a,b"]).status, 0);

    const upd = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "c", "--split", "b:b1,b2", "--remove", "a", "--reorder", "c,b2,b1", "--json"]);
    assert.equal(upd.status, 0, upd.stderr);
    const updated = JSON.parse(upd.stdout);
    assert.deepEqual(updated.changes, ["c", "b2", "b1"]);
    assert.equal("status" in updated, false);
    assert.doesNotMatch(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "README.md"), "utf8"), /status/i);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8"))).sort(), ["changes", "created", "slug", "title"]);

    assert.match(fs.readFileSync(path.join(tmp, "openspec", "changes", "b1", ".openspec.yaml"), "utf8"), /^x-change-set: dyn$/m);
    assert.doesNotMatch(fs.readFileSync(path.join(tmp, "openspec", "changes", "a", ".openspec.yaml"), "utf8"), /^x-change-set:/m);
    assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "b")), false);
    assert.equal(updated.removedSplitSource, "b");

    // Move to archive and verify edits are rejected
    fs.mkdirSync(path.join(tmp, "openspec", "changesets", "archive"), { recursive: true });
    fs.renameSync(path.join(tmp, "openspec", "changesets", "dyn"), path.join(tmp, "openspec", "changesets", "archive", "dyn"));
    const blocked = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "late", "--json"]);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stdout, /already archived/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("split removes proposal-only source stubs and preserves sources with further artifacts", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-split-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "dyn", "--changes", "stub,full"]).status, 0);
  const stub = path.join(tmp, "openspec", "changes", "stub");
  const full = path.join(tmp, "openspec", "changes", "full");
  fs.writeFileSync(path.join(stub, "proposal.md"), "# Proposal\n");
  fs.writeFileSync(path.join(full, "grilling-context.md"), "# Decisions to preserve\n");

  const removed = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "stub:s1,s2", "--json"]);
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal(fs.existsSync(stub), false);
  assert.equal(JSON.parse(removed.stdout).removedSplitSource, "stub");

  const kept = spawnSync(process.execPath, [CLI_BIN, "changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "full:f1,f2"], { encoding: "utf8" });
  assert.equal(kept.status, 0, kept.stderr);
  assert.equal(fs.readFileSync(path.join(full, "grilling-context.md"), "utf8"), "# Decisions to preserve\n");
  assert.equal(JSON.parse(kept.stdout).retainedSplitSource, "full");
  assert.match(kept.stderr, /WARNING: Retained openspec\/changes\/full/);
  assert.match(kept.stderr, /f1, f2/);

  assert.equal(runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "later"]).status, 0);
  const failed = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "later:l1,l2", "--reorder", "missing", "--json"]);
  assert.equal(failed.status, 1);
  assert.ok(fs.existsSync(path.join(tmp, "openspec", "changes", "later")));
});
