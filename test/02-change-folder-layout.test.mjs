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

function runCli(args, input = undefined) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], {
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("check-layout passes on clean change folder and rejects .scratch/, specs/design.md clash, stray spec.md, and numbered ADRs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-02-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "feat-x"], { cwd: tmp, stdio: "pipe" });
    const cDir = path.join(tmp, "openspec", "changes", "feat-x");
    fs.mkdirSync(path.join(cDir, "adrs"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "adrs", "use-postgres.md"), "# ADR\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), "# Grilling\n");
    fs.writeFileSync(path.join(cDir, "glossary-delta.md"), "### Term\nDef\n");
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n");

    assert.equal(runCli(["check-layout", "--repo", tmp, "--change", "feat-x"]).status, 0);

    fs.writeFileSync(path.join(cDir, "adrs", "0001-numbered.md"), "# Bad\n");
    assert.equal(runCli(["check-layout", "--repo", tmp, "--change", "feat-x"]).status, 1);
    fs.unlinkSync(path.join(cDir, "adrs", "0001-numbered.md"));

    fs.mkdirSync(path.join(cDir, "specs"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "design.md"), "# Clash\n");
    assert.equal(runCli(["check-layout", "--repo", tmp, "--change", "feat-x"]).status, 1);
    fs.unlinkSync(path.join(cDir, "specs", "design.md"));

    fs.writeFileSync(path.join(cDir, "spec.md"), "# Stray\n");
    const stray = runCli(["check-layout", "--repo", tmp, "--change", "feat-x"]);
    assert.equal(stray.status, 1);
    assert.match(stray.stdout + stray.stderr, /Stray spec\.md/);
    fs.unlinkSync(path.join(cDir, "spec.md"));

    fs.mkdirSync(path.join(tmp, ".scratch"), { recursive: true });
    assert.equal(runCli(["check-layout", "--repo", tmp, "--change", "feat-x"]).status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("check-layout fails when tickets live outside openspec/changes/<id>/tickets/", (t) => {
  const f = fixture(t);
  const cDir = path.join(f.repo, "openspec", "changes", "feat-x");
  fs.mkdirSync(path.join(cDir, "tickets"), { recursive: true });
  fs.writeFileSync(path.join(cDir, "tickets", "01-first.md"), "# Ticket\n");
  fs.mkdirSync(path.join(cDir, "adrs"), { recursive: true });
  fs.writeFileSync(path.join(cDir, "adrs", "use-postgres.md"), "# ADR\n");
  const audit = () => f.run(["check-layout", "--repo", f.repo, "--change", "feat-x"]);
  assert.equal(audit().status, 0);

  fs.mkdirSync(path.join(cDir, "issues"), { recursive: true });
  fs.writeFileSync(path.join(cDir, "issues", "01-first.md"), "# Ticket\n");
  let out = audit();
  assert.equal(out.status, 1);
  assert.match(out.stderr, /Tickets outside tickets\/.*issues\//);
  fs.rmSync(path.join(cDir, "issues"), { recursive: true });

  fs.writeFileSync(path.join(cDir, "02-second.md"), "# Ticket\n");
  out = audit();
  assert.equal(out.status, 1);
  assert.match(out.stderr, /02-second\.md/);
  fs.unlinkSync(path.join(cDir, "02-second.md"));
  assert.equal(audit().status, 0);
});

test("setup writes no Claude Code or Cursor hook configuration and has no hook mode", (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.repo, "README.md"), "fixture\n");
  assert.equal(f.setup().status, 0);
  assert.equal(fs.existsSync(path.join(f.repo, ".claude", "settings.json")), false);
  assert.equal(fs.existsSync(path.join(f.repo, ".cursor", "hooks.json")), false);

  const claude = path.join(f.repo, ".claude", "settings.json");
  fs.mkdirSync(path.dirname(claude), { recursive: true });
  fs.writeFileSync(claude, JSON.stringify({ permissions: { allow: ["Read"] } }));
  assert.equal(f.setup().status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(claude, "utf8")), { permissions: { allow: ["Read"] } });

  const help = f.run(["--help"]);
  assert.doesNotMatch(help.stdout, /--hook|--no-hooks/);
  assert.notEqual(f.setup("--no-hooks").status, 0);
  const hookMode = f.run(["check-layout", "--hook", "claude", "--change", "feat-x"], "{}");
  assert.notEqual(hookMode.status, 0);
});

test("setup failure output includes the doctor failures and their fixes", (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.repo, "README.md"), "fixture\n");
  const out = f.run(["setup", "--target", f.repo, "--path", REPO_ROOT]);
  assert.notEqual(out.status, 0);
  const text = out.stdout + out.stderr;
  assert.match(text, /\[FAIL\] global-skills-integrity/);
  assert.match(text, /Fix: /);
  assert.match(text, /Doctor checks failed/);
});

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-hooks-02-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const repo = path.join(tmp, "repo");
  const home = path.join(tmp, "home");
  fs.mkdirSync(repo);
  fs.mkdirSync(home);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  delete env.OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR;
  delete env.OPENSPEC_AIHERO_CURSOR_SKILLS_DIR;
  const run = (args, input) => {
    try {
      return { status: 0, stdout: execFileSync(process.execPath, [CLI_BIN, ...args], { cwd: repo, env, input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }), stderr: "" };
    } catch (err) {
      return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
    }
  };
  const setup = (...extra) => run(["setup", "--target", repo, "--path", REPO_ROOT, "--skip-doctor", ...extra]);
  return { tmp, repo, home, env, run, setup };
}

