import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runCli, git, plan, setup, readSet, child, snapshot } from "./helpers/changeset.mjs";


const BASE = [
  { change: "base", responsibility: "Base", dependsOn: [] },
  { change: "reports", responsibility: "Reports", dependsOn: ["base"] },
  { change: "final", responsibility: "Final", dependsOn: ["reports"] },
];
const ORDER = [["base"], ["reports"], ["final"]];
const k = (change, dependsOn) => dependsOn === undefined ? { change, responsibility: change } : { change, responsibility: change, dependsOn };

function split(tmp, target, kids, extra = [], planExtra = {}) {
  const file = "plan-" + Math.random().toString(36).slice(2) + ".json";
  return runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", target + ":" + kids.map((c) => c.change).join(","), "--plan", plan(tmp, file, { children: kids, ...planExtra }), ...extra, "--json"]);
}

test("splitting a non-member reports not a member before plan errors", (t) => {
  const tmp = setup(t, BASE, ORDER);
  assert.equal(split(tmp, "reports", [k("summary"), k("markdown")]).status, 0);
  const before = snapshot(tmp);
  const p = plan(tmp, "again.json", { children: [k("other-a"), k("other-b")] });
  const empty = plan(tmp, "empty.json", { children: [] });
  for (const extra of [
    ["--split", "reports:other-a,other-b", "--plan", p],
    ["--split", "reports:summary,markdown"],
    ["--split", "reports:summary,markdown", "--plan", empty],
    ["--split", "unknown:other-a,other-b", "--plan", p],
  ]) {
    const res = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", ...extra, "--json"]);
    assert.equal(res.status, 1, extra.join(" "));
    assert.match(res.stdout + res.stderr, /not a member/);
    assert.doesNotMatch(res.stdout + res.stderr, /unknown child|Missing responsibility/);
    assert.deepEqual(snapshot(tmp), before);
  }
});

test("membership check accounts for add and remove in the same update", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const before = snapshot(tmp);
  const removed = split(tmp, "reports", [k("summary"), k("markdown")], ["--remove", "reports"]);
  assert.equal(removed.status, 1);
  assert.match(removed.stdout + removed.stderr, /Cannot split 'reports': not a member/);
  assert.deepEqual(snapshot(tmp), before);

  const added = split(tmp, "extra", [k("extra-a"), k("extra-b")], ["--add", "extra"]);
  assert.equal(added.status, 0, added.stdout + added.stderr);
  assert.ok(readSet(tmp).json.changes.includes("extra-a"));
});

test("separator in a dependent split id is refused and changes nothing", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const before = snapshot(tmp);
  const res = split(tmp, "reports", [k("summary"), k("bad/markdown", ["summary"])]);
  assert.equal(res.status, 1);
  assert.match(res.stdout + res.stderr, /bad\/markdown/);
  assert.deepEqual(snapshot(tmp), before);
});

test("dependent new children are ordered in the original step's position", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const res = split(tmp, "reports", [k("markdown", ["summary"]), k("summary")]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { json, readme } = readSet(tmp);
  assert.deepEqual(json.buildOrder, [["base"], ["summary"], ["markdown"], ["final"]]);
  assert.match(readme, /1\. `base`\n2\. `summary`\n3\. `markdown`\n4\. `final`/);
  assert.equal(child(json, "final").responsibility, "Final");
  assert.deepEqual(child(json, "final").dependsOn, ["markdown", "summary"]);

  const later = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--purpose", "Updated purpose", "--json"]);
  assert.equal(later.status, 0, later.stdout + later.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, json.buildOrder);
});

test("new children without dependencies on each other stay parallel", (t) => {
  for (const kids of [
    [k("summary"), k("markdown")],
    [k("summary", []), k("markdown", [])],
    [k("summary", ["base"]), k("markdown", ["base"])],
  ]) {
    const tmp = setup(t, BASE, ORDER);
    const res = split(tmp, "reports", kids);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    const { json, readme } = readSet(tmp);
    assert.deepEqual(json.buildOrder, [["base"], ["summary", "markdown"], ["final"]]);
    assert.match(readme, /`summary`, `markdown` \(parallel\)/);
    assert.deepEqual(child(json, "summary").dependsOn, kids[0].dependsOn || []);
  }
});

