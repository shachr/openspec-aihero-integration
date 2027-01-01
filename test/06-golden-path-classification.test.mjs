import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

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

test("classify-schema --schema switches preset and OpenSpec resolves the switched schema", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-"));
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

    // Docs-only -> switches to preset: docs-only (proposal -> tasks)
    execFileSync(OPENSPEC_BIN, ["new", "change", "edit-readme"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "edit-readme", "proposal.md"), "# Proposal\nUpdate README documentation and fix a typo.\n");
    const docsOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "edit-readme", "--json", "--schema", "docs-only"], { encoding: "utf8" }));
    assert.equal(docsOut.switched, true);
    assert.equal(docsOut.targetSchema, "docs-only");
    const docsStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "edit-readme", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(docsStatus.schemaName, "docs-only");
    assert.deepEqual(docsStatus.artifacts.map((a) => a.id), ["proposal", "tasks"]);

    // Bugfix -> switches to preset: bugfix (proposal -> specs -> tasks)
    execFileSync(OPENSPEC_BIN, ["new", "change", "fix-parser"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "fix-parser", "proposal.md"), "# Proposal\nFix a regression bug where parser crashes on empty input.\n");
    const bugOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "fix-parser", "--json", "--schema", "bugfix"], { encoding: "utf8" }));
    assert.equal(bugOut.switched, true);
    assert.equal(bugOut.targetSchema, "bugfix");
    const bugStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "fix-parser", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(bugStatus.schemaName, "bugfix");

    // Feature -> stays on aihero
    execFileSync(OPENSPEC_BIN, ["new", "change", "new-billing"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "new-billing", "proposal.md"), "# Proposal\nAdd new billing API endpoint and DB migration.\n");
    const featOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "new-billing", "--json"], { encoding: "utf8" }));
    assert.equal(featOut.switched, false);
    assert.deepEqual(featOut.schemas.map((s) => s.name).sort(), ["bugfix", "docs-only"]);
    const featMeta = fs.readFileSync(path.join(target, "openspec", "changes", "new-billing", ".openspec.yaml"), "utf8");
    assert.doesNotMatch(featMeta, /^(?:preset|schema): (?:bugfix|docs-only)$/m);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});


function linkCollection(target, use = ["aihero", "bugfix", "docs-only"], collection = REPO_ROOT) {
  fs.mkdirSync(path.join(target, "openspec"), { recursive: true });
  fs.writeFileSync(path.join(target, "openspec", "config.yaml"),
    stringify({ presets: [{ path: collection.replace(/\\/g, "/"), use }] }));
}

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("classify-schema --promote switches a golden-path change back to aihero and drops tasks.md", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-promote-"));
  linkCollection(tmp);
  try {
    const dir = path.join(tmp, "openspec", "changes", "fix-login");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: bugfix\ncreated: 2026-12-30\n");
    fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\nFix login.\n");
    fs.writeFileSync(path.join(dir, "tasks.md"), "- [ ] reproduce\n");
    const res = runCli(["classify-schema", "--promote", "fix-login", "--repo", tmp, "--json"]);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(fs.readFileSync(path.join(dir, ".openspec.yaml"), "utf8"), /^preset: aihero$/m);
    assert.equal(fs.readFileSync(path.join(dir, "proposal.md"), "utf8"), "# Proposal\n\nFix login.\n");
    assert.equal(fs.existsSync(path.join(dir, "tasks.md")), false);
    assert.match(JSON.parse(res.stdout).message, /resume at grilling/);

    const docs = path.join(tmp, "openspec", "changes", "docs");
    fs.mkdirSync(docs, { recursive: true });
    fs.writeFileSync(path.join(docs, ".openspec.yaml"), "preset: docs-only\nskip_specs: true\n");
    fs.writeFileSync(path.join(docs, "proposal.md"), "# Docs\n");
    assert.equal(runCli(["classify-schema", "--promote", "docs", "--repo", tmp]).status, 0);
    const meta = fs.readFileSync(path.join(docs, ".openspec.yaml"), "utf8");
    assert.match(meta, /^preset: aihero$/m);
    assert.doesNotMatch(meta, /skip_specs/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("classify-schema --promote refuses after apply has started", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-started-"));
  linkCollection(tmp);
  try {
    const dir = path.join(tmp, "openspec", "changes", "fix-login");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: bugfix\n");
    fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(dir, "tasks.md"), "- [x] reproduce\n- [ ] fix\n");
    const res = runCli(["classify-schema", "--promote", "fix-login", "--repo", tmp]);
    assert.equal(res.status, 1);
    assert.match(res.stderr, /apply has started/);
    assert.match(fs.readFileSync(path.join(dir, ".openspec.yaml"), "utf8"), /^preset: bugfix$/m);
    assert.equal(fs.existsSync(path.join(dir, "tasks.md")), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("golden-path presets run layout checks and request an agent verdict before apply", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-preflight-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const home = path.join(tmp, "home");
  const target = path.join(tmp, "target");
  fs.mkdirSync(home); fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  const osRun = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  osRun("init", "--tools", "none", "--force");
  execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], { env, stdio: "pipe" });
  for (const schema of ["bugfix", "docs-only"]) {
    osRun("new", "change", "gp-" + schema);
    const meta = path.join(target, "openspec", "changes", "gp-" + schema, ".openspec.yaml");
    fs.writeFileSync(meta, "preset: " + schema + "\n");
    const apply = JSON.parse(osRun("instructions", "apply", "--change", "gp-" + schema, "--json"));
    const before = (apply.lifecycle?.before || []).find((a) => a.id === "golden-path-preflight");
    assert.ok(before, schema + " missing preflight: " + JSON.stringify(apply.lifecycle));
    assert.equal(before.mode, "auto");
    assert.match(before.instructions, /check-layout/);
    assert.doesNotMatch(before.instructions, /--check-fit/);
    checkFitInstruction(before.instructions, schema);
    assert.match(before.instructions, /stop and run openspec-aihero classify-schema --promote/);
  }
  const aihero = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  assert.match(aihero, /x-promoted-from/);
  assert.match(aihero, /must be revisited after grilling/);
});

function checkFitInstruction(text, schema) {
  assert.match(text, /re-read the proposal and any delta specs/i);
  for (const phrase of ["a new capability", "a new API or endpoint", "an event", "a DB migration or schema change", "non-trivial design decisions"]) {
    assert.ok(text.includes(phrase), "missing disqualifier: " + phrase);
  }
  if (schema === "docs-only") assert.match(text, /any runtime code change/);
  assert.match(text, /one-line verdict with a reason/);
  assert.match(text, /If any disqualifier applies, stop and run openspec-aihero classify-schema --promote/);
}

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-mechanics-"));
  linkCollection(tmp);
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "sample");
  fs.mkdirSync(dir, { recursive: true });
  const meta = path.join(dir, ".openspec.yaml");
  fs.writeFileSync(meta, "preset: aihero" + String.fromCharCode(10) + "created: 2026-12-30" + String.fromCharCode(10));
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal");
  return { tmp, dir, meta, read: () => fs.readFileSync(meta, "utf8"),
    run: (...args) => runCli(["classify-schema", "--repo", tmp, ...args]) };
}

