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

test("preset aihero resolves custom schema stages (proposal->grilling->specs->design->tickets) and enriched apply instructions in OpenSpec 2.5", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-05-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(xdg, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };

  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });

    execFileSync(OPENSPEC_BIN, ["new", "change", "feat-stages"], { cwd: target, stdio: "pipe" });
    const status = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "feat-stages", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(status.schemaName, "aihero");
    assert.deepEqual(status.artifacts.map((a) => a.id), ["proposal", "grilling", "specs", "design", "tickets"]);
    assert.deepEqual(status.applyRequires, ["tickets"]);

    // Verify OpenSpec actually delivers the grilling and apply overrides via enriched instructions
    const grillInstr = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "grilling", "--change", "feat-stages", "--json"], { cwd: target, encoding: "utf8" }));
    assert.match(grillInstr.instruction, /openspec-aihero validate-grilling/);
    assert.match(grillInstr.instruction, /glossary-delta\.md/);
    assert.match(grillInstr.instruction, /adrs\/<slug>\.md/);

    // Create minimal ticket files so apply instructions can be queried
    const tDir = path.join(target, "openspec", "changes", "feat-stages", "tickets");
    fs.mkdirSync(tDir, { recursive: true });
    fs.writeFileSync(path.join(tDir, "01-demo.md"), "# 01: Demo\n\n**Blocked by:** None (can start immediately)\n\n**Status:** ready-for-agent\n\n- [ ] Demo works\n");
    const applyInstr = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "apply", "--change", "feat-stages", "--json"], { cwd: target, encoding: "utf8" }));
    assert.match(applyInstr.instruction, /implement-spec\/SKILL\.md/);
    assert.match(applyInstr.instruction, /NEVER open a regular/i);
    assert.match(applyInstr.instruction, /NEVER mark a draft PR ready for review/i);
    assert.match(applyInstr.instruction, /check-layout --repo \. --change <id>/);
    assert.match(applyInstr.instruction, /MUST pass/);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

const DELTA = "# Spec Delta\n\n## Purpose\nHealth endpoint.\n\n## ADDED Requirements\n\n### Requirement: Health\nThe system SHALL return 200.\n\n#### Scenario: Ok\n- **WHEN** called\n- **THEN** 200\n";

function ticket(nn, title, status, boxes) {
  return "# " + nn + ": " + title + "\n\n**What to build:** " + title + ".\n\n**Blocked by:** None (can start immediately)\n\n**Status:** " + status + "\n\n" + boxes.map((b) => "- [" + (b[0] ? "x" : " ") + "] " + b[1]).join("\n") + "\n";
}

