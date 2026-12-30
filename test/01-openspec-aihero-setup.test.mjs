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

function mkEnv() {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-01-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target-repo");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(xdg, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };
  return { sandbox, home, xdg, target, env };
}

function runCli(args, env, cwd = REPO_ROOT) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("install places openspec-aihero-setup globally; setup links preset via path, copies no schemas/scripts, and resolves in OpenSpec", () => {
  const { sandbox, home, target, env } = mkEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    assert.ok(fs.existsSync(path.join(home, ".claude", "skills", "openspec-aihero-setup", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(home, ".cursor", "skills", "openspec-aihero-setup", "SKILL.md")));

    const res = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.equal(JSON.parse(res.stdout).ok, true);

    // Zero schemas or scripts copied into target repo
    assert.equal(fs.existsSync(path.join(target, "openspec", "schemas")), false);
    assert.equal(fs.existsSync(path.join(target, "scripts")), false);
    assert.ok(fs.existsSync(path.join(target, "docs", "agents", "issue-tracker.md")));
    const tracker = fs.readFileSync(path.join(target, "docs", "agents", "issue-tracker.md"), "utf8");
    assert.match(tracker, /openspec\/changes\/<change-id>\/design\.md/);
    assert.match(tracker, /the spec/i);

    // Real OpenSpec 2.5.0 resolves the linked preset and creates a change using preset: aihero
    execFileSync(OPENSPEC_BIN, ["new", "change", "smoke-preset"], { cwd: target, stdio: "pipe" });
    const meta = fs.readFileSync(path.join(target, "openspec", "changes", "smoke-preset", ".openspec.yaml"), "utf8");
    assert.match(meta, /^preset: aihero$/m);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("setup fails clearly on overridden issue-tracker.md without --force and succeeds with --force", () => {
  const { sandbox, target, env } = mkEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    fs.mkdirSync(path.join(target, "docs", "agents"), { recursive: true });
    fs.writeFileSync(path.join(target, "docs", "agents", "issue-tracker.md"), "Track issues with gh issue create.\n");

    const fail = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(fail.status, 1);
    assert.match(fail.stdout, /Required setting overridden/i);

    const ok = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--force", "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(fs.readFileSync(path.join(target, "docs", "agents", "issue-tracker.md"), "utf8"), /openspec\/changes\//);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("setup merges an idempotent issue-tracker pointer into both AGENTS.md and CLAUDE.md", () => {
  const cases = [["AGENTS.md"], ["CLAUDE.md"], ["AGENTS.md", "CLAUDE.md"], []];
  for (const present of cases) {
    const { sandbox, target, env } = mkEnv();
    try {
      for (const f of present) fs.writeFileSync(path.join(target, f), "# Existing " + f + "\n\nKeep this.\n");
      const setup = () => runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor", "--json"], env);
      const first = setup();
      assert.equal(first.status, 0, first.stdout + first.stderr);
      const expected = ["AGENTS.md", "CLAUDE.md"];
      const after = {};
      for (const f of ["AGENTS.md", "CLAUDE.md"]) {
        const p = path.join(target, f);
        assert.equal(fs.existsSync(p), true, f + " in case " + JSON.stringify(present));
        if (expected.includes(f)) {
          after[f] = fs.readFileSync(p, "utf8");
          assert.match(after[f], /docs\/agents\/issue-tracker\.md/);
          assert.match(after[f], /## Agent skills/);
          if (present.includes(f)) assert.ok(after[f].startsWith("# Existing " + f + "\n\nKeep this.\n"));
        }
      }
      assert.equal(setup().status, 0);
      for (const f of expected) assert.equal(fs.readFileSync(path.join(target, f), "utf8"), after[f]);

      // An existing Agent skills section is merged into, preserving later sections.
      const f = expected[0];
      fs.writeFileSync(path.join(target, f), "# Existing\n\n## Agent skills\n\nCustom tracker note.\n\n## Other\n\nUnchanged.\n");
      assert.equal(setup().status, 0);
      const merged = fs.readFileSync(path.join(target, f), "utf8");
      assert.equal((merged.match(/^## Agent skills$/gm) || []).length, 1);
      assert.match(merged, /Custom tracker note\./);
      assert.ok(merged.endsWith("## Other\n\nUnchanged.\n"));
      assert.ok(merged.indexOf("docs/agents/issue-tracker.md") < merged.indexOf("## Other"));
    } finally {
      fs.rmSync(sandbox, { recursive: true, force: true });
    }
  }
});

test("doctor tells the user to run setup first when the preset is not linked", () => {
  const { sandbox, target, env } = mkEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    const res = runCli(["doctor", "--repo", target, "--openspec-bin", OPENSPEC_BIN], env);
    assert.equal(res.status, 1);
    assert.match(res.stdout, /run 'openspec-aihero setup' first/i);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("setup leaves installed openspec-* skills untouched in a fixture repository", () => {
  const { sandbox, home, target, env } = mkEnv();
  try {
    const osEnv = { ...env, XDG_CONFIG_HOME: path.join(sandbox, "config"), OPENSPEC_TELEMETRY: "0" };
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "claude,cursor", "--force"], { cwd: target, env: osEnv, stdio: "pipe" });
    // Include legacy project-local OpenSpec skills and commands as well.
    for (const rel of [".claude/skills/openspec-propose/SKILL.md", ".cursor/skills/openspec-propose/SKILL.md", ".claude/commands/openspec-propose.md", ".cursor/commands/openspec-propose.md"]) {
      fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true });
      fs.writeFileSync(path.join(target, rel), "Stock OpenSpec content for " + rel + "\n");
    }
    const collect = () => {
      const out = {};
      const visit = (p) => {
        const st = fs.lstatSync(p);
        if (st.isSymbolicLink()) out[p] = "link:" + fs.readlinkSync(p);
        else if (st.isDirectory()) for (const e of fs.readdirSync(p).sort()) visit(path.join(p, e));
        else out[p] = fs.readFileSync(p).toString("base64");
      };
      for (const base of [home, target]) {
        for (const rel of [".agents/skills", ".claude/skills", ".cursor/skills", ".claude/commands", ".cursor/commands"]) {
          const parent = path.join(base, rel);
          if (fs.existsSync(parent)) for (const e of fs.readdirSync(parent).sort()) if (e.startsWith('openspec') && e !== 'openspec-aihero-setup') visit(path.join(parent, e));
        }
      }
      return out;
    };
    const before = collect();
    assert.ok(Object.keys(before).some((p) => p.startsWith(home)));
    assert.equal(runCli(["install"], env).status, 0);
    for (let i = 0; i < 2; i++) {
      const res = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--force", "--openspec-bin", OPENSPEC_BIN, "--json"], env);
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.deepEqual(collect(), before);
    }
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("setup keeps a CLAUDE.md that imports AGENTS.md and stays idempotent", () => {
  const { sandbox, target, env } = mkEnv();
  try {
    fs.writeFileSync(path.join(target, "CLAUDE.md"), "@AGENTS.md\n");
    const setup = () => runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor", "--json"], env);
    assert.equal(setup().status, 0);
    assert.equal(fs.readFileSync(path.join(target, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
    const agents = fs.readFileSync(path.join(target, "AGENTS.md"), "utf8");
    assert.match(agents, /docs\/agents\/issue-tracker\.md/);
    assert.equal(setup().status, 0);
    assert.equal(fs.readFileSync(path.join(target, "CLAUDE.md"), "utf8"), "@AGENTS.md\n");
    assert.equal(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8"), agents);
    const doc = runCli(["doctor", "--repo", target, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    const ptr = JSON.parse(doc.stdout).checks.find((c) => c.name === "repo-agent-pointers");
    assert.equal(ptr.passed, true, JSON.stringify(ptr));
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("doctor fails when the tracker config or an agent pointer is missing", () => {
  const { sandbox, target, env } = mkEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    assert.equal(runCli(["setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], env).status, 0);
    const doctor = () => {
      const r = runCli(["doctor", "--repo", target, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
      return { status: r.status, checks: JSON.parse(r.stdout).checks };
    };
    let d = doctor();
    assert.equal(d.checks.find((c) => c.name === "repo-issue-tracker").passed, true);
    assert.equal(d.checks.find((c) => c.name === "repo-agent-pointers").passed, true);

    const tracker = path.join(target, "docs", "agents", "issue-tracker.md");
    const saved = fs.readFileSync(tracker, "utf8");
    fs.writeFileSync(tracker, "# Tracker\nUse GitHub issues.\n");
    d = doctor();
    assert.equal(d.status, 1);
    const bad = d.checks.find((c) => c.name === "repo-issue-tracker");
    assert.equal(bad.passed, false);
    assert.match(bad.fix, /openspec-aihero setup/);
    fs.rmSync(tracker);
    d = doctor();
    assert.equal(d.checks.find((c) => c.name === "repo-issue-tracker").passed, false);
    fs.writeFileSync(tracker, saved);

    fs.writeFileSync(path.join(target, "CLAUDE.md"), "# Claude notes\n");
    d = doctor();
    assert.equal(d.status, 1);
    const ptr = d.checks.find((c) => c.name === "repo-agent-pointers");
    assert.equal(ptr.passed, false);
    assert.match(ptr.detail, /CLAUDE\.md/);
    assert.match(ptr.fix, /openspec-aihero setup/);

    const global = JSON.parse(runCli(["doctor", "--global", "--repo", target, "--openspec-bin", OPENSPEC_BIN, "--json"], env).stdout);
    assert.equal(global.checks.some((c) => c.name === "repo-issue-tracker" || c.name === "repo-agent-pointers"), false);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("setup prints doctor failures with fixes and exits non-zero", () => {
  const { sandbox, target, env } = mkEnv();
  try {
    // Skills are not installed, so doctor fails on global skill integrity.
    const res = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], env);
    assert.equal(res.status, 1);
    const out = res.stdout + res.stderr;
    assert.match(out, /\[FAIL\] global-skills-integrity/);
    assert.match(out, /Fix: .*openspec-aihero install/);
    assert.doesNotMatch(out, /doctor passed/);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
