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
  installOpenSpecWorkflows(home);
  return { sandbox, home, xdg, target, env };
}

function installOpenSpecWorkflows(home) {
  for (const base of [".claude/skills", ".agents/skills"]) {
    for (const d of ["openspec-propose","openspec-explore","openspec-apply-change","openspec-update-change","openspec-sync-specs","openspec-archive-change","openspec-verify-change"]) {
      const dir = path.join(home, base, d);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + d + "\n");
    }
  }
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
      const res = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--force", "--skip-doctor", "--openspec-bin", OPENSPEC_BIN, "--json"], env);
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

function workflowEnv(t) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-01-wf-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  const osRun = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return { sandbox, home, target, env, osRun };
}

test("setup adds only missing OpenSpec workflows, keeps user workflows, and is idempotent", (t) => {
  const f = workflowEnv(t);
  f.osRun("config", "set", "workflows", '["propose","feedback","explore"]');
  f.osRun("config", "set", "profile", "custom");
  const first = runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", OPENSPEC_BIN], f.env);
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /Added missing OpenSpec workflows: apply, update, sync, archive, verify/);
  assert.match(first.stdout, /including user workflows feedback/);
  assert.match(first.stdout, /Ran openspec update/);
  const cfg = JSON.parse(f.osRun("config", "list", "--json"));
  assert.deepEqual(cfg.workflows, ["propose", "feedback", "explore", "apply", "update", "sync", "archive", "verify"]);
  assert.equal(cfg.profile, "custom");
  const second = runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", OPENSPEC_BIN], f.env);
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /OpenSpec workflows unchanged/);
  assert.deepEqual(JSON.parse(f.osRun("config", "list", "--json")).workflows, cfg.workflows);
});

test("setup enables verify on the default core profile and sets profile custom", (t) => {
  const f = workflowEnv(t);
  const out = runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", OPENSPEC_BIN], f.env);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /Added missing OpenSpec workflows: verify/);
  assert.match(out.stdout, /Set OpenSpec profile: core -> custom/);
  const cfg = JSON.parse(f.osRun("config", "list", "--json"));
  assert.equal(cfg.profile, "custom");
  assert.ok(cfg.workflows.includes("verify"));
  for (const w of ["propose", "explore", "apply", "update", "sync", "archive"]) assert.ok(cfg.workflows.includes(w), w);
});

test("setup fails clearly when OpenSpec cannot be run to read workflow settings", (t) => {
  const f = workflowEnv(t);
  const out = runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", path.join(f.sandbox, "missing-openspec")], f.env);
  assert.equal(out.status, 1);
  assert.match(out.stderr, /Could not read OpenSpec workflow settings/);
});

test("setup merges the preset link into existing config and keeps other settings", (t) => {
  const f = workflowEnv(t);
  const cfg = path.join(f.target, "openspec", "config.yaml");
  fs.writeFileSync(cfg, "# comment keep\nschema: spec-driven\ncontext: |\n  Keep me\n");
  for (let i = 0; i < 2; i++) {
    const out = runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", OPENSPEC_BIN], f.env);
    assert.equal(out.status, 0, out.stdout + out.stderr);
  }
  const text = fs.readFileSync(cfg, "utf8");
  assert.match(text, /# comment keep/);
  assert.match(text, /^schema: spec-driven$/m);
  assert.match(text, /Keep me/);
  assert.equal(text.match(/^presets:$/gm).length, 1);
  assert.equal(text.split(REPO_ROOT).length - 1, 1);
});

test("doctor tracker failure names the tracker path and suggests a safe fix", (t) => {
  const f = workflowEnv(t);
  assert.equal(runCli(["install"], f.env).status, 0);
  assert.equal(runCli(["setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor"], f.env).status, 0);
  const tracker = path.join(f.target, "docs", "agents", "issue-tracker.md");
  fs.writeFileSync(tracker, "# Tracker\nUse GitHub issues.\n");
  const out = runCli(["doctor", "--repo", f.target, "--openspec-bin", OPENSPEC_BIN, "--json"], f.env);
  const check = JSON.parse(out.stdout).checks.find((c) => c.name === "repo-issue-tracker");
  assert.equal(check.passed, false);
  assert.ok(check.detail.includes(tracker), check.detail);
  assert.ok(check.fix.includes(tracker), check.fix);
  assert.match(check.fix, /^Edit /);
  assert.doesNotMatch(check.fix, /--force/);
});

test("tracker checks are structural and the setup skill assigns tracker judgment to the agent", async () => {
  const { checkTrackerConfig } = await import("../src/doctor-repo.mjs");
  const { sandbox, target, env } = mkEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    const tracker = path.join(target, "docs", "agents", "issue-tracker.md");
    fs.mkdirSync(path.dirname(tracker), { recursive: true });
    const structural = [
      "openspec/changes/<id>/",
      "openspec/changes/<id>/design.md",
      "openspec/changes/<id>/tickets/",
      "gh issue create",
      ".scratch/",
    ].join("\n");
    fs.writeFileSync(tracker, structural);
    assert.equal(checkTrackerConfig(target).passed, true);
    fs.writeFileSync(tracker, structural.split("\n").slice(0, 2).filter((l) => !l.includes("design.md")).join("\n"));
    assert.equal(checkTrackerConfig(target).passed, false);
    fs.writeFileSync(tracker, structural);
    const result = runCli(["setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor", "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const skill = fs.readFileSync(path.join(REPO_ROOT, "skills", "openspec-aihero-setup", "SKILL.md"), "utf8");
    assert.match(skill, /Before running setup, read the existing tracker configuration/);
    assert.match(skill, /ask whether to replace it before running setup/);
    assert.match(skill, /Read the resulting/);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