test("OpenSpec tracks acceptance checkboxes across tickets/*.md in status, list, instructions apply, and archive", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-05-tickets-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target");
  for (const d of [home, xdg, target]) fs.mkdirSync(d, { recursive: true });
  installOpenSpecWorkflows(home);
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };

  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "ticket-track"], { cwd: target, stdio: "pipe" });

    const cDir = path.join(target, "openspec", "changes", "ticket-track");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n\n## Why\nHealth endpoint is needed for uptime checks.\n\n## What Changes\n- Add health endpoint.\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), "# Grilling\n");
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n");
    const tDir = path.join(cDir, "tickets");
    fs.mkdirSync(tDir);
    fs.writeFileSync(path.join(tDir, "01-first.md"), ticket("01", "First", "in-progress", [[true, "a"], [false, "b"]]));
    fs.writeFileSync(path.join(tDir, "02-second.md"), ticket("02", "Second", "ready-for-agent", [[false, "c"]]));
    assert.equal(fs.existsSync(path.join(cDir, "tasks.md")), false);

    const status = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "ticket-track", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(status.artifacts.find((a) => a.id === "tickets").status, "done");

    const apply = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "apply", "--change", "ticket-track", "--json"], { cwd: target, encoding: "utf8" }));
    assert.deepEqual(apply.progress, { total: 3, complete: 1, remaining: 2 });
    assert.deepEqual(apply.trackingFiles.map((f) => path.basename(f)).sort(), ["01-first.md", "02-second.md"]);
    assert.match(execFileSync(OPENSPEC_BIN, ["list"], { cwd: target, encoding: "utf8" }), /ticket-track\s+1\/3 tasks/);

    // Archive without --yes and with no TTY refuses while ticket boxes are open.
    let refused = null;
    try {
      execFileSync(OPENSPEC_BIN, ["archive", "ticket-track"], { cwd: target, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
    } catch (err) {
      refused = err;
    }
    assert.ok(refused, "archive should refuse with open ticket boxes");
    assert.match(String(refused.stderr) + String(refused.stdout), /2 incomplete task\(s\)/);
    assert.equal(fs.existsSync(cDir), true);

    // Close both tickets in their own files.
    fs.writeFileSync(path.join(tDir, "01-first.md"), ticket("01", "First", "done", [[true, "a"], [true, "b"]]));
    fs.writeFileSync(path.join(tDir, "02-second.md"), ticket("02", "Second", "done", [[true, "c"]]));
    const applyDone = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "apply", "--change", "ticket-track", "--json"], { cwd: target, encoding: "utf8" }));
    assert.deepEqual(applyDone.progress, { total: 3, complete: 3, remaining: 0 });

    // With every ticket box ticked, archive gets past the task check; --yes only answers the spec-update confirmation.
    const archivedOut = execFileSync(OPENSPEC_BIN, ["archive", "ticket-track", "--yes"], { cwd: target, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
    assert.doesNotMatch(archivedOut, /incomplete task/);
    assert.equal(fs.existsSync(cDir), false);
    const archived = fs.readdirSync(path.join(target, "openspec", "changes", "archive")).filter((n) => n.endsWith("-ticket-track"));
    assert.equal(archived.length, 1);
    assert.equal(fs.existsSync(path.join(target, "openspec", "changes", "archive", archived[0], "tickets", "02-second.md")), true);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

function coverageRepo() {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-05-cov-"));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  installOpenSpecWorkflows(home);
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: path.join(sandbox, "xdg"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
  execFileSync(OPENSPEC_BIN, ["new", "change", "cov"], { cwd: target, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", "cov");
  fs.mkdirSync(path.join(dir, "specs", "health"), { recursive: true });
  fs.writeFileSync(path.join(dir, "specs", "health", "spec.md"), "# Spec Delta\n\n## Purpose\nHealth.\n\n## ADDED Requirements\n\n### Requirement: Health\nThe system SHALL return 200.\n\n#### Scenario: Ok\n- **WHEN** called\n- **THEN** 200\n\n## MODIFIED Requirements\n\n### Requirement: Status\nThe system SHALL report status.\n\n#### Scenario: Status\n- **WHEN** asked\n- **THEN** status\n\n## REMOVED Requirements\n\n### Requirement: Legacy\nThe system SHALL drop legacy.\n\n## RENAMED Requirements\n\n- FROM: `### Requirement: Old name`\n- TO: `### Requirement: New name`\n");
  const run = () => {
    try {
      const stdout = execFileSync(process.execPath, [CLI_BIN, "check-spec-coverage", "--repo", target, "--change", "cov"], { env, encoding: "utf8" });
      return { status: 0, stdout, stderr: "" };
    } catch (err) {
      return { status: err.status, stdout: err.stdout || "", stderr: err.stderr || "" };
    }
  };
  return { sandbox, dir, run };
}

test("check-spec-coverage fails on missing or unknown requirements and passes when complete", () => {
  const f = coverageRepo();
  try {
    const design = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "design", "--change", "cov", "--json"], { cwd: f.dir && path.dirname(path.dirname(path.dirname(f.dir))), encoding: "utf8" }));
    assert.match(design.instruction, /## OpenSpec coverage/);
    assert.match(design.instruction, /check-spec-coverage --repo \. --change <id>/);
    assert.match(design.instruction, /before `\/to-tickets`/);

    fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n");
    let out = f.run();
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stdout + out.stderr, /Status/);
    assert.match(out.stdout + out.stderr, /New name/);

    fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n- ### Requirement: Status\n- ### Requirement: New name\n- ### Requirement: Legacy\n");
    out = f.run();
    assert.equal(out.status, 1, out.stdout + out.stderr);
    assert.match(out.stdout + out.stderr, /Unknown requirement/);

    fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n- ### Requirement: Status\n- ### Requirement: New name\n");
    out = f.run();
    assert.equal(out.status, 0, out.stdout + out.stderr);

    fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n\n## OpenSpec coverage\n\n- ### Requirement: Health\n- ### Requirement: Status\n- ### Requirement: New name\n\n## Later\n\nnotes\n");
    out = f.run();
    assert.equal(out.status, 1, out.stdout + out.stderr);

    fs.writeFileSync(path.join(f.dir, ".openspec.yaml"), "preset: bugfix\n");
    fs.writeFileSync(path.join(f.dir, "design.md"), "# no coverage\n");
    out = f.run();
    assert.equal(out.status, 0, out.stdout + out.stderr);
  } finally {
    fs.rmSync(f.sandbox, { recursive: true, force: true });
  }
});

test("aihero design template ends with the OpenSpec coverage section", () => {
  const text = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "aihero-spec.md"), "utf8");
  const sections = [...text.matchAll(/^## .+$/gm)].map((m) => m[0]);
  assert.equal(sections.at(-1), "## OpenSpec coverage");
});

test("grilling instruction requires each contract section to be confirmed with the user", async () => {
  const { parse } = await import("yaml");
  const fs = await import("node:fs");
  const schema = parse(fs.readFileSync(new URL("../schemas/aihero/schema.yaml", import.meta.url), "utf8"));
  const instruction = schema.artifacts.find((a) => a.id === "grilling").instruction;
  const assert = (await import("node:assert/strict")).default;
  assert.ok(instruction.includes('Each contract section must be explicitly confirmed with the user or marked "N/A — confirmed with user: <reason>", with no unconfirmed assumptions.'));
});

test("glossary delta template and grilling instruction follow the AI Hero glossary format", () => {
  const template = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "glossary-delta.md"), "utf8");
  for (const h of ["## ADDED Terms", "## MODIFIED Terms", "## REMOVED Terms", "## RENAMED Terms"]) assert.ok(template.includes(h), h);
  assert.doesNotMatch(template, /Group:/);
  assert.match(template, /### <Subheading>/);
  assert.match(template, /before the first subheading/);
  assert.ok(template.includes("**Term**:"));
  const schema = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  assert.ok(schema.includes("glossary-delta.md" + String.fromCharCode(96) + " and follow the AI Hero glossary format"));
  assert.ok(schema.includes("GLOSSARY-FORMAT.md"));
  assert.ok(schema.includes("whether each term belongs in this project's glossary"));
  assert.ok(schema.includes("bold cross-references"));
  assert.ok(schema.includes("## Purpose" + String.fromCharCode(96) + " of at least 50 characters"));
});
