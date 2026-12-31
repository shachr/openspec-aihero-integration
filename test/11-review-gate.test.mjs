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

const GRILLING = "# Grilling\n\n## API Shape & SLA\nGET /health 200 OK, p99 < 50ms.\n\n## Event Shape\nN/A — confirmed with user: none.\n\n## DB Schema & Rollout/Migration\nN/A — confirmed with user: stateless.\n" + "\n## Behavior Contract\nExisting health responses remain unchanged.\n\n## Observability Contract\nN/A — confirmed with user: no telemetry changes.";
const DELTA = "# Spec Delta\n\n## Purpose\nHealth endpoint behavior for monitoring service availability in production.\n\n## ADDED Requirements\n\n### Requirement: Health\nThe system SHALL return 200.\n\n#### Scenario: Ok\n- **WHEN** called\n- **THEN** 200\n";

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
    assert.match(lc, /changeset-check-archive \(auto\)/);

    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-x"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-x");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n");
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

    // The same gate blocks a new-format change whose proposal lacks confirmed intent.
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING.replace("## API Shape & SLA", "## API / Interface Shape & SLA"));
    const noIntent = runCli(["review-gate", "--repo", target, "--change", "gate-x", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(noIntent.status, 1, noIntent.stdout + noIntent.stderr);
    assert.match(noIntent.stdout, /Confirmed Intent/);
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n\n## Confirmed Intent\n- **Outcome**: Health endpoint.\n- **Out of scope**: Other endpoints.\n- **User confirmation**: Yes.\n");
    const withIntent = runCli(["review-gate", "--repo", target, "--change", "gate-x", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(withIntent.status, 0, withIntent.stdout + withIntent.stderr);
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
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n");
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
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n");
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

test("review gate blocks tickets stored outside openspec/changes/<id>/tickets/", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-layout-"));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: path.join(sandbox, "xdg") };
  try {
    git(target, "init", "-q");
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
    const lc = execFileSync(OPENSPEC_BIN, ["lifecycle", "actions", "--at", "change.apply.before"], { cwd: target, encoding: "utf8" });
    assert.match(lc, /apply-preflight/);
    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-layout"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-layout");
    fs.mkdirSync(path.join(cDir, "issues"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "issues", "01-first.md"), "# 01: First\n");
    const out = runCli(["review-gate", "--repo", target, "--change", "gate-layout", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stdout + out.stderr, /Tickets outside tickets/);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

function goldenFixture(schema) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-" + schema + "-"));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: path.join(sandbox, "xdg"), OPENSPEC_TELEMETRY: "0" };
  git(target, "init", "-q");
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
  const id = schema === "bugfix" ? "fix-login" : "docs-readme";
  execFileSync(OPENSPEC_BIN, ["new", "change", id], { cwd: target, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", id);
  const meta = schema === "docs-only" ? "preset: docs-only\nskip_specs: true\n" : "preset: bugfix\n";
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), meta);
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nThis change fixes a documented problem with enough detail for validation.\n\n## What Changes\n\n- Correct the existing behavior.\n\n## Capabilities\n\n### New Capabilities\n\n### Modified Capabilities\n\n- existing: corrected behavior.\n");
  if (schema === "bugfix") {
    fs.mkdirSync(path.join(dir, "specs", "existing"), { recursive: true });
    fs.writeFileSync(path.join(dir, "specs", "existing", "spec.md"), "# Spec Delta\n\n## Purpose\nCorrected login behavior for rejecting invalid passwords during sign in.\n\n## ADDED Requirements\n\n### Requirement: Login\nThe system SHALL reject an invalid password.\n\n#### Scenario: Bad password\n- **WHEN** a user submits a bad password\n- **THEN** login fails\n");
  }
  return { sandbox, target, dir, id, env };
}

for (const schema of ["bugfix", "docs-only"]) {
  test("review gate on " + schema + " uses tasks.md and does not apply ticket rules", () => {
    const f = goldenFixture(schema);
    try {
      const gate = () => runCli(["review-gate", "--repo", f.target, "--change", f.id, "--openspec-bin", OPENSPEC_BIN, "--json"]);
      fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] reproduce\n- [x] fix\n");
      let out = gate();
      assert.equal(out.status, 1, out.stdout + out.stderr);
      let body = JSON.parse(out.stdout);
      assert.equal(body.verdict, "BLOCKED");
      assert.equal(body.checks.some((c) => c.name === "tasks-complete" && !c.passed), true, out.stdout);
      assert.equal(body.checks.some((c) => c.name.startsWith("ticket")), false, out.stdout);

      fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [x] reproduce\n- [x] fix\n");
      out = gate();
      assert.equal(out.status, 0, out.stdout + out.stderr);
      body = JSON.parse(out.stdout);
      assert.equal(body.verdict, "PASSED");
      assert.equal(body.checks.some((c) => c.name === "tasks-complete" && c.passed), true);
      assert.equal(body.checks.some((c) => c.name === "ticket-update-rules" || c.name === "tickets-complete"), false);

      fs.mkdirSync(path.join(f.target, ".scratch"));
      out = gate();
      assert.equal(out.status, 1);
      assert.equal(JSON.parse(out.stdout).checks.some((c) => c.name === "change-folder-layout" && !c.passed), true);
      fs.rmSync(path.join(f.target, ".scratch"), { recursive: true });

      if (schema === "bugfix") fs.writeFileSync(path.join(f.dir, "specs", "existing", "spec.md"), "# Broken delta\n");
      else fs.writeFileSync(path.join(f.dir, ".openspec.yaml"), "preset: [docs-only\n");
      out = gate();
      assert.equal(out.status, 1, out.stdout + out.stderr);
      assert.equal(JSON.parse(out.stdout).checks.some((c) => c.name === "openspec-validate-strict" && !c.passed), true, out.stdout);
    } finally {
      fs.rmSync(f.sandbox, { recursive: true, force: true });
    }
  });

  test(schema + " schema flow runs from proposal through tasks, apply tracking, and archive", () => {
    const f = goldenFixture(schema);
    try {
      const os = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: f.target, env: f.env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      const status = JSON.parse(os("status", "--change", f.id, "--json"));
      assert.equal(status.schemaName, schema);
      const ids = status.artifacts.map((a) => a.id);
      if (schema === "bugfix") assert.deepEqual(ids, ["proposal", "specs", "tasks"]);
      else {
        assert.deepEqual(ids, ["proposal", "tasks"]);
        assert.equal(fs.existsSync(path.join(f.dir, "specs")), false);
      }
      assert.equal(ids.includes("grilling"), false);
      assert.equal(ids.includes("tickets"), false);

      fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [ ] reproduce\n- [ ] fix\n");
      const apply = JSON.parse(os("instructions", "apply", "--change", f.id, "--json"));
      assert.equal(apply.progress.total, 2);
      assert.equal(apply.progress.complete, 0);
      assert.doesNotMatch(apply.instruction || "", /implement-spec/);

      fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [x] reproduce\n- [x] fix\n");
      const done = JSON.parse(os("instructions", "apply", "--change", f.id, "--json"));
      assert.equal(done.progress.complete, 2);

      os("archive", f.id, "--yes");
      assert.equal(fs.existsSync(f.dir), false);
      const archived = fs.readdirSync(path.join(f.target, "openspec", "changes", "archive"));
      assert.equal(archived.some((n) => n.endsWith(f.id)), true);
    } finally {
      fs.rmSync(f.sandbox, { recursive: true, force: true });
    }
  });
}

test("review gate blocks an aihero change whose design.md does not cover delta requirements", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-cov-"));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: path.join(sandbox, "xdg"), OPENSPEC_TELEMETRY: "0" };
  try {
    execFileSync("git", ["init", "-q"], { cwd: target });
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-cov"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-cov");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n");
    fs.mkdirSync(path.join(cDir, "tickets"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "tickets", "01-health.md"), "# 01: Health\n\n**Status:** done\n\n- [x] Health returns 200\n");
    const out = runCli(["review-gate", "--repo", target, "--change", "gate-cov", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(out.status, 1, out.stdout + out.stderr);
    const body = JSON.parse(out.stdout);
    assert.equal(body.checks.some((c) => c.name === "spec-coverage" && !c.passed), true, out.stdout);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("README says setup enables missing OpenSpec workflows", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /Setup enables any missing workflows, keeps workflows already enabled/);
});

test("review-gate lifecycle action assigns contract assumption judgment to the agent", async () => {
  const { parse } = await import("yaml");
  const preset = parse(fs.readFileSync(path.join(REPO_ROOT, "presets", "aihero.yaml"), "utf8"));
  const instruction = preset.lifecycle.actions["review-gate"].instructions;
  assert.ok(instruction.includes("openspec-aihero review-gate --repo . --change <change-id>"));
  assert.ok(instruction.includes("Judge each contract section"));
  assert.ok(instruction.includes("for unconfirmed assumptions"));
  assert.ok(instruction.includes("If any unconfirmed assumption is found, block adversarial review"));
  const schema = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  assert.ok(schema.apply.instruction.includes("If any unconfirmed assumption is found, block adversarial review"));
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.ok(readme.includes("## Deterministic vs agentic checks"));
  assert.ok(readme.includes("every judgment call must be agentic, never keyword or phrase matching"));
});

test("review gate structurally checks glossary-delta.md", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-11-gloss-"));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: path.join(sandbox, "xdg"), OPENSPEC_TELEMETRY: "0" };
  try {
    execFileSync("git", ["init", "-q"], { cwd: target });
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "gate-gloss"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "gate-gloss");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n");
    fs.mkdirSync(path.join(cDir, "tickets"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "tickets", "01-health.md"), "# 01: Health\n\n**Status:** done\n\n- [x] Health returns 200\n");
    fs.writeFileSync(path.join(target, "GLOSSARY.md"), "# Billing\n\nDomain terms for Billing.\n\n## Language\n\n**Invoice**:\nA bill.\n_Avoid_: Bill\n");
    fs.writeFileSync(path.join(cDir, "glossary-delta.md"), "## ADDED Terms\n\n**Invoice**:\nAlready present.\n");
    const bad = runCli(["review-gate", "--repo", target, "--change", "gate-gloss", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(bad.status, 1, bad.stdout + bad.stderr);
    const badBody = JSON.parse(bad.stdout);
    const badCheck = badBody.checks.find((c) => c.name === "glossary-delta");
    assert.equal(badCheck.passed, false, bad.stdout);
    assert.match(badCheck.detail, /already exists/);

    fs.writeFileSync(path.join(cDir, "glossary-delta.md"), "## ADDED Terms\n\n**Payment**:\nMoney received.\n_Avoid_: Charge\n");
    const good = runCli(["review-gate", "--repo", target, "--change", "gate-gloss", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(good.status, 0, good.stdout + good.stderr);
    const goodBody = JSON.parse(good.stdout);
    assert.equal(goodBody.checks.find((c) => c.name === "glossary-delta").passed, true, good.stdout);

    fs.writeFileSync(path.join(target, "GLOSSARY-MAP.md"), "# Map\n");
    const mapped = runCli(["review-gate", "--repo", target, "--change", "gate-gloss", "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(mapped.status, 1, mapped.stdout + mapped.stderr);
    assert.match(JSON.parse(mapped.stdout).checks.find((c) => c.name === "glossary-delta").detail, /multi-context glossaries not supported yet/);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("review gate refuses a short Purpose on a new bugfix capability", () => {
  const f = goldenFixture("bugfix");
  try {
    fs.writeFileSync(path.join(f.dir, "tasks.md"), "- [x] reproduce\n- [x] fix\n");
    fs.writeFileSync(path.join(f.dir, "specs", "existing", "spec.md"), "# Spec Delta\n\n## Purpose\nShort.\n\n## ADDED Requirements\n\n### Requirement: Login\nThe system SHALL reject an invalid password.\n\n#### Scenario: Bad password\n- **WHEN** a user submits a bad password\n- **THEN** login fails\n");
    const out = runCli(["review-gate", "--repo", f.target, "--change", f.id, "--openspec-bin", OPENSPEC_BIN, "--json"]);
    assert.equal(out.status, 1, out.stdout + out.stderr);
    const check = JSON.parse(out.stdout).checks.find((c) => c.name === "purpose-length");
    assert.equal(check.passed, false, out.stdout);
    assert.match(check.detail, /specs\/existing\/spec\.md/);
    assert.match(check.detail, /Expand the Purpose to at least 50 characters/);
  } finally {
    fs.rmSync(f.sandbox, { recursive: true, force: true });
  }
});

test("review-gate names duplicate metadata keys and preserves other preset errors", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-duplicate-metadata-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], { env, stdio: "pipe" });
  execFileSync(OPENSPEC_BIN, ["new", "change", "edit-docs"], { cwd: target, env, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", "edit-docs");
  const meta = path.join(dir, ".openspec.yaml");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nUpdate documentation to make the installation instructions clearer.\n");
  fs.writeFileSync(path.join(dir, "tasks.md"), "- [x] Update README\n");
  const run = () => {
    try {
      const stdout = execFileSync(process.execPath, [CLI_BIN, "review-gate", "--repo", target, "--change", "edit-docs", ...[]], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { status: 0, output: stdout };
    } catch (err) {
      return { status: err.status ?? 1, output: (err.stdout?.toString() || "") + (err.stderr?.toString() || "") };
    }
  };
  const duplicate = 'preset: docs-only\nskip_specs: true\n"skip_specs": true\n';
  fs.writeFileSync(meta, duplicate);
  const result = run();
  assert.notEqual(result.status, 0, result.output);
  assert.ok(result.output.includes("Duplicate key 'skip_specs' in " + meta), result.output);
  assert.equal(fs.readFileSync(meta, "utf8"), duplicate);
  assert.ok(fs.existsSync(dir));

  fs.writeFileSync(meta, "preset: [docs-only\n");
  const other = run();
  assert.notEqual(other.status, 0, other.output);
  assert.match(other.output, /Can't tell which preset/);
  assert.doesNotMatch(other.output, /Duplicate key/);
});
