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

test("preset delivers change.archive.before lifecycle trigger and archive-promote numbers ADRs + merges glossary", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-07-"));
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

    // Real OpenSpec resolves the preset's lifecycle trigger and validates config/lifecycle
    const lcOut = execFileSync(OPENSPEC_BIN, ["lifecycle", "actions"], { cwd: target, encoding: "utf8" });
    assert.match(lcOut, /change\.archive\.before/);
    assert.match(lcOut, /archive-promote \(auto\)/);
    execFileSync(OPENSPEC_BIN, ["validate", "--all"], { cwd: target, stdio: "pipe" });

    // Behavioral check on archive-promote CLI
    execFileSync(OPENSPEC_BIN, ["new", "change", "promo"], { cwd: target, stdio: "pipe" });
    const cDir = path.join(target, "openspec", "changes", "promo");
    fs.mkdirSync(path.join(target, "docs", "adr"), { recursive: true });
    fs.writeFileSync(path.join(target, "docs", "adr", "0002-existing.md"), "# Existing\nStatus: Accepted\n");
    fs.writeFileSync(path.join(target, "GLOSSARY.md"), "# Shop\n\nSells things.\n\n## Language\n\n**Order**:\nOld.\n");

    fs.mkdirSync(path.join(cDir, "adrs"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "adrs", "use-grpc.md"), "# Use gRPC\nStatus: Accepted\n");
    fs.writeFileSync(path.join(cDir, "adrs", "use-soap.md"), "# Use SOAP\nStatus: Rejected\n");
    fs.writeFileSync(path.join(cDir, "glossary-delta.md"), "## ADDED Terms\n\n**Invoice**:\nA bill.\n\n## MODIFIED Terms\n\n**Order**:\nUpdated.\n");

    const out = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "archive-promote", "--repo", target, "--change", "promo", "--json"], { encoding: "utf8" }));
    assert.equal(out.ok, true);
    assert.equal(out.promotedAdrs.length, 1);
    assert.deepEqual(out.skippedAdrs, ["use-soap.md"]);
    assert.ok(fs.existsSync(path.join(target, "docs", "adr", "0003-use-grpc.md")));
    assert.equal(fs.existsSync(path.join(cDir, "adrs", "use-grpc.md")), false);
    const glossary = fs.readFileSync(path.join(target, "GLOSSARY.md"), "utf8");
    assert.match(glossary, /\*\*Invoice\*\*:/);
    assert.match(glossary, /Updated\./);
    assert.match(glossary, /^# Shop\n/); assert.ok(glossary.includes("Sells things."));
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

function archiveFixture(t) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-archive-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  const osRun = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const cli = (...args) => {
    try {
      const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { status: 0, stdout, stderr: "" };
    } catch (e) {
      return { status: e.status ?? 1, stdout: e.stdout?.toString() || "", stderr: e.stderr?.toString() || "" };
    }
  };
  osRun("init", "--tools", "none", "--force");
  assert.equal(cli("setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  osRun("new", "change", "finish-me");
  const dir = path.join(target, "openspec", "changes", "finish-me");
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nThis change provides a sufficiently detailed reason for testing the archive command.\n\n## What Changes\n\n- Add a health endpoint.\n\n## Capabilities\n\n### New Capabilities\n\n- health: Health endpoint.\n");
  const specs = path.join(dir, "specs", "health");
  fs.mkdirSync(specs, { recursive: true });
  fs.writeFileSync(path.join(specs, "spec.md"), "# Spec Delta\n\n## Purpose\nProvides a health endpoint for monitoring service availability.\n\n## ADDED Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  fs.mkdirSync(path.join(dir, "tickets"));
  const ticket = path.join(dir, "tickets", "01-health.md");
  fs.writeFileSync(ticket, "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  fs.mkdirSync(path.join(dir, "adrs"));
  fs.writeFileSync(path.join(dir, "adrs", "use-health.md"), "# Use health checks\n\nStatus: Accepted\n");
  fs.writeFileSync(path.join(dir, "glossary-delta.md"), "## ADDED Terms\n\n**Health**:\nService availability.\n");
  fs.writeFileSync(path.join(dir, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n- ### Requirement: Health endpoint\n");
  return { sandbox, target, dir, ticket, env, cli, osRun };
}

test("archive confirms before changing files and completes promotion and OpenSpec archive", (t) => {
  const f = archiveFixture(t);
  const unconfirmed = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--json");
  assert.equal(unconfirmed.status, 1);
  assert.match(JSON.parse(unconfirmed.stdout).error, /--yes/);
  assert.equal(fs.existsSync(path.join(f.target, "docs", "adr")), false);

  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const result = JSON.parse(out.stdout);
  assert.deepEqual(result.steps.slice(0, 3).map((s) => s.step), ["change.archive.before:changeset-check-archive-order", "change.archive.before:archive-promote", "openspec archive"]);
  assert.equal(fs.existsSync(f.dir), false);
  assert.ok(fs.existsSync(path.join(f.target, "docs", "adr", "0001-use-health.md")));
  assert.match(fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8"), /\*\*Health\*\*:/);
  assert.ok(fs.existsSync(path.join(f.target, "openspec", "specs", "health", "spec.md")));

  assert.match(fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8"), /openspec-aihero archive --repo \. --change <id>/);
  assert.match(f.osRun("lifecycle", "actions", "--at", "change.archive.before", "--json"), /openspec-aihero archive --repo \. --change <change-id>/);
});

test("archive stops on incomplete tasks or failed promotion", (t) => {
  const f = archiveFixture(t);
  fs.writeFileSync(f.ticket, "# 01: Health\n\n**Status:** in-progress\n\n- [ ] Health works\n");
  const incomplete = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--json");
  assert.equal(incomplete.status, 1);
  assert.match(JSON.parse(incomplete.stdout).error, /incomplete task/);
  assert.equal(fs.existsSync(path.join(f.target, "docs", "adr")), false);
  assert.ok(fs.existsSync(f.dir));

  fs.writeFileSync(f.ticket, "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  fs.mkdirSync(path.join(f.target, "GLOSSARY.md"));
  const failed = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(failed.status, 1);
  const result = JSON.parse(failed.stdout);
  assert.equal(result.failedStep, "preflight");
  assert.match(result.error, /GLOSSARY\.md is a directory/);
  assert.ok(fs.existsSync(f.dir));
  assert.equal(fs.existsSync(path.join(f.target, "openspec", "specs", "health", "spec.md")), false);
});

test("archive reports an OpenSpec archive failure without running later steps", (t) => {
  const f = archiveFixture(t);
  const fake = path.join(f.sandbox, "openspec-fail");
  fs.writeFileSync(fake, "#!" + process.execPath + "\n" +
    "const {spawnSync}=require('node:child_process');\n" +
    "if(process.argv[2]==='archive'){console.error('simulated archive failure');process.exit(3);}\n" +
    "const r=spawnSync(" + JSON.stringify(OPENSPEC_BIN) + ",process.argv.slice(2),{stdio:'inherit'});process.exit(r.status??1);\n", { mode: 0o755 });
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json", "--openspec-bin", fake);
  assert.equal(out.status, 1);
  const result = JSON.parse(out.stdout);
  assert.equal(result.failedStep, "openspec archive");
  assert.match(result.error, /simulated archive failure/);
  assert.deepEqual(result.steps.map((s) => s.step), ["change.archive.before:changeset-check-archive-order", "change.archive.before:archive-promote", "openspec archive"]);
  assert.ok(fs.existsSync(f.dir));
});

test("preset delivers the auto change.apply.before preflight with check-layout and spec coverage", (t) => {
  const f = archiveFixture(t);
  const out = f.osRun("lifecycle", "actions", "--at", "change.apply.before", "--json");
  assert.match(out, /change\.apply\.before/);
  assert.match(out, /apply-preflight/);
  assert.match(out, /openspec-aihero check-layout --repo \. --change <change-id>/);
  assert.doesNotMatch(out, /classify-schema --check-fit/);
  assert.match(out, /check-spec-coverage --repo \. --change <change-id>/);
  assert.match(out, /"mode": "auto"/);

  const dir = f.dir;
  fs.mkdirSync(path.join(f.target, ".scratch"));
  const blocked = f.cli("check-layout", "--repo", f.target, "--change", "finish-me");
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /\.scratch/);
  fs.rmSync(path.join(f.target, ".scratch"), { recursive: true });
  assert.equal(f.cli("check-layout", "--repo", f.target, "--change", "finish-me").status, 0);
  assert.ok(dir);
});

test("archive preflight refuses a layout violation before promoting or archiving", (t) => {
  const f = archiveFixture(t);
  fs.mkdirSync(path.join(f.target, ".scratch"));
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /Layout check failed/);
  assert.ok(fs.existsSync(f.dir));
  assert.equal(fs.existsSync(path.join(f.target, "docs", "adr")), false);
});

test("archive restores promoted ADRs and glossary when the delta merge fails", (t) => {
  const f = archiveFixture(t);
  const glossary = path.join(f.target, "GLOSSARY.md");
    fs.writeFileSync(glossary, "# Shop\n\nSells things.\n\n## Language\n\n**Existing**:\nOriginal term.\n");
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## ADDED Terms\n\n**Added**:\nNew term.\n");
  fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n- ### Requirement: Missing\n");
  const spec = path.join(f.dir, "specs", "health", "spec.md");
  fs.writeFileSync(spec, "# Spec Delta\n\n## Purpose\nHealth endpoint behavior for monitoring service availability in production.\n\n## MODIFIED Requirements\n\n### Requirement: Missing\nThe service SHALL change.\n\n#### Scenario: Changed\n- **WHEN** called\n- **THEN** changed\n");
  fs.writeFileSync(f.ticket, "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  const beforeGlossary = fs.readFileSync(glossary, "utf8");
  const beforeAdr = fs.readFileSync(path.join(f.dir, "adrs", "use-health.md"), "utf8");
  const docsAdr = path.join(f.target, "docs", "adr");
  const beforeDocs = fs.existsSync(docsAdr) ? fs.readdirSync(docsAdr).sort() : null;

  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /restored/);
  assert.ok(fs.existsSync(f.dir));
  assert.equal(fs.readFileSync(path.join(f.dir, "adrs", "use-health.md"), "utf8"), beforeAdr);
  assert.equal(fs.readFileSync(glossary, "utf8"), beforeGlossary);
  const afterDocs = fs.existsSync(docsAdr) ? fs.readdirSync(docsAdr).sort() : null;
  assert.deepEqual(afterDocs, beforeDocs);
});

test("archive preflight refuses missing spec coverage before promoting", (t) => {
  const f = archiveFixture(t);
  fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n");
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /Spec coverage check failed/);
  assert.ok(fs.existsSync(f.dir));
  assert.equal(fs.existsSync(path.join(f.target, "docs", "adr")), false);
});

test('archive restores promoted ADRs when promotion throws a filesystem error', (t) => {
  const f = archiveFixture(t);
  const docs = path.join(f.target, 'docs');
  fs.rmSync(docs, { recursive: true, force: true });
  fs.writeFileSync(docs, 'not a directory');
  const adr = path.join(f.dir, 'adrs', 'use-health.md');
  const beforeAdr = fs.readFileSync(adr, 'utf8');
  const out = f.cli('archive', '--repo', f.target, '--change', 'finish-me', '--yes', '--json');
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.equal(JSON.parse(out.stdout).failedStep, 'change.archive.before:archive-promote');
  assert.ok(fs.existsSync(f.dir));
  assert.equal(fs.readFileSync(adr, 'utf8'), beforeAdr);
  assert.equal(fs.readFileSync(docs, 'utf8'), 'not a directory');
});

test("archive prints the rollback note on its own line after OpenSpec output", (t) => {
  const f = archiveFixture(t);
  const spec = path.join(f.dir, "specs", "health", "spec.md");
  fs.writeFileSync(spec, "# Spec Delta\n\n## Purpose\nHealth endpoint behavior for monitoring service availability in production.\n\n## MODIFIED Requirements\n\n### Requirement: Missing\nThe service SHALL change.\n\n#### Scenario: Changed\n- **WHEN** called\n- **THEN** changed\n");
  fs.writeFileSync(f.ticket, "# 01: Health\n\n**Status:** done\n\n- [x] Health works\n");
  fs.writeFileSync(path.join(f.dir, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n- ### Requirement: Missing\n");
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 1, out.stdout + out.stderr);
  const error = JSON.parse(out.stdout).error;
  const lines = error.split("\n");
  assert.ok(lines.length >= 2, error);
  assert.equal(lines.at(-1), "Promoted ADRs and glossary changes were restored.");
});

const GLOSSARY = [
  "# Shop",
  "",
  "Sells things to people.",
  "",
  "## Language",
  "",
  "**Order**:",
  "A request from a **Customer**.",
  "_Avoid_: Purchase",
  "",
  "### People",
  "",
  "**Customer**:",
  "A person who places an **Order**.",
  "_Avoid_: Client",
  "",
].join("\n");

function glossaryFixture(t) {
  const f = archiveFixture(t);
  fs.writeFileSync(path.join(f.target, "GLOSSARY.md"), GLOSSARY);
  return f;
}

function promote(f) {
  return f.cli("archive-promote", "--repo", f.target, "--change", "finish-me", "--json");
}

test("glossary delta merges ADDED, MODIFIED, REMOVED, and RENAMED terms in place", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), [
    "# Glossary Delta",
    "",
    "## ADDED Terms",
    "",
    "**Invoice**:",
    "A bill for an **Order**.",
    "_Avoid_: Bill",
    "",
    "### People",
    "",
    "**Buyer**:",
    "Someone who buys.",
    "",
    "### Shipping",
    "",
    "**Shipment**:",
    "Goods sent for an **Order**.",
    "",
    "## MODIFIED Terms",
    "",
    "**Order**:",
    "A confirmed request from a **Customer**.",
    "_Avoid_: Purchase",
    "",
    "## RENAMED Terms",
    "",
    "FROM: Customer",
    "TO: Client",
    "",
  ].join("\n"));
  const out = promote(f);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const got = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  assert.ok(got.startsWith("# Shop\n\nSells things to people.\n\n## Language\n"));
  assert.ok(got.includes("**Order**:\nA confirmed request from a **Customer**.\n_Avoid_: Purchase"));
  assert.ok(got.includes("_Avoid_: Bill"));
  assert.ok(got.includes("### People\n"));
  assert.ok(got.includes("**Client**:\nA person who places an **Order**."));
  assert.ok(got.includes("**Buyer**:"));
  assert.ok(got.includes("### Shipping\n"));
  assert.ok(got.includes("**Shipment**:"));
  assert.ok(!got.includes("**Customer**:"));
  assert.ok(got.indexOf("**Invoice**:") < got.indexOf("### People"));
  assert.ok(got.indexOf("**Buyer**:") > got.indexOf("### People"));
});

test("glossary delta removes a term and leaves the rest byte-identical", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## REMOVED Terms\n\n**Customer**:\n");
  const out = promote(f);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const got = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  const expected = GLOSSARY.replace("**Customer**:\nA person who places an **Order**.\n_Avoid_: Client\n", "");
  assert.equal(got, expected);
});

test("glossary delta failures are all-or-nothing", (t) => {
  const cases = [
    ["## ADDED Terms\n\n**Order**:\nAgain.\n", /ADDED term already exists/],
    ["## MODIFIED Terms\n\n**Missing**:\nNo.\n", /MODIFIED term is missing/],
    ["## REMOVED Terms\n\n**Missing**:\n", /REMOVED term is missing/],
    ["## RENAMED Terms\n\nFROM: Missing\nTO: Other\n", /RENAMED term is missing/],
    ["## RENAMED Terms\n\nFROM: Customer\nTO: Order\n", /RENAMED target already exists/],
    ["### Order\nOld format.\n", /no glossary operations/],
  ];
  for (const [delta, pattern] of cases) {
    const f = glossaryFixture(t);
    fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), delta);
    const before = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
    const out = promote(f);
    assert.equal(out.status, 1, delta);
    assert.match(out.stdout + out.stderr, pattern);
    assert.equal(fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8"), before);
    assert.ok(fs.existsSync(path.join(f.dir, "adrs", "use-health.md")));
  }
});

test("glossary delta refuses GLOSSARY-MAP.md", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.target, "GLOSSARY-MAP.md"), "# Glossary Map\n");
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## ADDED Terms\n\n**Invoice**:\nA bill.\n");
  const before = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  const out = promote(f);
  assert.equal(out.status, 1);
  assert.match(out.stdout + out.stderr, /multi-context glossaries not supported yet/);
  assert.equal(fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8"), before);
});

