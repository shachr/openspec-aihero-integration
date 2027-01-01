import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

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
const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

function plan(tmp, name, data) {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, JSON.stringify(data));
  return p;
}

function setup(t, children, buildOrder) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-21-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  git(tmp, "init", "-q");
  git(tmp, "config", "user.name", "Test");
  git(tmp, "config", "user.email", "test@example.com");
  const orig = path.join(tmp, "openspec", "changes", "big");
  fs.mkdirSync(orig, { recursive: true });
  fs.writeFileSync(path.join(orig, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(orig, "proposal.md"), "# Proposal\n");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "init");
  const ids = children.map((c) => c.change);
  const res = runCli(["changeset", "create", "--repo", tmp, "--slug", "set", "--changes", ids.join(","), "--replace-change", "big", "--plan", plan(tmp, "plan0.json", { children, buildOrder: buildOrder || ids.map((id) => [id]) })]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  return tmp;
}

const LISTS = [
  { change: "todo-lists", responsibility: "Named lists of todos", dependsOn: [] },
  { change: "todo-list-sharing", responsibility: "Share a list with another person for reading", dependsOn: ["todo-lists"] },
];
const SPLIT_LISTS = { children: [
  { change: "todo-list-management", responsibility: "Create named lists", dependsOn: [] },
  { change: "todo-move", responsibility: "Move a todo between lists", dependsOn: [] },
] };

function readSet(tmp) {
  const dir = path.join(tmp, "openspec", "changesets", "set");
  return { json: JSON.parse(fs.readFileSync(path.join(dir, "changeset.json"), "utf8")), readme: fs.readFileSync(path.join(dir, "README.md"), "utf8") };
}
function child(json, id) { return json.children.find((c) => c.change === id); }
function snapshot(tmp) {
  return {
    json: fs.readFileSync(path.join(tmp, "openspec", "changesets", "set", "changeset.json"), "utf8"),
    readme: fs.readFileSync(path.join(tmp, "openspec", "changesets", "set", "README.md"), "utf8"),
    head: git(tmp, "rev-parse", "HEAD").trim(),
    status: git(tmp, "status", "--short").split("\n").filter((l) => l && !l.includes(".json")).join("\n"),
  };
}

test("nested split keeps a sibling's responsibility", (t) => {
  const tmp = setup(t, LISTS, [["todo-lists"], ["todo-list-sharing"]]);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json, readme } = readSet(tmp);
  assert.equal(child(json, "todo-list-sharing").responsibility, "Share a list with another person for reading");
  assert.equal(child(json, "todo-list-management").responsibility, "Create named lists");
  assert.match(readme, /\| `todo-list-sharing` \| Share a list with another person for reading \|/);
  assert.doesNotMatch(readme, /\| — \|/);
});

test("plan can set a sibling's dependencies during a split", (t) => {
  const tmp = setup(t, LISTS);
  const p = { children: [...SPLIT_LISTS.children, { change: "todo-list-sharing", dependsOn: ["todo-move"] }] };
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", p), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json } = readSet(tmp);
  assert.deepEqual(child(json, "todo-list-sharing").dependsOn, ["todo-move"]);
  assert.equal(child(json, "todo-list-sharing").responsibility, "Share a list with another person for reading");
});

test("update with a plan listing one child keeps the other children's metadata", (t) => {
  const tmp = setup(t, LISTS);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--plan", plan(tmp, "p.json", { children: [{ change: "todo-lists", responsibility: "Lists and Inbox" }] }), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json } = readSet(tmp);
  assert.equal(child(json, "todo-lists").responsibility, "Lists and Inbox");
  assert.equal(child(json, "todo-list-sharing").responsibility, "Share a list with another person for reading");
  assert.deepEqual(child(json, "todo-list-sharing").dependsOn, ["todo-lists"]);
});

test("split then split a new child again, and split a sibling", (t) => {
  const tmp = setup(t, LISTS);
  assert.equal(runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS)]).status, 0);
  const again = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-list-management:list-create,list-rename", "--plan", plan(tmp, "p3.json", { children: [
    { change: "list-create", responsibility: "Create lists", dependsOn: [] },
    { change: "list-rename", responsibility: "Rename lists", dependsOn: ["list-create"] },
  ] }), "--json"]);
  assert.equal(again.status, 0, again.stdout + again.stderr);
  let { json } = readSet(tmp);
  assert.equal(child(json, "todo-move").responsibility, "Move a todo between lists");
  assert.equal(child(json, "todo-list-sharing").responsibility, "Share a list with another person for reading");
  assert.deepEqual(child(json, "list-rename").dependsOn, ["list-create"]);

  const sib = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-list-sharing:share-link,share-revoke", "--plan", plan(tmp, "p4.json", { children: [
    { change: "share-link", responsibility: "Share via link", dependsOn: [] },
    { change: "share-revoke", responsibility: "Revoke sharing", dependsOn: ["share-link"] },
  ] }), "--json"]);
  assert.equal(sib.status, 0, sib.stdout + sib.stderr);
  ({ json } = readSet(tmp));
  assert.equal(child(json, "todo-move").responsibility, "Move a todo between lists");
  assert.equal(child(json, "list-create").responsibility, "Create lists");
  assert.equal(child(json, "share-link").responsibility, "Share via link");
  assert.deepEqual(child(json, "share-link").dependsOn, []);
});