test("classify-schema lists golden-path criteria from linked schema descriptions", (t) => {
  const f = fixture(t);
  const before = f.read();
  const listed = f.run("--json");
  assert.equal(listed.status, 0, listed.stdout + listed.stderr);
  const schemas = JSON.parse(listed.stdout).schemas;
  assert.deepEqual(schemas.map((x) => x.name).sort(), ["bugfix", "docs-only"]);
  for (const item of schemas) {
    assert.ok(item.matchWhen.length > 0);
    assert.ok(item.disqualifiers.length > 0);
  }

  const collection = path.join(f.tmp, "collection");
  fs.cpSync(path.join(REPO_ROOT, "presets"), path.join(collection, "presets"), { recursive: true });
  fs.cpSync(path.join(REPO_ROOT, "schemas"), path.join(collection, "schemas"), { recursive: true });
  const custom = path.join(collection, "schemas", "small-refactor");
  fs.cpSync(path.join(collection, "schemas", "bugfix"), custom, { recursive: true });
  const customFile = path.join(custom, "schema.yaml");
  const doc = parse(fs.readFileSync(customFile, "utf8"));
  doc.name = "small-refactor";
  doc.description = "Golden-path schema. Match when: an internal rename. Disqualifiers: public behavior changes.";
  fs.writeFileSync(customFile, stringify(doc));
  fs.writeFileSync(path.join(collection, "presets", "small-refactor.yaml"), "schema: small-refactor\n");
  linkCollection(f.tmp, ["aihero", "bugfix", "docs-only", "small-refactor"], collection);

  const local = path.join(f.tmp, "openspec", "schemas", "small-refactor");
  fs.mkdirSync(local, { recursive: true });
  fs.writeFileSync(path.join(local, "schema.yaml"), stringify({ ...doc, description: "Golden-path schema. Local override ignored." }));
  const localOnly = path.join(f.tmp, "openspec", "schemas", "local-only");
  fs.mkdirSync(localOnly, { recursive: true });
  fs.writeFileSync(path.join(localOnly, "schema.yaml"), stringify({ ...doc, name: "local-only" }));

  const out = f.run();
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /small-refactor/);
  assert.match(out.stdout, /Match when: an internal rename/);
  assert.match(out.stdout, /Disqualifiers: public behavior changes/);
  assert.doesNotMatch(out.stdout, /Local override ignored|local-only/);
  assert.equal(f.read(), before);

  const promoted = f.run("--schema", "small-refactor", "--change", "sample");
  assert.equal(promoted.status, 0, promoted.stdout + promoted.stderr);
  assert.equal(f.run("--promote", "sample").status, 0);
});