test("glossary delta creates a root glossary in the AI Hero shape when none exists", (t) => {
  const f = archiveFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## ADDED Terms\n\n**Health**:\nService availability.\n_Avoid_: Uptime\n");
  const out = promote(f);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const got = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  assert.match(got, /^# .+\n\nDomain terms for .+\.\n\n## Language\n/);
  assert.ok(got.includes("**Health**:\nService availability.\n_Avoid_: Uptime"));
  assert.doesNotMatch(got, /TBD|TODO|<explicit answer/);
});

test("archive preflight rejects an invalid glossary delta before promoting", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## ADDED Terms\n\n**Order**:\nAgain.\n");
  const before = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(out.status, 1, out.stdout + out.stderr);
  const result = JSON.parse(out.stdout);
  assert.equal(result.failedStep, "preflight");
  assert.match(result.error, /ADDED term already exists/);
  assert.equal(fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8"), before);
  assert.ok(fs.existsSync(path.join(f.dir, "adrs", "use-health.md")));
});

test("archive restores a merged glossary when OpenSpec archive fails", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), "## ADDED Terms\n\n**Invoice**:\nA bill.\n");
  const before = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  const fake = path.join(f.sandbox, "openspec-fail");
  fs.writeFileSync(fake, "#!" + process.execPath + "\n" +
    "const {spawnSync}=require('node:child_process');\n" +
    "if(process.argv[2]==='archive'){console.error('simulated archive failure');process.exit(3);}\n" +
    "const r=spawnSync(" + JSON.stringify(OPENSPEC_BIN) + ",process.argv.slice(2),{stdio:'inherit'});process.exit(r.status??1);\n", { mode: 0o755 });
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json", "--openspec-bin", fake);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /restored/);
  assert.equal(fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8"), before);
});

