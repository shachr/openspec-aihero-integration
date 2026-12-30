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

test("classify-schema switches preset in .openspec.yaml on single match and OpenSpec resolves the switched schema", () => {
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
    const docsOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "edit-readme", "--json"], { encoding: "utf8" }));
    assert.equal(docsOut.switched, true);
    assert.equal(docsOut.targetSchema, "docs-only");
    const docsStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "edit-readme", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(docsStatus.schemaName, "docs-only");
    assert.deepEqual(docsStatus.artifacts.map((a) => a.id), ["proposal", "tasks"]);

    // Bugfix -> switches to preset: bugfix (proposal -> specs -> tasks)
    execFileSync(OPENSPEC_BIN, ["new", "change", "fix-parser"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "fix-parser", "proposal.md"), "# Proposal\nFix a regression bug where parser crashes on empty input.\n");
    const bugOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "fix-parser", "--json"], { encoding: "utf8" }));
    assert.equal(bugOut.switched, true);
    assert.equal(bugOut.targetSchema, "bugfix");
    const bugStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "fix-parser", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(bugStatus.schemaName, "bugfix");

    // Feature -> stays on aihero
    execFileSync(OPENSPEC_BIN, ["new", "change", "new-billing"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "new-billing", "proposal.md"), "# Proposal\nAdd new billing API endpoint and DB migration.\n");
    const featOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "new-billing", "--json"], { encoding: "utf8" }));
    assert.equal(featOut.switched, false);
    assert.equal(featOut.targetSchema, "aihero");
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});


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