const WORKFLOW_DIRS = {"propose":"openspec-propose","explore":"openspec-explore","apply":"openspec-apply-change","update":"openspec-update-change","sync":"openspec-sync-specs","archive":"openspec-archive-change","verify":"openspec-verify-change"};
function putSkill(base, workflow) {
  const dir = path.join(base, WORKFLOW_DIRS[workflow]);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + workflow + "\n");
}

test("doctor fails when a required OpenSpec workflow is missing for Claude Code or Cursor", (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.repo, "README.md"), "fixture\n");
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "claude,cursor", "--force"], { cwd: f.repo, env: f.env, stdio: "pipe" });
  const doctor = (...extra) => JSON.parse(f.run(["doctor", "--repo", f.repo, "--openspec-bin", OPENSPEC_BIN, "--json", ...extra]).stdout);

  const missingRun = f.run(["doctor", "--repo", f.repo, "--openspec-bin", OPENSPEC_BIN]);
  assert.equal(missingRun.status, 1);
  const missing = doctor().checks.find((c) => c.name === "openspec-workflows");
  assert.equal(missing.passed, false);
  assert.match(missing.detail, /verify \(claude, cursor\)/);
  assert.match(missingRun.stdout, /\[FAIL\] openspec-workflows/);
  assert.ok(missingRun.stdout.includes(missing.fix));
  assert.match(missing.fix, /openspec config set workflows/);
  assert.equal(doctor().checks.some((c) => c.name === "openspec-verify-workflow"), false);

  // A project skill visible to Cursor only leaves Claude Code missing.
  const shared = path.join(f.repo, ".agents", "skills");
  for (const w of Object.keys(WORKFLOW_DIRS)) putSkill(shared, w);
  const partial = doctor().checks.find((c) => c.name === "openspec-workflows");
  assert.equal(partial.passed, false);
  assert.match(partial.detail, /\(claude\)/);
  assert.doesNotMatch(partial.detail, /cursor/);
  fs.rmSync(shared, { recursive: true });

  const binDir = path.dirname(OPENSPEC_BIN);
  const env = { ...f.env, PATH: binDir + path.delimiter + process.env.PATH };
  execFileSync("sh", ["-c", missing.fix], { cwd: f.repo, env, stdio: "pipe", input: "" });
  const after = f.run(["doctor", "--repo", f.repo, "--openspec-bin", OPENSPEC_BIN, "--json"]);
  const enabled = JSON.parse(after.stdout).checks.find((c) => c.name === "openspec-workflows");
  assert.equal(enabled.passed, true, after.stdout);
  const optional = JSON.parse(after.stdout).checks.find((c) => c.name === "openspec-optional-workflows");
  // The default core profile already enables the optional workflows.
  assert.equal(Boolean(optional.warning), false);
});

test("doctor warns, without failing, when explore or sync is missing", (t) => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.repo, "openspec"));
  for (const w of ["propose", "apply", "update", "archive", "verify"]) {
    putSkill(path.join(f.home, ".claude", "skills"), w);
    putSkill(path.join(f.home, ".agents", "skills"), w);
  }
  const out = f.run(["doctor", "--repo", f.repo, "--json"]);
  const checks = JSON.parse(out.stdout).checks;
  assert.equal(checks.find((c) => c.name === "openspec-workflows").passed, true);
  const optional = checks.find((c) => c.name === "openspec-optional-workflows");
  assert.equal(optional.warning, true);
  assert.match(optional.detail, /explore/);
  assert.match(optional.detail, /sync/);
});

test("doctor recognizes legacy OpenSpec command forms", (t) => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.repo, "openspec"));
  for (const w of Object.keys(WORKFLOW_DIRS)) {
    for (const rel of [".claude/commands/opsx/" + w + ".md", ".cursor/commands/opsx-" + w + ".md"]) {
      const file = path.join(f.repo, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, w + "\n");
    }
  }
  const checks = JSON.parse(f.run(["doctor", "--repo", f.repo, "--json"]).stdout).checks;
  assert.equal(checks.find((c) => c.name === "openspec-workflows").passed, true);
  assert.equal(Boolean(checks.find((c) => c.name === "openspec-optional-workflows").warning), false);
});

test("doctor --global checks machine-global OpenSpec skills and ignores project-local ones", (t) => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.repo, "openspec"));
  for (const w of Object.keys(WORKFLOW_DIRS)) {
    putSkill(path.join(f.repo, ".claude", "skills"), w);
    putSkill(path.join(f.repo, ".agents", "skills"), w);
  }
  const g = () => JSON.parse(f.run(["doctor", "--global", "--repo", f.repo, "--json"]).stdout).checks;
  const local = JSON.parse(f.run(["doctor", "--repo", f.repo, "--json"]).stdout).checks.find((c) => c.name === "openspec-workflows");
  assert.equal(local.passed, true);
  let checks = g();
  assert.equal(checks.find((c) => c.name === "openspec-workflows").passed, false);
  assert.equal(checks.some((c) => c.name.startsWith("repo-")), false);
  for (const w of Object.keys(WORKFLOW_DIRS)) {
    putSkill(path.join(f.home, ".claude", "skills"), w);
    putSkill(path.join(f.home, ".agents", "skills"), w);
  }
  checks = g();
  assert.equal(checks.find((c) => c.name === "openspec-workflows").passed, true);
  assert.equal(Boolean(checks.find((c) => c.name === "openspec-optional-workflows").warning), false);
});

test("setup skill says setup enables missing OpenSpec workflows", () => {
  const skill = fs.readFileSync(path.join(REPO_ROOT, "skills", "openspec-aihero-setup", "SKILL.md"), "utf8");
  assert.match(skill, /Setup enables any missing OpenSpec workflows/);
  assert.match(skill, /keeps workflows the user already enabled/);
});