test("glossary delta places ADDED terms by ### subheading and rejects Group lines", (t) => {
  const f = glossaryFixture(t);
  fs.writeFileSync(path.join(f.dir, "glossary-delta.md"), [
    "## ADDED Terms",
    "",
    "**Invoice**:",
    "A bill for an **Order**.",
    "",
    "### People",
    "",
    "**Buyer**:",
    "Someone who buys.",
    "",
    "**Seller**:",
    "Someone who sells.",
    "",
    "### Shipping",
    "",
    "**Shipment**:",
    "Goods sent for an **Order**.",
    "",
  ].join("\n"));
  const out = promote(f);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const got = fs.readFileSync(path.join(f.target, "GLOSSARY.md"), "utf8");
  assert.ok(got.indexOf("**Invoice**:") < got.indexOf("### People"));
  assert.ok(got.indexOf("**Buyer**:") > got.indexOf("### People"));
  assert.ok(got.indexOf("**Seller**:") > got.indexOf("**Buyer**:"));
  assert.ok(got.indexOf("**Seller**:") < got.indexOf("### Shipping"));
  assert.ok(got.indexOf("**Shipment**:") > got.indexOf("### Shipping"));
  assert.ok(got.includes("Sells things to people."));

  const g = glossaryFixture(t);
  fs.writeFileSync(path.join(g.dir, "glossary-delta.md"), "## ADDED Terms\n\nGroup: People\n\n**Buyer**:\nSomeone who buys.\n");
  const before = fs.readFileSync(path.join(g.target, "GLOSSARY.md"), "utf8");
  const bad = promote(g);
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout + bad.stderr, /Group: lines are not supported/);
  assert.equal(fs.readFileSync(path.join(g.target, "GLOSSARY.md"), "utf8"), before);
});