test("splitting a child in a parallel build step keeps the step and sibling metadata", (t) => {
  const tmp = setup(t, [
    { change: "auth", responsibility: "Auth", dependsOn: [] },
    { change: "billing", responsibility: "Billing", dependsOn: ["auth"] },
    { change: "notify", responsibility: "Notify", dependsOn: ["auth"] },
  ], [["auth"], ["billing", "notify"]]);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "notify:email,sms", "--plan", plan(tmp, "p.json", { children: [
    { change: "email", responsibility: "Email", dependsOn: [] },
    { change: "sms", responsibility: "SMS", dependsOn: [] },
  ] }), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json, readme } = readSet(tmp);
  assert.deepEqual(json.buildOrder, [["auth"], ["billing", "email", "sms"]]);
  assert.match(readme, /2\. `billing`, `email`, `sms` \(parallel\)/);
  assert.equal(child(json, "billing").responsibility, "Billing");
  assert.deepEqual(child(json, "billing").dependsOn, ["auth"]);
});

test("split combined with reorder or remove keeps remaining metadata", (t) => {
  const tmp = setup(t, [
    { change: "a", responsibility: "A", dependsOn: [] },
    { change: "b", responsibility: "B", dependsOn: ["a"] },
    { change: "c", responsibility: "C", dependsOn: ["b"] },
  ]);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "a:a1,a2", "--reorder", "b,a2,a1,c", "--plan", plan(tmp, "p.json", { children: [
    { change: "a1", responsibility: "A1", dependsOn: [] },
    { change: "a2", responsibility: "A2", dependsOn: [] },
  ] }), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  let { json } = readSet(tmp);
  assert.deepEqual(json.changes, ["b", "a2", "a1", "c"]);
  assert.equal(child(json, "c").responsibility, "C");

  const rm = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "c:c1,c2", "--remove", "b", "--plan", plan(tmp, "p2.json", { children: [
    { change: "c1", responsibility: "C1", dependsOn: [] },
    { change: "c2", responsibility: "C2", dependsOn: [] },
  ] }), "--json"]);
  assert.equal(rm.status, 0, rm.stdout + rm.stderr);
  ({ json } = readSet(tmp));
  assert.equal(child(json, "b"), undefined);
  assert.equal(child(json, "a1").responsibility, "A1");
  assert.equal(child(json, "c"), undefined);
  assert.equal(child(json, "c1").responsibility, "C1");
  assert.ok(!json.children.some((c) => c.dependsOn.includes("b")));
});

test("running the same split twice fails cleanly", (t) => {
  const tmp = setup(t, LISTS);
  const args = ["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS), "--json"];
  assert.equal(runCli(args).status, 0);
  const before = snapshot(tmp);
  const twice = runCli(args);
  assert.equal(twice.status, 1);
  assert.match(twice.stdout + twice.stderr, /not a member/);
  assert.deepEqual(snapshot(tmp), before);
});

test("a failed split commit leaves nothing half-written", (t) => {
  const tmp = setup(t, LISTS);
  const hook = path.join(tmp, ".git", "hooks", "pre-commit");
  fs.writeFileSync(hook, "#!/bin/sh\nexit 1\n");
  fs.chmodSync(hook, 0o755);
  const before = snapshot(tmp);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS), "--json"]);
  assert.equal(res.status, 1);
  assert.deepEqual(snapshot(tmp), before);
  assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "todo-list-management")), false);
});


test("nested split remaps a sibling dependency to all new children", (t) => {
  const tmp = setup(t, LISTS, [["todo-lists"], ["todo-list-sharing"]]);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json, readme } = readSet(tmp);
  assert.deepEqual(child(json, "todo-list-sharing").dependsOn, ["todo-list-management", "todo-move"]);
  assert.match(readme, /\| `todo-list-sharing` \| Share a list with another person for reading \| `todo-list-management`, `todo-move` \|/);
});

