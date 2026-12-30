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


const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
function initGit(dir) {
  git(dir, "init", "-q");
  git(dir, "config", "user.name", "Test");
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "commit.gpgsign", "false");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "initial");
}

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
    initGit(tmp);

    const upd = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "c", "--split", "b:b1,b2", "--remove", "a", "--reorder", "c,b2,b1", "--json"]);
    assert.equal(upd.status, 0, upd.stderr);
    const updated = JSON.parse(upd.stdout);
    assert.deepEqual(updated.changes, ["c", "b2", "b1"]);
    assert.equal("status" in updated, false);
    assert.doesNotMatch(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "README.md"), "utf8"), /status/i);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8"))).sort(), ["changes", "created", "origins", "slug", "title"]);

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

test("split preserves the source in git history and records its origin", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-split-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "dyn", "--changes", "stub,full"]).status, 0);
  initGit(tmp);
  const stub = path.join(tmp, "openspec", "changes", "stub");
  const full = path.join(tmp, "openspec", "changes", "full");
  fs.writeFileSync(path.join(stub, "proposal.md"), "# Proposal\n\nOriginal stub proposal.\n");
  fs.writeFileSync(path.join(full, "proposal.md"), "# Proposal\n\nOriginal full proposal.\n");
  fs.writeFileSync(path.join(full, "grilling-context.md"), "# Decisions to preserve\n");
  fs.writeFileSync(path.join(tmp, "unrelated.txt"), "leave me\n");

  const removed = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "stub:s1,s2", "--json"]);
  assert.equal(removed.status, 0, removed.stdout + removed.stderr);
  const body = JSON.parse(removed.stdout);
  assert.equal(fs.existsSync(stub), false);
  assert.equal(body.removedSplitSource, "stub");
  assert.match(body.originCommit, /^[0-9a-f]{40}$/);
  const log = git(tmp, "log", "--format=%H %s", "-2").trim().split("\n");
  assert.equal(log[1].split(" ")[1] ? log[1].slice(41) : "", "changeset(dyn): preserve origin stub");
  assert.equal(log[0].slice(41), "changeset(dyn): split stub into s1, s2");
  assert.equal(log[1].slice(0, 40), body.originCommit);
  assert.equal(git(tmp, "show", body.originCommit + ":openspec/changes/stub/proposal.md"), "# Proposal\n\nOriginal stub proposal.\n");
  const readme = fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "README.md"), "utf8");
  assert.match(readme, new RegExp("openspec/changes/stub at commit " + body.originCommit));
  assert.match(readme, /Historical origin; not an active artifact/);
  assert.match(git(tmp, "status", "--short"), /\?\? unrelated\.txt/);

  const kept = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "full:f1,f2", "--json"]);
  assert.equal(kept.status, 0, kept.stdout + kept.stderr);
  const fullBody = JSON.parse(kept.stdout);
  assert.equal(fs.existsSync(full), false);
  assert.equal(git(tmp, "show", fullBody.originCommit + ":openspec/changes/full/proposal.md"), "# Proposal\n\nOriginal full proposal.\n");
  assert.equal(git(tmp, "show", fullBody.originCommit + ":openspec/changes/full/grilling-context.md"), "# Decisions to preserve\n");
  assert.equal(fs.readFileSync(path.join(tmp, "unrelated.txt"), "utf8"), "leave me\n");
  assert.match(git(tmp, "status", "--short"), /unrelated\.txt/);
});

test("split fails clearly outside a git repository", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-nogit-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "dyn", "--changes", "src,other"]).status, 0);
  fs.writeFileSync(path.join(tmp, "openspec", "changes", "src", "proposal.md"), "# Proposal\n");
  const out = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "src:a1,a2", "--json"]);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /not a git repository|git is unavailable/);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "src", "proposal.md")), true);
});

test("changeset update validates every operation before writing or committing", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-validate-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "dyn", "--changes", "a,b"]).status, 0);
  initGit(tmp);
  const beforeJson = fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8");
  const beforeHead = git(tmp, "rev-parse", "HEAD");
  const beforeStatus = git(tmp, "status", "--short");

  const badReorder = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "c", "--reorder", "missing", "--json"]);
  assert.equal(badReorder.status, 1);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "c")), false);
  assert.equal(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8"), beforeJson);

  const badSplit = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "d", "--split", "missing:x1,x2", "--json"]);
  assert.equal(badSplit.status, 1);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "d")), false);
  assert.equal(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8"), beforeJson);
  assert.equal(git(tmp, "rev-parse", "HEAD"), beforeHead);
  assert.equal(git(tmp, "status", "--short"), beforeStatus);
});

test("replace-change preserves the original in git history and records its origin", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-replace-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nOriginal mega proposal.\n");
  initGit(tmp);
  const created = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json"]);
  assert.equal(created.status, 0, created.stdout + created.stderr);
  const body = JSON.parse(created.stdout);
  assert.equal(body.removedOriginal, true);
  assert.equal(fs.existsSync(orig), false);
  assert.match(body.originCommit, /^[0-9a-f]{40}$/);
  const log = git(tmp, "log", "--format=%H %s", "-2").trim().split("\n");
  assert.equal(log[1].slice(41), "changeset(pay): preserve origin mega");
  assert.equal(log[0].slice(41), "changeset(pay): replace mega with auth-s, bill-s");
  assert.equal(log[1].slice(0, 40), body.originCommit);
  assert.equal(git(tmp, "show", body.originCommit + ":openspec/changes/mega/proposal.md"), "# Proposal\n\nOriginal mega proposal.\n");
  const readme = fs.readFileSync(path.join(tmp, "openspec", "changesets", "pay", "README.md"), "utf8");
  assert.match(readme, new RegExp("openspec/changes/mega at commit " + body.originCommit));
});

test("replace-change fails clearly outside a git repository and keeps the original", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-replace-nogit-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n");
  const out = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "a,b", "--replace-change", "mega", "--json"]);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /not a git repository|git is unavailable/);
  assert.equal(fs.existsSync(path.join(orig, "proposal.md")), true);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changesets", "pay")), false);
});