test("classify-schema --check-fit blocks strong golden-path mismatches and skips aihero", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-fit-"));
  try {
    const dir = path.join(tmp, "openspec", "changes", "fix-login");
    fs.mkdirSync(path.join(dir, "specs", "auth"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: bugfix\n");
    fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n### New Capabilities\n\n- none\n\n### Modified Capabilities\n\n- auth\n");
    fs.writeFileSync(path.join(dir, "specs", "auth", "spec.md"), "## MODIFIED Requirements\n\n### Requirement: Login\nThe system SHALL reject bad passwords.\n");
    assert.equal(runCli(["classify-schema", "--check-fit", "--change", "fix-login", "--repo", tmp]).status, 0);

    fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n### New Capabilities\n\n- billing: invoices\n");
    let res = runCli(["classify-schema", "--check-fit", "--change", "fix-login", "--repo", tmp]);
    assert.equal(res.status, 1);
    assert.match(res.stderr, /--promote fix-login/);

    fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n### New Capabilities\n\n- none\n");
    fs.writeFileSync(path.join(dir, "specs", "auth", "spec.md"), "## ADDED Requirements\n\n### Requirement: Export\nThe system SHALL add a new endpoint for export and a database migration.\n");
    res = runCli(["classify-schema", "--check-fit", "--change", "fix-login", "--repo", tmp]);
    assert.equal(res.status, 1);
    assert.match(res.stderr, /migration/);

    fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
    res = runCli(["classify-schema", "--check-fit", "--change", "fix-login", "--repo", tmp, "--json"]);
    assert.equal(res.status, 0);
    assert.equal(JSON.parse(res.stdout).skipped, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("golden-path presets run layout and fit checks before apply", (t) => {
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
    assert.match(before.instructions, /classify-schema --check-fit/);
    assert.match(before.instructions, /stop and run openspec-aihero classify-schema --promote/);
  }
  const bugfix = fs.readFileSync(path.join(REPO_ROOT, "schemas", "bugfix", "schema.yaml"), "utf8");
  assert.equal(bugfix.split("run classify-schema --check-fit; if it fails, stop and run --promote").length - 1, 2);
  assert.equal(bugfix.split("needs non-trivial design decisions (alternatives, architecture)").length - 1, 2);
  const docs = fs.readFileSync(path.join(REPO_ROOT, "schemas", "docs-only", "schema.yaml"), "utf8");
  assert.equal(docs.split("run classify-schema --check-fit; if it fails, stop and run --promote").length - 1, 1);
  const aihero = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  assert.match(aihero, /x-promoted-from/);
  assert.match(aihero, /must be revisited after grilling/);
});

test("promote records the promotion and says golden-path delta specs must be revisited", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-promote-"));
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

function proposalFitFixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-proposal-fit-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "sample");
  fs.mkdirSync(dir, { recursive: true });
  return (preset, proposal) => {
    fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: " + preset + "\n");
    fs.writeFileSync(path.join(dir, "proposal.md"), proposal);
    const out = runCli(["classify-schema", "--check-fit", "--change", "sample", "--repo", tmp, "--json"]);
    return { status: out.status, body: JSON.parse(out.stdout) };
  };
}

const fitProposal = (what, extra = "") =>
  "# Proposal: sample\n\n## Why\n\nUsers need this update to the todo app.\n\n## What Changes\n\n- " + what +
  "\n\n## Capabilities\n\n### New Capabilities\n\n- none\n\n### Modified Capabilities\n\n- todos\n\n## Impact\n\n" + extra + "\n";

test("fit check rejects a docs-only proposal that adds a new API endpoint", (t) => {
  const check = proposalFitFixture(t);
  const res = check("docs-only", fitProposal("Add a new API endpoint"));
  assert.equal(res.status, 1);
  assert.match(res.body.message, /--promote sample/);
  assert.ok(res.body.signals.some((s) => /What Changes mentions a new API or endpoint/.test(s)));
});

test("fit check detects every disqualifier in What Changes", (t) => {
  const check = proposalFitFixture(t);
  const cases = [
    ["Introduce a new capability for saved views", /new capability/],
    ["Add an authenticated REST API", /new API or endpoint/],
    ["Create endpoints for todos", /new API or endpoint/],
    ["Publish a todo-completed event", /an event/],
    ["Add new events for todo changes", /an event/],
    ["Run a DB migration", /DB migration or schema change/],
    ["Change the database schema", /DB migration or schema change/],
    ["Add a database column for tags", /DB migration or schema change/],
    ["Needs non-trivial design decisions", /non-trivial design decisions/],
    ["Evaluate alternatives for storing todos", /non-trivial design decisions/],
    ["Change the architecture of the todo app", /non-trivial design decisions/],
  ];
  for (const preset of ["bugfix", "docs-only"]) {
    for (const [text, expected] of cases) {
      const res = check(preset, fitProposal(text));
      assert.equal(res.status, 1, preset + ": " + text + " => " + JSON.stringify(res.body));
      assert.ok(res.body.signals.some((s) => expected.test(s)), preset + ": " + text + " => " + JSON.stringify(res.body));
    }
  }
  for (const text of ["Update runtime code for todo sorting", "Fix the implementation", "Modify src/todos.js", "Include a runtime code change"]) {
    const docs = check("docs-only", fitProposal(text));
    assert.equal(docs.status, 1, text + " => " + JSON.stringify(docs.body));
    assert.ok(docs.body.signals.some((s) => /runtime code change/.test(s)), text);
    assert.equal(check("bugfix", fitProposal(text)).status, 0, "bugfix may change runtime code: " + text);
  }
});

test("fit check passes legitimate docs-only and bugfix proposals", (t) => {
  const check = proposalFitFixture(t);
  const cases = [
    ["docs-only", "Update README documentation for the todo app."],
    ["docs-only", "Add a README with the test command."],
    ["docs-only", "Document the existing todo API and its endpoints."],
    ["docs-only", "Describe the existing architecture of the todo app."],
    ["docs-only", "Update the code examples in the todo guide."],
    ["docs-only", "Update database documentation for todos."],
    ["docs-only", "Clarify the README with no runtime code changes."],
    ["bugfix", "Trim the search text and ignore whitespace-only searches for todos."],
    ["bugfix", "Fix the todo filter to prevent duplicate items and eventually show every todo."],
    ["bugfix", "Fix duplicate todo entries without a database migration."],
    ["bugfix", "Correct the response of the existing todo API endpoint."],
  ];
  for (const [preset, text] of cases) {
    const res = check(preset, fitProposal(text, "README.md"));
    assert.equal(res.status, 0, preset + ": " + text + " => " + JSON.stringify(res.body));
  }
  const negated = check("docs-only", fitProposal("Update the todo guide.\n- No new API endpoint.\n- No DB migration.\n- Runtime code remains unchanged."));
  assert.equal(negated.status, 0, JSON.stringify(negated.body));
  const mixed = check("docs-only", fitProposal("No DB migration and add a new API endpoint"));
  assert.equal(mixed.status, 1, JSON.stringify(mixed.body));
});

test("fit check limits the proposal scan to What Changes and otherwise scans the whole proposal", (t) => {
  const check = proposalFitFixture(t);
  const limited = check("bugfix", "# Proposal\n\n## Why\nThe previous database migration caused a bug.\n\n## What Changes\n\n### Details\n\n- Fix the todo date display.\n\n## Impact\n\n- Mentions a schema change in context.\n");
  assert.equal(limited.status, 0, JSON.stringify(limited.body));

  const fallbackBad = check("docs-only", "# Proposal\n\n## Why\nAdd a new API endpoint for todos.\n\n## Capabilities\n\n### New Capabilities\n");
  assert.equal(fallbackBad.status, 1);
  assert.ok(fallbackBad.body.signals.some((s) => /^proposal\.md mentions a new API or endpoint/.test(s)));

  const fallbackGood = check("docs-only", "# Proposal: todo\n\n## Why\nThe todo guide has a typo.\n\n## Capabilities\n\n### New Capabilities\n\n### Modified Capabilities\n");
  assert.equal(fallbackGood.status, 0, JSON.stringify(fallbackGood.body));
});
