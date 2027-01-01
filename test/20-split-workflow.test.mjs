import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "openspec-aihero.mjs");

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

function git(cwd, ...args) {
  return execFileSync(
    "git",
    ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  ).trim();
}

test("changeset README and changeset.json record Purpose, Out of scope, Children table, parallel Build order, and Split history", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-readme-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  git(tmp, "init", "-q");
  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  git(tmp, "config", "commit.gpgsign", "false");
  const orig = path.join(tmp, "openspec", "changes", "mega");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nMega change.\n");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "init");

  const planPath = path.join(tmp, "plan.json");
  fs.writeFileSync(planPath, JSON.stringify({
    purpose: "Deliver auth, billing, and notifications as independent changes.",
    outOfScope: "Mobile push notifications.",
    children: [
      { change: "auth", responsibility: "User authentication", dependsOn: [] },
      { change: "billing", responsibility: "Invoice lifecycle", dependsOn: ["auth"] },
      { change: "notify", responsibility: "Email alerts", dependsOn: ["auth"] },
    ],
    buildOrder: [["auth"], ["billing", "notify"]],
  }));

  const res = runCli([
    "changeset", "create", "--repo", tmp, "--slug", "platform",
    "--changes", "auth,billing,notify", "--replace-change", "mega",
    "--plan", planPath, "--json",
  ]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const body = JSON.parse(res.stdout);

  const readme = fs.readFileSync(path.join(tmp, "openspec", "changesets", "platform", "README.md"), "utf8");
  assert.match(readme, /## Purpose\n\nDeliver auth, billing, and notifications/);
  assert.match(readme, /## Out of scope\n\nMobile push notifications\./);
  assert.match(readme, /## Children/);
  assert.match(readme, /\| `auth` \| User authentication \| None \|/);
  assert.match(readme, /\| `billing` \| Invoice lifecycle \| `auth` \|/);
  assert.match(readme, /## Build order\n\n1\. `auth`\n2\. `billing`, `notify` \(parallel\)/);
  assert.match(readme, /## Split history/);
  assert.match(readme, new RegExp("\\| `mega` \\| `" + body.originCommit + "` \\| `auth`, `billing`, `notify` \\|"));
  assert.doesNotMatch(readme, /## Origins/);
  assert.doesNotMatch(readme, /shared decisions/i);

  const json = JSON.parse(fs.readFileSync(path.join(tmp, "openspec", "changesets", "platform", "changeset.json"), "utf8"));
  assert.equal(json.purpose, "Deliver auth, billing, and notifications as independent changes.");
  assert.equal(json.outOfScope, "Mobile push notifications.");
  assert.deepEqual(json.buildOrder, [["auth"], ["billing", "notify"]]);
  assert.equal(json.splitHistory.length, 1);
  assert.equal(json.splitHistory[0].change, "mega");
  assert.equal(json.splitHistory[0].commit, body.originCommit);
  assert.deepEqual(json.splitHistory[0].children, ["auth", "billing", "notify"]);

  // Parallel build order: once auth is done, both billing and notify are unblocked
  fs.mkdirSync(path.join(tmp, "openspec", "changes", "auth", "tickets"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "openspec", "changes", "auth", "tickets", "01-auth.md"), "# 01: Auth\n\n**Status:** done\n\n- [x] Done\n");
  assert.equal(runCli(["changeset", "check-order", "--repo", tmp, "--change", "billing"]).status, 0);
  assert.equal(runCli(["changeset", "check-order", "--repo", tmp, "--change", "notify"]).status, 0);
});

test("changeset check-split verifies every ADR, glossary term, and grilling context is assigned to exactly one child", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-alloc-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const orig = path.join(tmp, "openspec", "changes", "orig");
  fs.mkdirSync(path.join(orig, "adrs"), { recursive: true });
  fs.writeFileSync(path.join(orig, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nRound 1: decided auth and billing.\n");
  fs.writeFileSync(path.join(orig, "adrs", "use-jwt.md"), "# Use JWT\n");
  fs.writeFileSync(path.join(orig, "adrs", "use-stripe.md"), "# Use Stripe\n");
  fs.writeFileSync(path.join(orig, "glossary-delta.md"), "## ADDED Terms\n\n**Session**:\nAn authenticated user session.\n\n**Invoice**:\nA billing document.\n");

  const c1 = path.join(tmp, "openspec", "changes", "c1");
  const c2 = path.join(tmp, "openspec", "changes", "c2");
  fs.mkdirSync(path.join(c1, "adrs"), { recursive: true });
  fs.mkdirSync(path.join(c2, "adrs"), { recursive: true });

  // Missing everything fails
  const failAll = runCli(["changeset", "check-split", "--repo", tmp, "--original", "orig", "--children", "c1,c2", "--json"]);
  assert.equal(failAll.status, 1);
  const errs = JSON.parse(failAll.stdout).errors;
  assert.ok(errs.some((e) => e.includes("adrs/use-jwt.md")));
  assert.ok(errs.some((e) => e.includes("adrs/use-stripe.md")));
  assert.ok(errs.some((e) => e.includes("Session")));
  assert.ok(errs.some((e) => e.includes("Invoice")));
  assert.ok(errs.some((e) => e.includes("grilling-context.md")));

  // Duplicate ADR fails
  fs.writeFileSync(path.join(c1, "adrs", "use-jwt.md"), "# Use JWT\n");
  fs.writeFileSync(path.join(c2, "adrs", "use-jwt.md"), "# Use JWT\n");
  fs.writeFileSync(path.join(c2, "adrs", "use-stripe.md"), "# Use Stripe\n");
  fs.writeFileSync(path.join(c1, "glossary-delta.md"), "## ADDED Terms\n\n**Session**:\nAn authenticated user session.\n");
  fs.writeFileSync(path.join(c2, "glossary-delta.md"), "## ADDED Terms\n\n**Invoice**:\nA billing document.\n");
  fs.writeFileSync(path.join(c1, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nSettled before split from orig: JWT.\n");
  const dup = runCli(["changeset", "check-split", "--repo", tmp, "--original", "orig", "--children", "c1,c2", "--json"]);
  assert.equal(dup.status, 1);
  assert.match(dup.stdout, /assigned to multiple children.*use-jwt\.md/);

  // Exact single-owner allocation passes
  fs.rmSync(path.join(c2, "adrs", "use-jwt.md"));
  const ok = runCli(["changeset", "check-split", "--repo", tmp, "--original", "orig", "--children", "c1,c2", "--json"]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});

test("proposal-end split with no grilling/ADRs/glossary passes check-split and nested splits stay flat", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-flat-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  git(tmp, "init", "-q");
  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  git(tmp, "config", "commit.gpgsign", "false");
  const orig = path.join(tmp, "openspec", "changes", "big");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nBig.\n");
  for (const id of ["part-a", "part-b"]) {
    fs.mkdirSync(path.join(tmp, "openspec", "changes", id), { recursive: true });
    fs.writeFileSync(path.join(tmp, "openspec", "changes", id, "proposal.md"), "# Proposal\n\n" + id + "\n");
  }
  assert.equal(runCli(["changeset", "check-split", "--repo", tmp, "--original", "big", "--children", "part-a,part-b"]).status, 0);

  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "init");

  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "suite", "--changes", "part-a,part-b", "--replace-change", "big"]).status, 0);

  // Attempting to create a nested change set from part-b is refused
  const nested = runCli(["changeset", "create", "--repo", tmp, "--slug", "inner", "--changes", "b1,b2", "--replace-change", "part-b", "--json"]);
  assert.equal(nested.status, 1);
  assert.match(nested.stdout, /Nested change sets are not allowed/);
  assert.match(nested.stdout, /changeset update --slug suite --split part-b:b1,b2/);

  // Flat split via update --split adds siblings to the same change set and appends to Split history
  const flat = runCli(["changeset", "update", "--repo", tmp, "--slug", "suite", "--split", "part-b:b1,b2", "--json"]);
  assert.equal(flat.status, 0, flat.stdout + flat.stderr);
  const json = JSON.parse(fs.readFileSync(path.join(tmp, "openspec", "changesets", "suite", "changeset.json"), "utf8"));
  assert.deepEqual(json.changes, ["part-a", "b1", "b2"]);
  assert.equal(json.splitHistory.length, 2);
  assert.equal(json.splitHistory[1].change, "part-b");
  assert.deepEqual(json.splitHistory[1].children, ["b1", "b2"]);
});

test("aihero proposal and grilling instructions describe the 7-step split workflow", () => {
  const doc = parse(fs.readFileSync(path.join(ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const prop = doc.artifacts.find((a) => a.id === "proposal").instruction;
  const grill = doc.artifacts.find((a) => a.id === "grilling").instruction;
  for (const phrase of ["Step 0", "Step 1", "Step 2", "Step 3", "Step 4", "Step 5", "Step 6", "check-split", "Never archive the original", "Nested splits are flat"]) {
    assert.ok(prop.includes(phrase), "proposal missing: " + phrase);
  }
  assert.match(grill, /7-step split workflow/);
  assert.match(grill, /check-split/);
});
