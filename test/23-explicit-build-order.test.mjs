import test from "node:test";
import assert from "node:assert/strict";
import { runCli, plan, setup, readSet, BASE, ORDER, k, split, diskState, freshRepo, create } from "./helpers/changeset.mjs";

const KIDS = [k("reg-a"), k("reg-b", ["reg-a"])];
const BAD = [["base"], ["reg-b", "export"], ["reg-a"], ["final"]];

function refused(tmp, run, pattern) {
  const before = diskState(tmp);
  const res = run();
  assert.equal(res.status, 1, res.stdout + res.stderr);
  const error = JSON.parse(res.stdout).error;
  assert.match(error, pattern);
  assert.deepEqual(diskState(tmp), before);
  return error;
}

test("explicit reversed build order is refused by both split commands", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const fresh = freshRepo(t);
  const errors = [
    refused(tmp, () => split(tmp, "reports", KIDS, ["--add", "export"], { buildOrder: BAD }), /buildOrder/),
    refused(fresh, () => create(fresh, KIDS, { buildOrder: [["reg-b"], ["reg-a"]] }), /buildOrder/),
  ];
  for (const e of errors) {
    assert.match(e, /'reg-b'.*before 'reg-a'.*'reg-b' depends on 'reg-a'/);
    assert.match(e, /Reorder buildOrder/);
    assert.match(e, /omit buildOrder to order the new children automatically/);
    assert.match(e, /remove 'reg-a' from the dependsOn of 'reg-b'/);
    assert.match(e, /Nothing was changed/);
  }
});

test("partial build order is checked as the order that would be stored", (t) => {
  const tmp = setup(t, BASE, ORDER);
  refused(tmp, () => split(tmp, "reports", KIDS, [], { buildOrder: [["reg-b"]] }), /'reg-b'.*before 'reg-a'/);
  const fresh = freshRepo(t);
  refused(fresh, () => create(fresh, KIDS, { buildOrder: [["reg-b"]] }), /'reg-b'.*before 'reg-a'/);
});

test("explicit build order that agrees with dependencies is stored as given", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const given = [["base"], ["reg-a"], ["final"], ["reg-b"]];
  const res = split(tmp, "reports", KIDS, [], { buildOrder: given });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);

  const fresh = freshRepo(t);
  const initial = [["reg-a"], ["reg-b"]];
  assert.equal(create(fresh, KIDS, { buildOrder: initial }).status, 0);
  assert.deepEqual(readSet(fresh).json.buildOrder, initial);
});

test("explicit order check uses dependencies among the new children", (t) => {
  const tmp = setup(t, BASE, ORDER);
  const given = [["reg-a"], ["reg-b"], ["base"], ["final"]];
  const res = split(tmp, "reports", [k("reg-a", ["base"]), k("reg-b", ["reg-a", "base"])], [], { buildOrder: given });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);

  const fresh = freshRepo(t);
  assert.equal(create(fresh, [k("reg-a", ["big"]), k("reg-b", ["reg-a"])], { buildOrder: [["reg-a"], ["reg-b"]] }).status, 0);
});

test("cycle error takes precedence over a contradictory build order", (t) => {
  const cyclic = [k("reg-a", ["reg-b"]), k("reg-b", ["reg-a"])];
  const tmp = setup(t, BASE, ORDER);
  refused(tmp, () => split(tmp, "reports", cyclic, [], { buildOrder: [["base"], ["reg-b"], ["reg-a"], ["final"]] }), /dependency cycle/);
  refused(tmp, () => split(tmp, "reports", [k("reg-a", ["reg-a"]), k("reg-b")], [], { buildOrder: [["base"], ["reg-b"], ["reg-a"], ["final"]] }), /dependency cycle reg-a -> reg-a/);
  const fresh = freshRepo(t);
  refused(fresh, () => create(fresh, cyclic, { buildOrder: [["reg-b"], ["reg-a"]] }), /dependency cycle/);
});

test("build order together with reorder checks the build order that is stored", (t) => {
  const tmp = setup(t, BASE, ORDER);
  refused(tmp, () => split(tmp, "reports", KIDS, ["--reorder", "base,reg-a,reg-b,final"], { buildOrder: [["base"], ["reg-b"], ["reg-a"], ["final"]] }), /buildOrder puts 'reg-b'/);

  const given = [["base"], ["reg-a"], ["reg-b"], ["final"]];
  const res = split(tmp, "reports", KIDS, ["--reorder", "base,reg-b,reg-a,final"], { buildOrder: given });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);
});

