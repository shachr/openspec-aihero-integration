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
    assert.match(text, /## Findings/);
  }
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
  for (const text of [schemaText, presetText]) {
    const instruction = text.split("\n").find((line) => line.includes("/retro"));
    assert.ok(instruction);
    assert.match(instruction, /\/retro\x60?(?: \([^)]*\))? on the current session/);
    assert.doesNotMatch(instruction, /this change's sessions/);
    for (const phrase of ["Sources read:", "writing-for-agents/SKILL.md", "cannot be invoked", "severity", "evidence from the session", "proposed change", "only categories that apply", "No findings: <reason>", "proposals only"]) {
      assert.ok(instruction.includes(phrase), phrase + " missing from: " + instruction);
    }
  }
  const retroSkill = read("vendor", "mattpocock-skills", "retro", "SKILL.md");
  for (const category of ["Navigation", "Automated checks", "Coding standards", "Global AGENTS.md", "Tool economy", "No-ops", "Information access"]) {
    assert.ok(retroSkill.includes(category), category);
  }
  assert.match(read("src", "retro-reminder.mjs"), /Run \/retro on the current session/);

});

test("both retro instructions include the retro skeleton inline exactly once", () => {
  const schema = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const preset = parse(fs.readFileSync(path.join(REPO_ROOT, "presets", "aihero.yaml"), "utf8"));
  const skeleton = [
    "Sources read: <list only what you actually read, for example the current session, the git history of the change folder and touched code, and the verify report>",
    "",
    "## Findings",
    "",
    "### Finding 1",
    "",
    "- **Category:** <category from the retro skill>",
    "- **Severity:** <severity>",
    "- **Evidence:** <evidence from the current session>",
    "- **Proposed change:** <proposed change>"
  ].join("\n");
  for (const text of [schema.apply.instruction, preset.lifecycle.actions["verify-and-retro"].instructions]) {
    const normalized = text.replace(/^  (.*)$/gm, "$1");
    assert.equal(normalized.split(skeleton).length - 1, 1);
    assert.equal(text.split("### Finding 1").length - 1, 1);
    assert.doesNotMatch(text.replaceAll("`", ""), /schema template retro\.md/);
    assert.doesNotMatch(text, /templates\/retro\.md/);
  }
  assert.equal(fs.existsSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "retro.md")), false);
});

test("proposal replace-change commands all include the required plan", () => {
  const schema = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const proposal = schema.artifacts.find((a) => a.id === "proposal").instruction;
  const tick = "`";
  const commands = proposal.split(tick).filter((part, i) => i % 2 === 1)
    .filter((part) => part.startsWith("openspec-aihero changeset create ") && part.includes("--replace-change"));
  assert.ok(commands.length >= 2, "expected both replace-change examples");
  for (const command of commands) {
    assert.equal(command.split("--plan <plan.json>").length - 1, 1, command);
  }
});

test("README links to deferred work pointer with backlog issue guidance and valid local references", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /\]\(docs\/todo\.md\)/);
  const docPath = path.join(REPO_ROOT, "docs", "todo.md");
  const doc = fs.readFileSync(docPath, "utf8");
  assert.ok(doc.includes("](https://github.com/shachr/openspec-aihero-integration/issues?q=label%3Abacklog)"));
  for (const label of ["backlog", "code", "owner", "deferred-decision"]) {
    assert.ok(doc.includes("\x60" + label + "\x60"), label);
  }
  const guidance = doc.split(/^## /m).find((s) => s.startsWith("Writing a new backlog issue\n"));
  assert.ok(guidance, "Missing guidance for new backlog issues");
  const expected = [
    "What it is",
    "Current behavior",
    "Problem or risk",
    "Why it was deferred",
    "Intended approach and constraints",
    "References",
  ];
  const fields = [...guidance.matchAll(/^### (.+)\n\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)];
  assert.deepEqual(fields.map((m) => m[1]), expected);
  for (const field of fields) assert.ok(field[2].trim().length > 0, field[1]);
  for (const match of doc.matchAll(/\]\(([^)]+)\)/g)) {
    const link = match[1];
    if (/^https?:/.test(link)) continue;
    const target = path.resolve(path.dirname(docPath), link.split("#")[0]);
    assert.ok(fs.existsSync(target), "Missing local reference: " + link);
  }
});