test("independent, chained, and diamond children are grouped by dependency level", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const res = split(tmp, "reports", [k("top", ["left", "right", "base"]), k("left", ["core"]), k("core"), k("right", ["core"])]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, [["base"], ["core"], ["left", "right"], ["top"], ["final"]]);
  assert.deepEqual(child(readSet(tmp).json, "top").dependsOn, ["left", "right", "base"]);

  const nested = split(tmp, "top", [k("top-b", ["top-a"]), k("top-a"), k("top-c")]);
  assert.equal(nested.status, 0, nested.stdout + nested.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, [["base"], ["core"], ["left", "right"], ["top-a", "top-c"], ["top-b"], ["final"]]);
  assert.equal(child(readSet(tmp).json, "core").responsibility, "core");
});

test("explicit build order is used as given for dependent new children", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const given = [["base"], ["markdown", "summary"], ["final"]];
  const res = split(tmp, "reports", [k("markdown", ["summary"]), k("summary")], [], { buildOrder: given });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);
});

test("a failed commit of an ordered split restores the previous build order", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const hook = path.join(tmp, ".git", "hooks", "pre-commit");
  fs.writeFileSync(hook, "#!/bin/sh\nexit 1\n");
  fs.chmodSync(hook, 0o755);
  const before = snapshot(tmp);
  const res = split(tmp, "reports", [k("markdown", ["summary"]), k("summary")]);
  assert.equal(res.status, 1);
  assert.deepEqual(snapshot(tmp), before);
  assert.deepEqual(readSet(tmp).json.buildOrder, ORDER);
});

test("removing the other member of a parallel step lets the split order its children", (t) => {
  const tmp = setup(t, [...BASE, { change: "old", responsibility: "Old", dependsOn: [] }], [["base"], ["reports", "old"], ["final"]]);
  const res = split(tmp, "reports", [k("markdown", ["summary"]), k("summary")], ["--remove", "old"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, [["base"], ["summary"], ["markdown"], ["final"]]);
});

function diskState(tmp) {
  const out = { head: git(tmp, "rev-parse", "HEAD").trim(), files: {} };
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else out.files[path.relative(tmp, f)] = fs.readFileSync(f, "utf8");
    }
  };
  walk(path.join(tmp, "openspec"));
  return out;
}

function freshRepo(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-22-"));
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
  return tmp;
}

function create(tmp, kids, extra = {}) {
  return runCli(["changeset", "create", "--repo", tmp, "--slug", "set", "--changes", kids.map((c) => c.change).join(","), "--replace-change", "big", "--plan", plan(tmp, "create.json", { children: kids, ...extra }), "--json"]);
}

