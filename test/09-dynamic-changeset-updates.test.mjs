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

let planCounter = 0;
function planFor(ids) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-plan-"));
  const p = path.join(dir, "plan-" + (planCounter++) + ".json");
  fs.writeFileSync(p, JSON.stringify({ children: ids.map((id) => ({ change: id, responsibility: "Responsibility of " + id })) }));
  return p;
}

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

    const upd = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "c", "--split", "b:b1,b2", "--remove", "a", "--reorder", "c,b2,b1", "--json", "--plan", planFor(["b1", "b2"])]);
    assert.equal(upd.status, 0, upd.stderr);
    const updated = JSON.parse(upd.stdout);
    assert.deepEqual(updated.changes, ["c", "b2", "b1"]);
    assert.equal("status" in updated, false);
    assert.doesNotMatch(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "README.md"), "utf8"), /status/i);
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(tmp, "openspec", "changesets", "dyn", "changeset.json"), "utf8"))).sort(), ["buildOrder", "changes", "children", "created", "outOfScope", "purpose", "slug", "splitHistory", "title"]);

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

  const removed = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "stub:s1,s2", "--json", "--plan", planFor(["s1", "s2"])]);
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
  assert.match(readme, /## Split history/);
  assert.match(readme, new RegExp("`stub` \\| `" + body.originCommit + "`"));
  assert.match(git(tmp, "status", "--short"), /\?\? unrelated\.txt/);

  const kept = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "full:f1,f2", "--json", "--plan", planFor(["f1", "f2"])]);
  assert.equal(kept.status, 0, kept.stdout + kept.stderr);
  const fullBody = JSON.parse(kept.stdout);
  // full has grilling-context.md, so it is kept until finalize-split
  assert.equal(fs.existsSync(full), true);
  assert.equal(fullBody.retainedSplitSource, "full");
  assert.equal(fullBody.removedSplitSource, undefined);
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
  const out = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--split", "src:a1,a2", "--json", "--plan", planFor(["a1", "a2"])]);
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

  const badSplit = runCli(["changeset", "update", "--repo", tmp, "--slug", "dyn", "--add", "d", "--split", "missing:x1,x2", "--json", "--plan", planFor(["x1", "x2"])]);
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
  const created = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json", "--plan", planFor(["auth-s", "bill-s"])]);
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
  assert.match(readme, /## Split history/);
  assert.match(readme, new RegExp("`mega` \\| `" + body.originCommit + "`"));
});

test("replace-change fails clearly outside a git repository and keeps the original", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-replace-nogit-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n");
  const out = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "a,b", "--replace-change", "mega", "--json", "--plan", planFor(["a", "b"])]);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /not a git repository|git is unavailable/);
  assert.equal(fs.existsSync(path.join(orig, "proposal.md")), true);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changesets", "pay")), false);
});

function treeState(root) {
  const out = [];
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === ".git") continue;
      const r = rel ? rel + "/" + entry.name : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), r);
      else out.push(r + ":" + fs.readFileSync(path.join(dir, entry.name), "utf8"));
    }
  };
  walk(root, "");
  return out.join("\n");
}

function noIdentityEnv() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-noident-"));
  return {
    ...process.env,
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, "config"),
    GIT_CONFIG_GLOBAL: path.join(home, "gitconfig"),
    GIT_CONFIG_SYSTEM: path.join(home, "gitconfig-system"),
    GIT_AUTHOR_NAME: "",
    GIT_AUTHOR_EMAIL: "",
    GIT_COMMITTER_NAME: "",
    GIT_COMMITTER_EMAIL: "",
    EMAIL: "",
  };
}

function runCliEnv(args, env) {
  const r = spawnSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", env });
  return { status: r.status ?? 1, stdout: r.stdout || "", stderr: r.stderr || "" };
}