test("create and update without a split keep their previous behavior", (t) => {
  const fresh = freshRepo(t);
  const reversed = [["reg-b"], ["reg-a"]];
  const res = runCli(["changeset", "create", "--repo", fresh, "--slug", "set", "--changes", "reg-a,reg-b", "--plan", plan(fresh, "plain.json", { children: KIDS, buildOrder: reversed }), "--json"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(fresh).json.buildOrder, reversed);

  const tmp = setup(t, BASE, ORDER);
  const given = [["final"], ["reports"], ["base"]];
  const up = runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--plan", plan(tmp, "up.json", { buildOrder: given }), "--json"]);
  assert.equal(up.status, 0, up.stdout + up.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);
});

test("an explicit parallel step cannot contain a new child and its dependency", (t) => {
  const tmp = setup(t, BASE, ORDER);
  for (const pair of [["reg-a", "reg-b"], ["reg-b", "reg-a"]]) {
    const e = refused(tmp, () => split(tmp, "reports", KIDS, [], { buildOrder: [["base"], pair, ["final"]] }), /same parallel step \(step 2\)/);
    assert.match(e, /'reg-b' and 'reg-a'.*'reg-b' depends on 'reg-a'/);
    assert.match(e, /move 'reg-b' to a later step than 'reg-a'/);
    assert.match(e, /omit buildOrder to order the new children automatically/);
    assert.match(e, /remove 'reg-a' from the dependsOn of 'reg-b'/);
    assert.match(e, /Nothing was changed\.$/);
  }
  refused(tmp, () => split(tmp, "reports", KIDS, ["--reorder", "base,reg-a,reg-b,final"], { buildOrder: [["base"], ["reg-a", "reg-b"], ["final"]] }), /same parallel step/);

  const fresh = freshRepo(t);
  refused(fresh, () => create(fresh, KIDS, { buildOrder: [["reg-a", "reg-b"]] }), /buildOrder puts 'reg-b' and 'reg-a' in the same parallel step \(step 1\)/);
});

test("three-way and transitive dependencies in a parallel step are refused", (t) => {
  const tmp = setup(t, BASE, ORDER);
  refused(tmp, () => split(tmp, "reports", [k("reg-a"), k("reg-b"), k("reg-c", ["reg-a"])], [], { buildOrder: [["base"], ["reg-a", "reg-b", "reg-c"], ["final"]] }), /'reg-c' and 'reg-a' in the same parallel step/);

  const chain = [k("reg-a"), k("reg-b", ["reg-a"]), k("reg-c", ["reg-b"])];
  refused(tmp, () => split(tmp, "reports", chain, [], { buildOrder: [["base"], ["reg-a", "reg-b", "reg-c"], ["final"]] }), /same parallel step/);
  const fresh = freshRepo(t);
  refused(fresh, () => create(fresh, chain, { buildOrder: [["reg-a", "reg-c"], ["reg-b"]] }), /buildOrder puts/);
  refused(fresh, () => create(fresh, chain, { buildOrder: [["reg-b"], ["reg-a", "reg-c"]] }), /buildOrder puts/);
});

test("parallel steps without a dependency between their new children remain allowed", (t) => {
  const tmp = setup(t, [...BASE, k("billing")], [["base"], ["billing", "reports"], ["final"]]);
  const given = [["base"], ["billing", "reg-a", "reg-c"], ["reg-b"], ["final"]];
  const res = split(tmp, "reports", [k("reg-a", ["billing"]), k("reg-b", ["reg-a"]), k("reg-c")], [], { buildOrder: given });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, given);

  const fresh = freshRepo(t);
  const initial = [["reg-a", "reg-c"]];
  assert.equal(create(fresh, [k("reg-a"), k("reg-c")], { buildOrder: initial }).status, 0);
  assert.deepEqual(readSet(fresh).json.buildOrder, initial);
});

test("cycle in a shared parallel step is reported first", (t) => {
  const cyclic = [k("reg-a", ["reg-b"]), k("reg-b", ["reg-a"])];
  const tmp = setup(t, BASE, ORDER);
  refused(tmp, () => split(tmp, "reports", cyclic, [], { buildOrder: [["base"], ["reg-a", "reg-b"], ["final"]] }), /dependency cycle/);
  refused(tmp, () => split(tmp, "reports", cyclic, ["--reorder", "base,reg-a,reg-b,final"]), /dependency cycle/);
  const fresh = freshRepo(t);
  refused(fresh, () => create(fresh, cyclic, { buildOrder: [["reg-a", "reg-b"]] }), /dependency cycle/);
});

test("split with reorder separates dependent new children", (t) => {
  const tmp = setup(t, [...BASE, k("billing")], [["base"], ["billing", "reports"], ["final"]]);
  const res = split(tmp, "reports", KIDS, ["--reorder", "base,billing,reg-a,reg-b,final"]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(readSet(tmp).json.buildOrder, [["base"], ["billing", "reg-a"], ["reg-b"], ["final"]]);
});