test("cycles among new children are refused and name only the cycle", (t) => {
  const cases = [
    [[k("summary", ["markdown"]), k("markdown", ["summary"])], ["summary", "markdown"]],
    [[k("a", ["b"]), k("b", ["c"]), k("c", ["a"])], ["a", "b", "c"]],
    [[k("summary", ["summary"]), k("markdown")], ["summary"]],
    [[k("end", ["a", "start"]), k("start"), k("a", ["b"]), k("b", ["a"])], ["a", "b"]],
  ];
  const tmp = setup(t, BASE, ORDER);
  const fresh = freshRepo(t);
  const before = diskState(tmp);
  const freshBefore = diskState(fresh);
  for (const [kids, names] of cases) {
    for (const res of [
      split(tmp, "reports", kids),
      split(tmp, "reports", kids, [], { buildOrder: [["base"], kids.map((c) => c.change), ["final"]] }),
      create(fresh, kids),
    ]) {
      assert.equal(res.status, 1, res.stdout + res.stderr);
      const error = JSON.parse(res.stdout).error;
      const match = error.match(/dependency cycle ([a-z0-9>, -]+) \(/);
      assert.ok(match, error);
      const cycle = match[1].split(" -> ");
      assert.equal(cycle[0], cycle[cycle.length - 1]);
      assert.deepEqual([...new Set(cycle)].sort(), [...names].sort());
      assert.match(error, /remove/);
      assert.match(error, /Nothing was changed/);
    }
    assert.deepEqual(diskState(tmp), before);
    assert.deepEqual(diskState(fresh), freshBefore);
  }
});

test("other members of a parallel step stay in the first ordered step", (t) => {
  for (const [step, expected] of [
    [["billing", "reports"], ["billing", "summary"]],
    [["reports", "billing"], ["summary", "billing"]],
  ]) {
    const tmp = setup(t, [...BASE, k("billing")], [["base"], step, ["final"]]);
    const res = split(tmp, "reports", [k("markdown", ["summary"]), k("summary")]);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    const order = [["base"], expected, ["markdown"], ["final"]];
    assert.deepEqual(readSet(tmp).json.buildOrder, order);
    assert.deepEqual(JSON.parse(res.stdout).buildOrder, order);
    assert.match(readSet(tmp).readme, /\(parallel\)/);
  }
});

test("split with reorder keeps dependent children in order or refuses", (t) => {
  const kids = [k("markdown", ["summary"]), k("summary")];
  for (const [reorder, expected] of [
    ["base,summary,markdown,final", [["base"], ["summary"], ["markdown"], ["final"]]],
    ["summary,markdown,base,final", [["summary"], ["markdown"], ["base"], ["final"]]],
    ["base,summary,final,markdown", [["base"], ["summary"], ["final"], ["markdown"]]],
  ]) {
    const tmp = setup(t, BASE, ORDER);
    const res = split(tmp, "reports", kids, ["--reorder", reorder]);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.deepEqual(readSet(tmp).json.buildOrder, expected);
  }
  const tmp = setup(t, BASE, ORDER);
  const before = diskState(tmp);
  const res = split(tmp, "reports", kids, ["--reorder", "base,markdown,summary,final"]);
  assert.equal(res.status, 1);
  assert.match(JSON.parse(res.stdout).error, /--reorder puts 'markdown' before 'summary', but 'markdown' depends on 'summary'/);
  assert.deepEqual(diskState(tmp), before);
});

test("initial split orders dependent children unless a build order is given", (t) => {
  const tmp = freshRepo(t);
  const res = create(tmp, [k("markdown", ["summary"]), k("summary", ["big"]), k("export")]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const order = [["summary", "export"], ["markdown"]];
  assert.deepEqual(readSet(tmp).json.buildOrder, order);
  assert.deepEqual(JSON.parse(res.stdout).buildOrder, order);
  assert.deepEqual(child(readSet(tmp).json, "summary").dependsOn, []);
  assert.match(readSet(tmp).readme, /\`summary\`, \`export\` \(parallel\)/);

  const independent = freshRepo(t);
  assert.equal(create(independent, [k("a"), k("b")]).status, 0);
  assert.deepEqual(readSet(independent).json.buildOrder, [["a"], ["b"]]);

  const explicit = freshRepo(t);
  const given = [["markdown", "summary"]];
  assert.equal(create(explicit, [k("markdown", ["summary"]), k("summary")], { buildOrder: given }).status, 0);
  assert.deepEqual(readSet(explicit).json.buildOrder, given);
});

test("failed commit of an initial ordered split restores the original", (t) => {
  const tmp = freshRepo(t);
  const hook = path.join(tmp, ".git", "hooks", "pre-commit");
  fs.writeFileSync(hook, "#!/bin/sh\nexit 1\n");
  fs.chmodSync(hook, 0o755);
  const before = diskState(tmp);
  const res = create(tmp, [k("markdown", ["summary"]), k("summary")]);
  assert.equal(res.status, 1);
  assert.deepEqual(diskState(tmp), before);
});

test("repeated split error explains which changes replaced the target", (t) => {
  const tmp = setup(t, BASE, ORDER);
  assert.equal(split(tmp, "reports", [k("summary"), k("markdown")]).status, 0);
  const res = split(tmp, "reports", [k("summary"), k("markdown")]);
  assert.equal(res.status, 1);
  const error = JSON.parse(res.stdout).error;
  assert.match(error, /Cannot split 'reports': not a member of 'set'/);
  assert.match(error, /already split into 'summary', 'markdown'/);
  assert.match(error, /openspec\/changesets\/set\/README\.md/);
});