test("replace-change and split preflight git identity and roll back a failed commit", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-git-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nOriginal.\n");
  git(tmp, "init", "-q");
  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  git(tmp, "config", "commit.gpgsign", "false");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "initial");

  const before = treeState(tmp);
  const head = git(tmp, "rev-parse", "HEAD");
  git(tmp, "config", "--unset", "user.name");
  git(tmp, "config", "--unset", "user.email");
  const env = noIdentityEnv();
  const failed = runCliEnv(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json", "--plan", planFor(["auth-s", "bill-s"])], env);
  assert.equal(failed.status, 1, failed.stdout + failed.stderr);
  assert.match(failed.stdout + failed.stderr, /GIT_AUTHOR_IDENT|GIT_COMMITTER_IDENT|identity|cannot commit/);
  assert.equal(treeState(tmp), before);
  assert.equal(git(tmp, "rev-parse", "HEAD"), head);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changesets", "pay")), false);

  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  const retry = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json", "--plan", planFor(["auth-s", "bill-s"])]);
  assert.equal(retry.status, 0, retry.stdout + retry.stderr);

  const splitRoot = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-split-git-"));
  t.after(() => fs.rmSync(splitRoot, { recursive: true, force: true }));
  assert.equal(runCli(["changeset", "create", "--repo", splitRoot, "--slug", "dyn", "--changes", "stub,full"]).status, 0);
  initGit(splitRoot);
  const source = path.join(splitRoot, "openspec", "changes", "stub");
  fs.writeFileSync(path.join(source, "proposal.md"), "# Proposal\n\nStub.\n");
  git(splitRoot, "add", "-A");
  git(splitRoot, "commit", "-q", "-m", "stub");
  const splitBefore = treeState(splitRoot);
  git(splitRoot, "config", "--unset", "user.name");
  git(splitRoot, "config", "--unset", "user.email");
  const splitNoIdent = runCliEnv(["changeset", "update", "--repo", splitRoot, "--slug", "dyn", "--split", "stub:s1,s2", "--json", "--plan", planFor(["s1", "s2"])], noIdentityEnv());
  assert.equal(splitNoIdent.status, 1, splitNoIdent.stdout + splitNoIdent.stderr);
  assert.match(splitNoIdent.stdout + splitNoIdent.stderr, /GIT_AUTHOR_IDENT|GIT_COMMITTER_IDENT|cannot commit/);
  assert.equal(treeState(splitRoot), splitBefore);
  git(splitRoot, "config", "user.name", "Test");
  git(splitRoot, "config", "user.email", "test@example.com");
  const splitHead = git(splitRoot, "rev-parse", "HEAD");
  const hook = path.join(splitRoot, ".git", "hooks", "pre-commit");
  fs.writeFileSync(hook, "#!/bin/sh\necho hook refused commit >&2\nexit 1\n", { mode: 0o755 });
  const blocked = runCli(["changeset", "update", "--repo", splitRoot, "--slug", "dyn", "--split", "stub:s1,s2", "--json", "--plan", planFor(["s1", "s2"])]);
  assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
  assert.match(blocked.stdout + blocked.stderr, /hook refused commit|commit failed|Created files were removed/);
  assert.equal(treeState(splitRoot), splitBefore);
  assert.equal(git(splitRoot, "rev-parse", "HEAD"), splitHead);
  assert.equal(fs.existsSync(source), true);
  assert.equal(fs.existsSync(path.join(splitRoot, "openspec", "changes", "s1")), false);

  fs.rmSync(hook);
  const splitRetry = runCli(["changeset", "update", "--repo", splitRoot, "--slug", "dyn", "--split", "stub:s1,s2", "--json", "--plan", planFor(["s1", "s2"])]);
  assert.equal(splitRetry.status, 0, splitRetry.stdout + splitRetry.stderr);
  assert.equal(fs.existsSync(source), false);
});

test("replace-change rolls back when a pre-commit hook rejects the commit", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-09-hook-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nOriginal.\n");
  initGit(tmp);
  const before = treeState(tmp);
  const head = git(tmp, "rev-parse", "HEAD");
  const hook = path.join(tmp, ".git", "hooks", "pre-commit");
  fs.writeFileSync(hook, "#!/bin/sh\necho hook refused commit >&2\nexit 1\n", { mode: 0o755 });
  const failed = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json", "--plan", planFor(["auth-s", "bill-s"])]);
  assert.equal(failed.status, 1, failed.stdout + failed.stderr);
  assert.equal(treeState(tmp), before);
  assert.equal(git(tmp, "rev-parse", "HEAD"), head);
  fs.rmSync(hook);
  const retry = runCli(["changeset", "create", "--repo", tmp, "--slug", "pay", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--json", "--plan", planFor(["auth-s", "bill-s"])]);
  assert.equal(retry.status, 0, retry.stdout + retry.stderr);
});
