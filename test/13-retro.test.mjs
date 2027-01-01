import { parse } from "yaml";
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

function runCli(args, env) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("review instructions run retro after verify and retro findings stay proposals", () => {
  const schema = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  const preset = fs.readFileSync(path.join(REPO_ROOT, "presets", "aihero.yaml"), "utf8");
  for (const text of [schema, preset]) {
    assert.match(text, /Once (OpenSpec )?verify passes, run `?\/retro/);
    assert.match(text, /retro\/SKILL\.md/);
    assert.match(text, /retro\.md/);
    assert.match(text, /proposals only/);
    assert.match(text, /own OpenSpec change/);
  }
  const template = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "retro.md"), "utf8");
  assert.match(template, /## Findings/);
  assert.match(template, /proposals only/);
});

test("archive reminds without blocking when an aihero change has no retro.md", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-retro-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  assert.equal(runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], env).status, 0);
  execFileSync(OPENSPEC_BIN, ["new", "change", "finish-me"], { cwd: target, env, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", "finish-me");
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nThis change provides a sufficiently detailed reason for testing the retro reminder.\n\n## What Changes\n\n- Add a health endpoint.\n");
  fs.mkdirSync(path.join(dir, "specs", "health"), { recursive: true });
  fs.writeFileSync(path.join(dir, "specs", "health", "spec.md"), "# Spec Delta\n\n## Purpose\nProvides a health endpoint for monitoring service availability.\n\n## ADDED Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  fs.mkdirSync(path.join(dir, "tickets"));
  fs.writeFileSync(path.join(dir, "tickets", "01-health.md"), "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  fs.writeFileSync(path.join(dir, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n- ### Requirement: Health endpoint\n");

  const promoted = runCli(["archive-promote", "--repo", target, "--change", "finish-me"], env);
  assert.equal(promoted.status, 0, promoted.stdout + promoted.stderr);
  assert.match(promoted.stdout, /retro\.md is missing/);

  const archived = runCli(["archive", "--repo", target, "--change", "finish-me", "--yes"], env);
  assert.equal(archived.status, 0, archived.stdout + archived.stderr);
  assert.match(archived.stdout, /retro\.md is missing/);
});

test("archive does not remind about retro.md for bugfix changes", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-retro-bugfix-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  assert.equal(runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], env).status, 0);
  execFileSync(OPENSPEC_BIN, ["new", "change", "fix-login"], { cwd: target, env, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", "fix-login");
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: bugfix\nskip_specs: true\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nThis change fixes a documented problem with enough detail for validation.\n");
  fs.writeFileSync(path.join(dir, "tasks.md"), "- [x] reproduce\n- [x] fix\n");
  const archived = runCli(["archive", "--repo", target, "--change", "fix-login", "--yes"], env);
  assert.doesNotMatch(archived.stdout + archived.stderr, /retro\.md is missing/);
});

test("archive wrapper prints the missing retro.md reminder exactly once", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-retro-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  assert.equal(runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], env).status, 0);
  execFileSync(OPENSPEC_BIN, ["new", "change", "finish-me"], { cwd: target, env, stdio: "pipe" });
  const dir = path.join(target, "openspec", "changes", "finish-me");
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nThis change provides a sufficiently detailed reason for testing the retro reminder.\n\n## What Changes\n\n- Add a health endpoint.\n");
  fs.mkdirSync(path.join(dir, "specs", "health"), { recursive: true });
  fs.writeFileSync(path.join(dir, "specs", "health", "spec.md"), "# Spec Delta\n\n## Purpose\nProvides a health endpoint for monitoring service availability.\n\n## ADDED Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  fs.mkdirSync(path.join(dir, "tickets"));
  fs.writeFileSync(path.join(dir, "tickets", "01-health.md"), "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  fs.writeFileSync(path.join(dir, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n- ### Requirement: Health endpoint\n");

  const promoted = runCli(["archive-promote", "--repo", target, "--change", "finish-me"], env);
  assert.equal(promoted.status, 0, promoted.stdout + promoted.stderr);
  assert.equal((promoted.stdout + promoted.stderr).split("retro.md is missing").length - 1, 1);

  const archived = runCli(["archive", "--repo", target, "--change", "finish-me", "--yes"], env);
  assert.equal(archived.status, 0, archived.stdout + archived.stderr);
  const output = archived.stdout + archived.stderr;
  assert.equal(output.split("retro.md is missing").length - 1, 1, output);
  const lines = output.split(/\r?\n/).filter((line) => line.includes("retro.md is missing"));
  assert.ok(lines[0].startsWith("[change.archive.before:archive-promote]"), output);
  assert.equal(fs.existsSync(dir), false);
});

test("retro uses the current session, records sources, and defines proposal findings", () => {
  const read = (...parts) => fs.readFileSync(path.join(REPO_ROOT, ...parts), "utf8");
  const schema = parse(read("schemas", "aihero", "schema.yaml"));
  const preset = parse(read("presets", "aihero.yaml"));
  const schemaText = [].concat(schema.apply.instruction).join("\n");
  const presetText = preset.lifecycle.actions["verify-and-retro"].instructions;
  const template = read("schemas", "aihero", "templates", "retro.md");
  assert.ok(template.startsWith("Sources read: "));
  for (const text of [schemaText, presetText]) {
    const instruction = text.split("\n").find((line) => line.includes("/retro"));
    assert.ok(instruction);
    assert.match(instruction, /\/retro\x60?(?: \([^)]*\))? on the current session/);
    assert.doesNotMatch(instruction, /this change's sessions/);
    for (const phrase of ["Sources read:", "writing-for-agents/SKILL.md", "cannot be invoked", "severity", "evidence from the session", "proposed change", "only categories that apply", "No findings: <reason>", "proposals only"]) {
      assert.ok(instruction.includes(phrase), phrase + " missing from: " + instruction);
    }
  }
  for (const category of ["Navigation", "Automated checks", "Coding standards", "Global AGENTS.md", "Tool economy", "No-ops", "Information access"]) {
    assert.ok(template.includes(category), category);
  }
  for (const field of ["Category", "Severity", "Evidence", "Proposed change"]) {
    assert.ok(template.includes("**" + field + ":**"), field);
  }
  assert.match(template, /most to least severe/);
  assert.match(template, /No findings: <reason>/);
  assert.match(template, /proposals only/);
  assert.match(read("src", "retro-reminder.mjs"), /Run \/retro on the current session/);

});

test("README links to deferred work with consistent sections and valid local references", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /\]\(docs\/todo\.md\)/);
  const docPath = path.join(REPO_ROOT, "docs", "todo.md");
  const doc = fs.readFileSync(docPath, "utf8");
  const sections = doc.split(/^## /m).slice(1);
  assert.ok(sections.length > 0);
  const expected = [
    "What it is",
    "Current behavior",
    "Problem or risk",
    "Why it was deferred",
    "Intended approach and constraints",
    "References",
  ];
  for (const raw of sections) {
    const section = raw.split(/^# /m)[0];
    const title = section.split("\n")[0];
    const fields = [...section.matchAll(/^### (.+)\n\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)];
    assert.deepEqual(fields.map((m) => m[1]), expected, title);
    for (const field of fields) assert.ok(field[2].trim().length > 0, title + ": " + field[1]);
  }
  for (const match of doc.matchAll(/\]\(([^)]+)\)/g)) {
    const link = match[1];
    if (/^https?:/.test(link)) continue;
    const target = path.resolve(path.dirname(docPath), link.split("#")[0]);
    // The retro change is active until it is re-archived.
    const active = target.replace(path.join("openspec", "changes", "archive", "2026-12-30-retro"), path.join("openspec", "changes", "retro"));
    assert.ok(fs.existsSync(target) || fs.existsSync(active), "Missing local reference: " + link);
  }
});