test("archive preflight and archive-promote refuse a short Purpose on a new capability", (t) => {
  const f = archiveFixture(t);
  const spec = path.join(f.dir, "specs", "health", "spec.md");
  fs.writeFileSync(spec, "# Spec Delta\n\n## Purpose\nHealth.\n\n## ADDED Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  const archived = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.equal(archived.status, 1, archived.stdout + archived.stderr);
  assert.equal(JSON.parse(archived.stdout).failedStep, "preflight");
  assert.match(archived.stdout, /specs\/health\/spec\.md/);
  assert.match(archived.stdout, /Expand the Purpose to at least 50 characters/);
  assert.ok(fs.existsSync(path.join(f.dir, "adrs", "use-health.md")));

  const promoted = f.cli("archive-promote", "--repo", f.target, "--change", "finish-me", "--json");
  assert.equal(promoted.status, 1, promoted.stdout + promoted.stderr);
  assert.match(promoted.stdout + promoted.stderr, /Expand the Purpose to at least 50 characters/);
  assert.ok(fs.existsSync(path.join(f.dir, "adrs", "use-health.md")));
});

test("archive allows a short Purpose when the capability already exists", (t) => {
  const f = archiveFixture(t);
  const main = path.join(f.target, "openspec", "specs", "health");
  fs.mkdirSync(main, { recursive: true });
  fs.writeFileSync(path.join(main, "spec.md"), "# health\n\n## Purpose\nExisting health capability used by the service for monitoring.\n\n## Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  fs.writeFileSync(path.join(f.dir, "specs", "health", "spec.md"), "# Spec Delta\n\n## Purpose\nHealth.\n\n## MODIFIED Requirements\n\n### Requirement: Health endpoint\nThe service SHALL return a successful health response quickly.\n\n#### Scenario: Health requested\n- **WHEN** a client requests health\n- **THEN** the service returns 200\n");
  const out = f.cli("archive", "--repo", f.target, "--change", "finish-me", "--yes", "--json");
  assert.doesNotMatch(out.stdout + out.stderr, /Purpose length check failed/);
});

test("archive names duplicate metadata keys and preserves other preset errors", (t) => {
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
      const stdout = execFileSync(process.execPath, [CLI_BIN, "archive", "--repo", target, "--change", "edit-docs", ...["--yes"]], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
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

test("archive-promote rejects duplicate metadata before promoting and accepts corrected metadata", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-promote-duplicate-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, "openspec", "changes", "add-health");
  fs.mkdirSync(path.join(dir, "adrs"), { recursive: true });
  const meta = path.join(dir, ".openspec.yaml");
  const adr = path.join(dir, "adrs", "health.md");
  fs.writeFileSync(adr, "# Health\n\nStatus: Accepted\n");
  const duplicate = "preset: aihero\nskip_specs: true\nskip_specs: true\n";
  fs.writeFileSync(meta, duplicate);
  // Another preflight would also fail; the duplicate-key error must come first.
  fs.writeFileSync(path.join(dir, "glossary-delta.md"), "invalid glossary\n");
  const run = (...extra) => {
    try {
      const stdout = execFileSync(process.execPath, [CLI_BIN, "archive-promote", "--repo", root, "--change", "add-health", ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { status: 0, stdout, stderr: "" };
    } catch (err) {
      return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
    }
  };
  const expected = "Duplicate key 'skip_specs' in " + meta;
  const human = run();
  assert.equal(human.status, 1);
  assert.ok(human.stderr.includes(expected), human.stderr);
  const json = run("--json");
  assert.equal(json.status, 1);
  const data = JSON.parse(json.stdout);
  assert.equal(data.ok, false);
  assert.ok(data.error.includes(expected), json.stdout);
  assert.ok(fs.existsSync(adr));
  assert.equal(fs.existsSync(path.join(root, "docs", "adr")), false);
  assert.equal(fs.readFileSync(meta, "utf8"), duplicate);

  fs.unlinkSync(path.join(dir, "glossary-delta.md"));
  fs.writeFileSync(meta, "preset: aihero\nskip_specs: true\n");
  const fixed = run("--json");
  assert.equal(fixed.status, 0, fixed.stdout + fixed.stderr);
  assert.equal(JSON.parse(fixed.stdout).promotedAdrs.length, 1);
  assert.equal(fs.existsSync(adr), false);
});
