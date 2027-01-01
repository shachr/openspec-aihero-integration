import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLI = path.join(ROOT, "bin", "openspec-aihero.mjs");

export function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}
export const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

export function plan(tmp, name, data) {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, JSON.stringify(data));
  return p;
}

export function setup(t, children, buildOrder) {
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

export function readSet(tmp) {
  const dir = path.join(tmp, "openspec", "changesets", "set");
  return { json: JSON.parse(fs.readFileSync(path.join(dir, "changeset.json"), "utf8")), readme: fs.readFileSync(path.join(dir, "README.md"), "utf8") };
}
export function child(json, id) { return json.children.find((c) => c.change === id); }
export function snapshot(tmp) {
  return {
    json: fs.readFileSync(path.join(tmp, "openspec", "changesets", "set", "changeset.json"), "utf8"),
    readme: fs.readFileSync(path.join(tmp, "openspec", "changesets", "set", "README.md"), "utf8"),
    head: git(tmp, "rev-parse", "HEAD").trim(),
    status: git(tmp, "status", "--short").split("\n").filter((l) => l && !l.includes(".json")).join("\n"),
  };
}

export const BASE = [
  { change: "base", responsibility: "Base", dependsOn: [] },
  { change: "reports", responsibility: "Reports", dependsOn: ["base"] },
  { change: "final", responsibility: "Final", dependsOn: ["reports"] },
];
export const ORDER = [["base"], ["reports"], ["final"]];
export const k = (change, dependsOn) => dependsOn === undefined ? { change, responsibility: change } : { change, responsibility: change, dependsOn };

export function split(tmp, target, kids, extra = [], planExtra = {}) {
  const file = "plan-" + Math.random().toString(36).slice(2) + ".json";
  return runCli(["changeset", "update", "--repo", tmp, "--slug", "set", "--split", target + ":" + kids.map((c) => c.change).join(","), "--plan", plan(tmp, file, { children: kids, ...planExtra }), ...extra, "--json"]);
}
export function diskState(tmp) {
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

export function freshRepo(t) {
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

export function create(tmp, kids, extra = {}) {
  return runCli(["changeset", "create", "--repo", tmp, "--slug", "set", "--changes", kids.map((c) => c.change).join(","), "--replace-change", "big", "--plan", plan(tmp, "create.json", { children: kids, ...extra }), "--json"]);
}
