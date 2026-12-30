import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_BIN = path.join(REPO_ROOT, "bin", "openspec-aihero.mjs");
const OPENSPEC_BIN = path.join(REPO_ROOT, "node_modules", ".bin", "openspec");

function installOpenSpecWorkflows(home) {
  for (const base of [".claude/skills", ".agents/skills"]) {
    for (const d of ["openspec-propose","openspec-explore","openspec-apply-change","openspec-update-change","openspec-sync-specs","openspec-archive-change","openspec-verify-change"]) {
      const dir = path.join(home, base, d);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + d + "\n");
    }
  }
}

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const GRILLING = "# Grilling\n\n## API Shape & SLA\nGET /health 200 OK, p99 < 50ms.\n\n## Event Shape\nN/A — confirmed with user: none.\n\n## DB Schema & Rollout/Migration\nN/A — confirmed with user: stateless.\n";
const DELTA = "# Spec Delta\n\n## Purpose\nHealth.\n\n## ADDED Requirements\n\n### Requirement: Health\nThe system SHALL return 200.\n\n#### Scenario: Ok\n- **WHEN** called\n- **THEN** 200\n";

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("preset delivers all 3 auto lifecycle triggers and review-gate blocks until OpenSpec verify passes", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(xdg, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };

  try {
    git(target, "init", "-q");
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });

    const lc = execFileSync(OPENSPEC_BIN, ["lifecycle", "actions"], { cwd: target, encoding: "utf8" });
    assert.match(lc, /change\.apply\.completed/);
    assert.match(lc, /review-gate \(auto\)/);
    assert.match(lc, /change\.archive\.before/);
    assert.match(lc, /archive-promote \(auto\)/);
    assert.match(lc, /change\.archive\.completed/);
    assert.match(lc, /changeset-auto-archive \(auto\)/);

    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-x"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-x");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "spec.md"), "# Spec\n> Source: grilling-context.md\n");
    const tDir = path.join(cDir, "tickets");
    fs.mkdirSync(tDir, { recursive: true });
    const tk = (status, box) => "# 01: Health\n\n**Blocked by:** None (can start immediately)\n\n**Status:** " + status + "\n\n- [" + box + "] Health returns 200\n";
    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("in-progress", " "));

    const blocked = runCli(["review-gate", "--repo", target, "--change", "gate-x", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(blocked.status, 1);
    const bJson = JSON.parse(blocked.stdout);
    assert.equal(bJson.verdict, "BLOCKED");
    assert.equal(bJson.authority, "openspec-verify");
    assert.equal(bJson.aiheroInternalReview, "non-binding");

    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("done", "x"));
    const passed = runCli(["review-gate", "--repo", target, "--change", "gate-x", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(passed.status, 0, passed.stdout + passed.stderr);
    assert.equal(JSON.parse(passed.stdout).verdict, "PASSED");
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("review-gate blocks ticket Status/checkbox mismatches and ticket-update-rule violations", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-tickets-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target");
  for (const d of [home, xdg, target]) fs.mkdirSync(d, { recursive: true });
  installOpenSpecWorkflows(home);
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };
  try {
    git(target, "init", "-q");
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-y"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-y");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "spec.md"), "# Spec\n> Source: grilling-context.md\n");
    const tDir = path.join(cDir, "tickets");
    fs.mkdirSync(tDir);
    const tk = (status, box) => "# 01: Health\n\n**Blocked by:** None (can start immediately)\n\n**Status:** " + status + "\n\n- [" + box + "] Health returns 200\n";
    const gate = () => {
      const r = runCli(["review-gate", "--repo", target, "--change", "gate-y", "--openspec-bin", OPENSPEC_BIN, "--json"]);
      return { status: r.status, json: JSON.parse(r.stdout) };
    };
    const failed = (json, name) => json.checks.find((c) => c.name === name && !c.passed);

    // All boxes ticked but Status not done.
    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("ready-for-agent", "x"));
    let res = gate();
    assert.equal(res.status, 1);
    assert.ok(failed(res.json, "ticket-status-consistent"), JSON.stringify(res.json.checks));

    // Status done but box still open.
    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("done", " "));
    res = gate();
    assert.equal(res.status, 1);
    assert.ok(failed(res.json, "ticket-status-consistent"));

    // Consistent and complete.
    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("done", "x"));
    res = gate();
    assert.equal(res.status, 0, JSON.stringify(res.json.checks));

    // Commit, then start an update and edit the done ticket: review-gate runs check-tickets against HEAD and blocks.
    git(target, "add", "-A");
    git(target, "commit", "-q", "-m", "before update");
    const before = git(target, "rev-parse", "HEAD");
    execFileSync(process.execPath, [CLI_BIN, "update-regrill", "--repo", target, "--change", "gate-y", "--delta", "- **Q**: Change? **A**: Yes."], { env, stdio: "pipe" });
    fs.writeFileSync(path.join(cDir, "spec.md"), "# Spec\n> Source: grilling-context.md\n");
    fs.appendFileSync(path.join(tDir, "01-health.md"), "\nEdited after done.\n");
    res = gate();
    assert.equal(res.status, 1);
    assert.match(failed(res.json, "ticket-update-rules").detail, /was edited/);

    // Once committed, the earlier ref can still be checked explicitly.
    git(target, "add", "-A");
    git(target, "commit", "-q", "-m", "after update");
    const based = runCli(["review-gate", "--repo", target, "--change", "gate-y", "--base", before, "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(based.status, 1);
    assert.match(failed(JSON.parse(based.stdout), "ticket-update-rules").detail, /was edited/);

    fs.writeFileSync(path.join(tDir, "01-health.md"), tk("done", "x"));
    git(target, "add", "-A");
    git(target, "commit", "-q", "-m", "restore ticket");
    assert.equal(gate().status, 0);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
