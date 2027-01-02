import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "openspec-aihero.mjs");
const VANILLA = path.join(ROOT, "node_modules", "@fission-ai", "openspec", "schemas", "spec-driven");

function runCli(args, env = process.env) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

function sha(text) {
  return crypto.createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
}

function instructionOf(schemaText, artifact) {
  const doc = parse(schemaText);
  return doc.artifacts.find((a) => a.id === artifact).instruction.replace(/\r\n/g, "\n");
}

test("vanilla OpenSpec guidance and templates are copied verbatim and recorded hashes match", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "schemas", "vanilla-source.json"), "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules", "@fission-ai", "openspec", "package.json"), "utf8"));
  assert.equal(manifest.openspecVersion, pkg.version);

  for (const [rel, expectedHash] of Object.entries(manifest.files)) {
    const abs = path.join(ROOT, "node_modules", "@fission-ai", "openspec", rel);
    assert.equal(sha(fs.readFileSync(abs, "utf8")), expectedHash, rel);
  }
  const vanillaSchemaText = fs.readFileSync(path.join(VANILLA, "schema.yaml"), "utf8");
  for (const [name, expectedHash] of Object.entries(manifest.instructions)) {
    assert.equal(sha(instructionOf(vanillaSchemaText, name).trimEnd() + "\n"), expectedHash, name);
  }

  // aihero proposal and specs instructions start with vanilla verbatim
  const aiheroText = fs.readFileSync(path.join(ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  for (const art of ["proposal", "specs"]) {
    assert.ok(instructionOf(aiheroText, art).startsWith(instructionOf(vanillaSchemaText, art).trimEnd()), "aihero " + art);
    assert.ok(instructionOf(aiheroText, art).includes("**aihero additions**"), "aihero additions " + art);
  }

  // aihero proposal and spec templates are vanilla verbatim
  const vanillaProposal = fs.readFileSync(path.join(VANILLA, "templates", "proposal.md"), "utf8");
  const vanillaSpec = fs.readFileSync(path.join(VANILLA, "templates", "spec.md"), "utf8");
  const vanillaTasks = fs.readFileSync(path.join(VANILLA, "templates", "tasks.md"), "utf8");
  assert.equal(fs.readFileSync(path.join(ROOT, "schemas", "aihero", "templates", "proposal.md"), "utf8"), vanillaProposal);
  assert.equal(fs.readFileSync(path.join(ROOT, "schemas", "aihero", "templates", "spec.md"), "utf8"), vanillaSpec);

  // bugfix and docs-only keep vanilla verbatim
  for (const [schemaName, arts] of [["bugfix", ["proposal", "specs", "tasks"]], ["docs-only", ["proposal", "tasks"]]]) {
    const text = fs.readFileSync(path.join(ROOT, "schemas", schemaName, "schema.yaml"), "utf8");
    for (const art of arts) {
      assert.ok(instructionOf(text, art).startsWith(instructionOf(vanillaSchemaText, art).trimEnd()), schemaName + " " + art);
    }
    assert.equal(fs.readFileSync(path.join(ROOT, "schemas", schemaName, "templates", "proposal.md"), "utf8"), vanillaProposal);
    assert.equal(fs.readFileSync(path.join(ROOT, "schemas", schemaName, "templates", "tasks.md"), "utf8"), vanillaTasks);
  }
  assert.equal(fs.readFileSync(path.join(ROOT, "schemas", "bugfix", "templates", "spec.md"), "utf8"), vanillaSpec);
});

test("doctor includes vanilla-drift check and passes when hashes match", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-19-doc-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const env = { ...process.env, HOME: sandbox, XDG_CONFIG_HOME: path.join(sandbox, "cfg"), XDG_DATA_HOME: path.join(sandbox, "data"), PATH: LOCAL_BIN + path.delimiter + process.env.PATH };
  const res = runCli(["doctor", "--global", "--json"], env);
  const parsed = JSON.parse(res.stdout);
  const drift = parsed.checks.find((c) => c.name === "vanilla-drift");
  assert.ok(drift, JSON.stringify(parsed.checks));
  assert.equal(drift.passed, true);
  assert.ok(!drift.warning, JSON.stringify(drift));
});

const LOCAL_BIN = path.join(ROOT, "node_modules", ".bin");

function driftCheck(env) {
  const res = runCli(["doctor", "--global", "--json"], env);
  return JSON.parse(res.stdout).checks.find((c) => c.name === "vanilla-drift");
}

