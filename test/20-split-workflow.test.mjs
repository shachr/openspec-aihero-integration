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


let planCounter = 0;
function planFor(ids) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-plan-"));
  const p = path.join(dir, "plan-" + (planCounter++) + ".json");
  fs.writeFileSync(p, JSON.stringify({ children: ids.map((id) => ({ change: id, responsibility: "Responsibility of " + id })) }));
  return p;
}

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

  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "suite", "--changes", "part-a,part-b", "--replace-change", "big", "--plan", planFor(["part-a", "part-b"])]).status, 0);

  // Attempting to create a nested change set from part-b is refused
  const nested = runCli(["changeset", "create", "--repo", tmp, "--slug", "inner", "--changes", "b1,b2", "--replace-change", "part-b", "--json", "--plan", planFor(["b1", "b2"])]);
  assert.equal(nested.status, 1);
  assert.match(nested.stdout, /Nested change sets are not allowed/);
  assert.match(nested.stdout, /changeset update --slug suite --split part-b:b1,b2/);

  // Flat split via update --split adds siblings to the same change set and appends to Split history
  const flat = runCli(["changeset", "update", "--repo", tmp, "--slug", "suite", "--split", "part-b:b1,b2", "--json", "--plan", planFor(["b1", "b2"])]);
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

test("Step 4 tells the agent to write each child's proposal because the split creates none", (t) => {
  const doc = parse(fs.readFileSync(path.join(ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const prop = doc.artifacts.find((a) => a.id === "proposal").instruction.replaceAll("`", "");
  assert.ok(prop.includes("Write each child a vanilla proposal narrowed to its slice (the command does not create proposal.md)."));
  assert.ok(!prop.includes("Each child gets a vanilla proposal"));

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-29-child-proposal-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  initRepo(tmp);
  const orig = path.join(tmp, "openspec", "changes", "big");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n\nBig.\n");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "proposal-end original");

  const created = runCli(["changeset", "create", "--repo", tmp, "--slug", "suite", "--changes", "part-a,part-b", "--replace-change", "big", "--plan", planFor(["part-a", "part-b"])]);
  assert.equal(created.status, 0, created.stdout + created.stderr);
  for (const id of ["part-a", "part-b"]) {
    const dir = path.join(tmp, "openspec", "changes", id);
    assert.deepEqual(fs.readdirSync(dir), [".openspec.yaml"]);
  }
});

function initRepo(tmp) {
  git(tmp, "init", "-q");
  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  git(tmp, "config", "commit.gpgsign", "false");
}

function writeChange(tmp, id, files) {
  const dir = path.join(tmp, "openspec", "changes", id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n" + id + "\n");
  for (const [rel, text] of Object.entries(files || {})) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const GRILLED = {
  "grilling-context.md": "# Grilling Context\n\n## Session log\n\nRound 1: lists and sharing.\n",
  "adrs/share-one-list.md": "# Share one list\n",
  "glossary-delta.md": "## ADDED Terms\n\n**List**:\nA named group of todos.\n",
};

test("splitting a grilled change keeps the original until check-split passes, then finalize-split deletes it", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-retain-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  initRepo(tmp);
  const orig = writeChange(tmp, "lists-sharing", GRILLED);
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "grilled original");

  const created = runCli(["changeset", "create", "--repo", tmp, "--slug", "lists", "--changes", "todo-lists,todo-list-sharing", "--replace-change", "lists-sharing", "--plan", planFor(["todo-lists", "todo-list-sharing"]), "--json"]);
  assert.equal(created.status, 0, created.stdout + created.stderr);
  const body = JSON.parse(created.stdout);
  assert.equal(body.removedOriginal, false);
  assert.equal(body.retainedOriginal, "lists-sharing");
  assert.match(body.nextStep, /finalize-split --original lists-sharing/);
  assert.equal(fs.existsSync(path.join(orig, "grilling-context.md")), true);
  assert.equal(fs.existsSync(path.join(orig, "adrs", "share-one-list.md")), true);
  assert.match(fs.readFileSync(path.join(tmp, "openspec", "changes", "todo-lists", ".openspec.yaml"), "utf8"), /^x-change-set: lists$/m);

  // check-split without --commit reads the retained original and reports the gaps
  const before = runCli(["changeset", "check-split", "--repo", tmp, "--original", "lists-sharing", "--children", "todo-lists,todo-list-sharing", "--json"]);
  assert.equal(before.status, 1);
  assert.match(before.stdout, /Unassigned ADR/);

  // finalize refuses while allocation is incomplete and keeps the original
  const early = runCli(["changeset", "finalize-split", "--repo", tmp, "--original", "lists-sharing", "--json"]);
  assert.equal(early.status, 1);
  assert.match(early.stdout, /check-split failed/);
  assert.equal(fs.existsSync(orig), true);

  // Move the items into the children
  const lists = path.join(tmp, "openspec", "changes", "todo-lists");
  const sharing = path.join(tmp, "openspec", "changes", "todo-list-sharing");
  fs.writeFileSync(path.join(lists, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nSettled before split: lists.\n");
  fs.writeFileSync(path.join(lists, "glossary-delta.md"), "## ADDED Terms\n\n**List**:\nA named group of todos.\n");
  fs.mkdirSync(path.join(sharing, "adrs"), { recursive: true });
  fs.writeFileSync(path.join(sharing, "adrs", "share-one-list.md"), "# Share one list\n");
  fs.writeFileSync(path.join(sharing, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nSettled before split: sharing.\n");

  const fin = runCli(["changeset", "finalize-split", "--repo", tmp, "--original", "lists-sharing", "--json"]);
  assert.equal(fin.status, 0, fin.stdout + fin.stderr);
  const finBody = JSON.parse(fin.stdout);
  assert.equal(finBody.removedOriginal, true);
  assert.deepEqual(finBody.children, ["todo-lists", "todo-list-sharing"]);
  assert.equal(fs.existsSync(orig), false);
  assert.equal(git(tmp, "log", "-1", "--format=%s").trim(), "changeset(lists): finalize split of lists-sharing");

  // After deletion, check-split without --commit uses the pre-split commit from Split history
  const after = runCli(["changeset", "check-split", "--repo", tmp, "--original", "lists-sharing", "--children", "todo-lists,todo-list-sharing", "--json"]);
  assert.equal(after.status, 0, after.stdout + after.stderr);
  const afterBody = JSON.parse(after.stdout);
  assert.equal(afterBody.commit, body.originCommit);
  assert.match(afterBody.commitSource, /split history/);
});

test("update --split keeps a grilled member until finalize-split, and a proposal-only original is still deleted right away", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-nested-retain-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  initRepo(tmp);
  writeChange(tmp, "big", {});
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "init");
  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "suite", "--changes", "part-a,part-b", "--replace-change", "big", "--plan", planFor(["part-a", "part-b"])]).status, 0);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "big")), false, "proposal-only original deleted immediately");

  const partB = path.join(tmp, "openspec", "changes", "part-b");
  fs.writeFileSync(path.join(partB, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nRound 1.\n");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "grill part-b");
  const split = runCli(["changeset", "update", "--repo", tmp, "--slug", "suite", "--split", "part-b:b1,b2", "--plan", planFor(["b1", "b2"]), "--json"]);
  assert.equal(split.status, 0, split.stdout + split.stderr);
  assert.equal(JSON.parse(split.stdout).retainedSplitSource, "part-b");
  assert.equal(fs.existsSync(path.join(partB, "grilling-context.md")), true);

  for (const id of ["b1", "b2"]) {
    fs.writeFileSync(path.join(tmp, "openspec", "changes", id, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nSettled before split.\n");
  }
  const fin = runCli(["changeset", "finalize-split", "--repo", tmp, "--original", "part-b", "--json"]);
  assert.equal(fin.status, 0, fin.stdout + fin.stderr);
  assert.equal(fs.existsSync(partB), false);
  const again = runCli(["changeset", "check-split", "--repo", tmp, "--original", "part-b", "--children", "b1,b2", "--json"]);
  assert.equal(again.status, 0, again.stdout + again.stderr);
});

test("split input without a responsibility for every child fails clearly and changes nothing", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-20-resp-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  initRepo(tmp);
  writeChange(tmp, "mega", {});
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "init");
  const head = git(tmp, "rev-parse", "HEAD").trim();

  const none = runCli(["changeset", "create", "--repo", tmp, "--slug", "platform", "--changes", "auth,billing", "--replace-change", "mega", "--json"]);
  assert.equal(none.status, 1);
  assert.match(none.stdout, /Missing responsibility for split children 'auth', 'billing'/);

  const partial = path.join(tmp, "partial-plan.json");
  fs.writeFileSync(partial, JSON.stringify({ children: [{ change: "auth", responsibility: "Sign-in" }, { change: "billing", responsibility: "  " }] }));
  const part = runCli(["changeset", "create", "--repo", tmp, "--slug", "platform", "--changes", "auth,billing", "--replace-change", "mega", "--plan", partial, "--json"]);
  assert.equal(part.status, 1);
  assert.match(part.stdout, /Missing responsibility for split child 'billing'/);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changesets", "platform")), false);
  assert.equal(git(tmp, "rev-parse", "HEAD").trim(), head);

  assert.equal(runCli(["changeset", "create", "--repo", tmp, "--slug", "platform", "--changes", "auth,billing", "--replace-change", "mega", "--plan", planFor(["auth", "billing"])]).status, 0);
  const readme = fs.readFileSync(path.join(tmp, "openspec", "changesets", "platform", "README.md"), "utf8");
  assert.match(readme, /\| `auth` \| Responsibility of auth \|/);
  assert.doesNotMatch(readme, /\| — \|/);

  const splitNoResp = runCli(["changeset", "update", "--repo", tmp, "--slug", "platform", "--split", "billing:invoices,payments", "--json"]);
  assert.equal(splitNoResp.status, 1);
  assert.match(splitNoResp.stdout + splitNoResp.stderr, /Missing responsibility for split children 'invoices', 'payments'/);
});