test("splitting a new child again remaps dependencies on it", (t) => {
  const tmp = setup(t, LISTS);
  assert.equal(runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS)]).status, 0);
  const again = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-list-management:list-create,list-rename", "--plan", plan(tmp, "p3.json", { children: [
    { change: "list-create", responsibility: "Create lists", dependsOn: [] },
    { change: "list-rename", responsibility: "Rename lists", dependsOn: ["list-create"] },
  ] }), "--json"]);
  assert.equal(again.status, 0, again.stdout + again.stderr);
  const { json } = readSet(tmp);
  assert.deepEqual(child(json, "todo-list-sharing").dependsOn, ["list-create", "list-rename", "todo-move"]);
});

test("reorder keeps parallel build steps unless a build order is given", (t) => {
  const tmp = setup(t, [
    { change: "todo-move", responsibility: "Move", dependsOn: [] },
    { change: "todo-list-management", responsibility: "Lists", dependsOn: [] },
    { change: "share-link", responsibility: "Share", dependsOn: [] },
    { change: "share-revoke", responsibility: "Revoke", dependsOn: ["share-link"] },
  ], [["todo-move"], ["todo-list-management", "share-link"], ["share-revoke"]]);
  const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--reorder", "share-revoke,share-link,todo-list-management,todo-move", "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  let { json, readme } = readSet(tmp);
  assert.deepEqual(json.buildOrder, [["share-revoke"], ["share-link", "todo-list-management"], ["todo-move"]]);
  assert.match(readme, /2\. `share-link`, `todo-list-management` \(parallel\)/);
  assert.equal(child(json, "share-revoke").responsibility, "Revoke");

  const given = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--reorder", "todo-move,todo-list-management,share-link,share-revoke", "--plan", plan(tmp, "bo.json", { buildOrder: [["todo-move", "todo-list-management", "share-link", "share-revoke"]] }), "--json"]);
  assert.equal(given.status, 0, given.stdout + given.stderr);
  ({ json } = readSet(tmp));
  assert.deepEqual(json.buildOrder, [["todo-move", "todo-list-management", "share-link", "share-revoke"]]);
});

test("invalid split input is refused before anything changes", (t) => {
  const tmp = setup(t, LISTS);
  const before = snapshot(tmp);
  const p = plan(tmp, "ok.json", SPLIT_LISTS);
  const cases = [
    [["--split", "todo-lists:a/b,c", "--plan", p], /invalid or repeated change id 'a\/b'/],
    [["--split", "todo-lists:a,,b", "--plan", p], /invalid or repeated change id ''/],
    [["--split", "todo-lists:a,a", "--plan", p], /'a' \(repeated\)/],
    [["--split", "todo-lists:todo-list-sharing,todo-move", "--plan", plan(tmp, "dup.json", { children: [{ change: "todo-list-sharing", responsibility: "Share" }, { change: "todo-move", responsibility: "Move" }] })], /'todo-list-sharing' is already a member/],
    [["--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "ghost.json", { children: [...SPLIT_LISTS.children, { change: "ghost", responsibility: "G" }] })], /unknown child 'ghost'/],
  ];
  for (const [args, re] of cases) {
    const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", ...args, "--json"]);
    assert.equal(res.status, 1, args.join(" "));
    assert.match(res.stdout + res.stderr, re, args.join(" "));
    assert.deepEqual(snapshot(tmp), before, args.join(" "));
  }
});

test("finalize-split and check-split follow children that were split again", (t) => {
  const tmp = setup(t, LISTS);
  const lists = path.join(tmp, "openspec", "changes", "todo-lists");
  fs.writeFileSync(path.join(lists, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nRound 1.\n");
  git(tmp, "add", "-A");
  git(tmp, "commit", "-q", "-m", "grill lists");
  assert.equal(runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-lists:todo-list-management,todo-move", "--plan", plan(tmp, "p2.json", SPLIT_LISTS)]).status, 0);
  assert.equal(fs.existsSync(lists), true);
  assert.equal(runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", "todo-list-management:list-create,list-rename", "--plan", plan(tmp, "p3.json", { children: [
    { change: "list-create", responsibility: "Create lists" },
    { change: "list-rename", responsibility: "Rename lists" },
  ] })]).status, 0);
  for (const id of ["list-create", "todo-move"]) fs.writeFileSync(path.join(tmp, "openspec", "changes", id, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nSettled.\n");
  const fin = runCli(["changeset", "finalize-split", "--repo", tmp, "--original", "todo-lists", "--json"]);
  assert.equal(fin.status, 0, fin.stdout + fin.stderr);
  assert.deepEqual(JSON.parse(fin.stdout).children, ["list-create", "list-rename", "todo-move"]);
  assert.equal(fs.existsSync(lists), false);
  const before = snapshot(tmp);
  const chk = runCli(["changeset", "check-split", "--repo", tmp, "--original", "todo-lists", "--children", "todo-list-management,todo-move", "--json"]);
  assert.equal(chk.status, 0, chk.stdout + chk.stderr);
  assert.deepEqual(snapshot(tmp), before);
});