function copyOpenspecPackage(dest) {
  fs.cpSync(path.join(ROOT, "node_modules", "@fission-ai", "openspec"), dest, { recursive: true, dereference: true });
}

test("doctor vanilla-drift resolves a global OpenSpec install from PATH like a user's shell", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-19-drift-global-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  // Simulate npm i -g: <prefix>/bin/openspec -> <prefix>/lib/node_modules/@fission-ai/openspec/bin/openspec.js
  const prefix = path.join(sandbox, "prefix");
  const pkg = path.join(prefix, "lib", "node_modules", "@fission-ai", "openspec");
  copyOpenspecPackage(pkg);
  fs.mkdirSync(path.join(prefix, "bin"), { recursive: true });
  fs.symlinkSync(path.join(pkg, "bin", "openspec.js"), path.join(prefix, "bin", "openspec"));
  const base = { ...process.env, HOME: sandbox, XDG_CONFIG_HOME: path.join(sandbox, "cfg"), XDG_DATA_HOME: path.join(sandbox, "data") };

  const ok = driftCheck({ ...base, PATH: path.join(prefix, "bin") + path.delimiter + "/usr/bin:/bin" });
  assert.ok(ok, "vanilla-drift check missing");
  assert.equal(ok.passed, true);
  assert.ok(!ok.warning, JSON.stringify(ok));
  assert.match(ok.detail, /match schemas\/vanilla-source\.json/);

  // Real mismatch on the PATH install warns and names the file
  fs.appendFileSync(path.join(pkg, "schemas", "spec-driven", "templates", "proposal.md"), "\nchanged upstream\n");
  const drift = driftCheck({ ...base, PATH: path.join(prefix, "bin") + path.delimiter + "/usr/bin:/bin" });
  assert.equal(drift.warning, true, JSON.stringify(drift));
  assert.match(drift.detail, /differs from schemas\/vanilla-source\.json/);
  assert.match(drift.detail, /templates\/proposal\.md/);

  // Global npm root fallback when openspec is not on PATH
  const fallback = driftCheck({ ...base, PATH: "/usr/local/bin:/usr/bin:/bin", NPM_CONFIG_PREFIX: prefix });
  assert.equal(fallback.warning, true, JSON.stringify(fallback));
  assert.match(fallback.detail, /templates\/proposal\.md/);

  // Not found anywhere: say so instead of reporting drift or a path beside our package
  const emptyPrefix = path.join(sandbox, "empty-prefix");
  fs.mkdirSync(emptyPrefix, { recursive: true });
  const missing = driftCheck({ ...base, PATH: "/usr/local/bin:/usr/bin:/bin", NPM_CONFIG_PREFIX: emptyPrefix });
  assert.equal(missing.warning, true, JSON.stringify(missing));
  assert.match(missing.detail, /OpenSpec package not found/);
  assert.doesNotMatch(missing.detail, /openspec-aihero-integration\/node_modules/);
  assert.doesNotMatch(missing.detail, /differs/);
});

test("docs no longer describe the removed review gate", () => {
  for (const rel of ["README.md", "docs/dogfooding.md", "docs/capability-map.md", "docs/todo.md"]) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.doesNotMatch(text, /adversarial/i, rel);
    assert.doesNotMatch(text, /non-binding/i, rel);
    assert.doesNotMatch(text, /openspec-aihero review-gate/, rel);
  }
  const dogfood = fs.readFileSync(path.join(ROOT, "docs", "dogfooding.md"), "utf8");
  assert.match(dogfood, /code-review/);
  assert.match(dogfood, /openspec-verify-change/);
  assert.match(dogfood, /\/retro/);
});

test("design.md structure check requires to-spec headings and at least one user story", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-19-design-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const cDir = path.join(sandbox, "openspec", "changes", "demo");
  fs.mkdirSync(cDir, { recursive: true });
  fs.writeFileSync(path.join(cDir, ".openspec.yaml"), "preset: aihero\n");

  const valid = [
    "## Problem Statement", "",
    "## Solution", "",
    "## User Stories", "1. As a user, I want X, so that Y.",
    "## Implementation Decisions", "",
    "## Testing Decisions", "",
    "## Out of Scope", "",
  ].join("\n");

  // Other headings may be empty; only User Stories needs at least one story
  fs.writeFileSync(path.join(cDir, "design.md"), valid + "\n");
  assert.equal(runCli(["check-spec-coverage", "--repo", sandbox, "--change", "demo"]).status, 0);

  // Empty User Stories fails
  fs.writeFileSync(path.join(cDir, "design.md"), valid.replace("1. As a user, I want X, so that Y.", "") + "\n");
  const emptyStories = runCli(["check-spec-coverage", "--repo", sandbox, "--change", "demo", "--json"]);
  assert.equal(emptyStories.status, 1);
  assert.match(emptyStories.stdout, /User Stories must contain at least one story/);

  // Missing heading fails
  fs.writeFileSync(path.join(cDir, "design.md"), valid.replace("## Out of Scope", "") + "\n");
  const missingHeading = runCli(["check-spec-coverage", "--repo", sandbox, "--change", "demo", "--json"]);
  assert.equal(missingHeading.status, 1);
  assert.match(missingHeading.stdout, /missing required section: ## Out of Scope/);
});