test("classify-schema records the reason for switching and promoting", (t) => {
  const f = fixture(t);
  const reason = 'Only docs change: "README" # no behavior';
  let res = f.run("--change", "sample", "--schema", "docs-only", "--reason", reason, "--json");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  let meta = parse(f.read());
  assert.equal(meta.preset, "docs-only");
  assert.equal(meta.skip_specs, true);
  assert.equal(meta["x-classification-reason"], reason);

  res = f.run("--promote", "sample", "--reason", "Now also changes stored data");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  meta = parse(f.read());
  assert.equal(meta.preset, "aihero");
  assert.equal(meta["x-promoted-from"], "docs-only");
  assert.equal(meta["x-classification-reason"], "Now also changes stored data");
  assert.equal(f.read().split("x-classification-reason:").length - 1, 1);
});

test("classify-schema rejects invalid switches and removed matching options", (t) => {
  const f = fixture(t);
  const before = f.read();
  const unknown = f.run("--change", "sample", "--schema", "unknown", "--json");
  assert.equal(unknown.status, 1);
  assert.match(JSON.parse(unknown.stdout).error, /Unknown schema/);
  assert.equal(f.run("--change", "sample", "--schema", "bugfix", "--reason", " ").status, 1);
  assert.equal(f.run("--change", "sample", "--reason", "no schema").status, 1);
  assert.equal(f.run("--check-fit", "--change", "sample").status, 2);
  assert.equal(f.run("--change", "sample", "--switch", "bugfix").status, 2);
  assert.equal(f.read(), before);

  fs.writeFileSync(f.meta, "preset: bugfix" + String.fromCharCode(10));
  fs.mkdirSync(path.join(f.dir, "tickets"));
  fs.writeFileSync(path.join(f.dir, "tickets", "01.md"), "- [x] Implemented");
  const refused = f.run("--promote", "sample", "--reason", "Needs design");
  assert.equal(refused.status, 1);
  assert.equal(f.read(), "preset: bugfix" + String.fromCharCode(10));
});

test("schema instructions and README describe agentic classification", () => {
  for (const [schema, artifacts] of Object.entries({ bugfix: ["specs", "tasks"], "docs-only": ["tasks"] })) {
    const doc = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", schema, "schema.yaml"), "utf8"));
    for (const id of artifacts) checkFitInstruction(doc.artifacts.find((a) => a.id === id).instruction, schema);
  }
  const aihero = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8"));
  const proposal = aihero.artifacts.find((a) => a.id === "proposal").instruction;
  assert.match(proposal, /Judge this proposal against each golden-path schema's match criteria and disqualifiers/);
  assert.match(proposal, /state a one-line reason/);
  assert.match(proposal, /classify-schema --repo . --change <id> --schema <name> --reason/);
  assert.match(proposal, /When in doubt, stay on/);
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /judgment quality is covered by future agentic evals/);
});

test("promote records the promotion and says golden-path delta specs must be revisited", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-promote-"));
  linkCollection(tmp);
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "fix-it");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: bugfix\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n");
  const out = runCli(["classify-schema", "--promote", "fix-it", "--repo", tmp, "--json"]);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(JSON.parse(out.stdout).message, /Existing delta specs came from the golden path and must be revisited after grilling/);
  assert.match(fs.readFileSync(path.join(dir, ".openspec.yaml"), "utf8"), /^x-promoted-from: bugfix$/m);
});


test("bugfix specs instruction requires a 50-character Purpose for a new capability", async () => {
  const fs = await import("node:fs");
  const assert = (await import("node:assert/strict")).default;
  const schema = fs.readFileSync(new URL("../schemas/bugfix/schema.yaml", import.meta.url), "utf8");
  assert.ok(schema.includes("A new capability's spec needs a " + String.fromCharCode(96) + "## Purpose" + String.fromCharCode(96) + " of at least 50 characters"));
});

test("proposal instructions tell agents not to duplicate existing metadata keys", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-metadata-"));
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
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nUpdate documentation for readers.\n");
  execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "edit-docs", "--schema", "docs-only", "--reason", "Documentation only"], { env, stdio: "pipe" });
  const docs = JSON.parse(execFileSync(OPENSPEC_BIN, ["instructions", "proposal", "--change", "edit-docs", "--json"], { cwd: target, env, encoding: "utf8" }));
  assert.ok(docs.instruction.includes("Make sure \x60.openspec.yaml\x60 has \x60skip_specs: true\x60 (classification normally sets it; don't add a second copy)"), docs.instruction);
  const raw = fs.readFileSync(path.join(dir, ".openspec.yaml"), "utf8");
  assert.equal(raw.split("\n").filter((line) => line.startsWith("skip_specs:")).length, 1);
  for (const schema of ["bugfix", "docs-only"]) {
    const doc = parse(fs.readFileSync(path.join(REPO_ROOT, "schemas", schema, "schema.yaml"), "utf8"));
    const instruction = doc.artifacts.find((a) => a.id === "proposal").instruction;
    const line = instruction.split("\n").find((l) => l.includes("skip_specs") && /make sure/i.test(l));
    assert.ok(line, schema);
    assert.match(line, /make sure/i, schema);
    assert.ok(line.includes("don't add a second copy"), schema);
    assert.doesNotMatch(line, /\bset \x60skip_specs/i, schema);
  }
});