test("review-gate command, adversarial review wording, and non-binding label are removed", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "src", "review-gate.mjs")), false);
  const res = runCli(["review-gate", "--change", "demo"]);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /Unknown command: review-gate/);

  const schema = fs.readFileSync(path.join(ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  const preset = fs.readFileSync(path.join(ROOT, "presets", "aihero.yaml"), "utf8");
  for (const text of [schema, preset]) {
    assert.doesNotMatch(text, /review-gate/);
    assert.doesNotMatch(text, /adversarial review/i);
    assert.doesNotMatch(text, /non-binding/i);
  }
  const parsedSchema = parse(schema);
  const design = parsedSchema.artifacts.find((a) => a.id === "design").instruction;
  assert.match(design, /only these three overrides/i);
  assert.match(design, /Every confirmed grilling decision that isn't a spec scenario appears there/);
  const apply = parsedSchema.apply.instruction;
  assert.match(apply, /code-review/);
  assert.match(apply, /openspec-verify-change/);
  assert.match(apply, /Still failing after one fix: escalate/);
});

test("out-of-order archive message does not suggest --yes", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-19-archive-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const target = path.join(sandbox, "target");
  fs.mkdirSync(target, { recursive: true });
  const git = (...args) => execFileSync("git", ["-C", target, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "pipe" });
  git("init", "-q");
  const openspec = path.join(ROOT, "node_modules", ".bin", "openspec");
  execFileSync(openspec, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
  assert.equal(runCli(["setup", "--target", target, "--path", ROOT, "--skip-doctor"]).status, 0);
  assert.equal(runCli(["changeset", "create", "--repo", target, "--slug", "prog", "--changes", "alpha,beta"]).status, 0);
  const sections = [
    "## Problem Statement", "Problem.",
    "## Solution", "Solution.",
    "## User Stories", "1. As a user, I want a change, so that it works.",
    "## Implementation Decisions", "- Small.",
    "## Testing Decisions", "- Test it.",
    "## Out of Scope", "- Other work.",
  ].join("\n");
  for (const id of ["alpha", "beta"]) {
    const d = path.join(target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true\n");
    fs.writeFileSync(path.join(d, "proposal.md"), "# Proposal\n\n## Why\nTest.\n");
    fs.writeFileSync(path.join(d, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nRound 1: ok? Recommended: yes. User: yes.\n");
    fs.writeFileSync(path.join(d, "design.md"), sections + "\n");
  }
  const blocked = runCli(["archive", "--repo", target, "--change", "beta", "--json"]);
  assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
  const text = blocked.stdout + blocked.stderr;
  assert.match(text, /before earlier change-set member 'alpha'/);
  assert.match(text, /without --yes/);
  assert.doesNotMatch(text, /Rerun with --yes/);
  assert.ok(fs.existsSync(path.join(target, "openspec", "changes", "beta")));
});

test("ticket template stays stock AI Hero without Covers and tickets instruction makes coverage agentic", () => {
  const tpl = fs.readFileSync(path.join(ROOT, "schemas", "aihero", "templates", "ticket.md"), "utf8");
  assert.doesNotMatch(tpl, /Covers/i);
  assert.match(tpl, /\*\*What to build:\*\*/);
  assert.match(tpl, /\*\*Blocked by:\*\*/);
  assert.match(tpl, /\*\*Status:\*\*/);

  const schema = parse(fs.readFileSync(path.join(ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const ticketsInstr = schema.artifacts.find((a) => a.id === "tickets").instruction;
  assert.doesNotMatch(ticketsInstr, /\*\*Covers:\*\*/);
  assert.match(ticketsInstr, /compare every delta-spec requirement against the tickets' `What to build` and acceptance criteria/);
});
