
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(REPO_ROOT, "bin", "openspec-aihero.mjs");
const OPENSPEC = path.join(REPO_ROOT, "node_modules", ".bin", "openspec");
const dirs = {
  propose: "openspec-propose", explore: "openspec-explore", apply: "openspec-apply-change",
  update: "openspec-update-change", sync: "openspec-sync-specs",
  archive: "openspec-archive-change", verify: "openspec-verify-change",
};

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-safe-fixes-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const home = path.join(tmp, "home");
  const target = path.join(tmp, "target");
  const config = path.join(home, "config", "openspec", "config.json");
  fs.mkdirSync(path.dirname(config), { recursive: true });
  fs.mkdirSync(path.join(target, "openspec"), { recursive: true });
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  delete env.OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR;
  delete env.OPENSPEC_AIHERO_CURSOR_SKILLS_DIR;
  env.PATH = path.dirname(OPENSPEC) + path.delimiter + process.env.PATH;
  const run = (...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: target, env, encoding: "utf8" });
    return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "", all: (r.stdout || "") + (r.stderr || "") };
  };
  const setConfig = (value) => fs.writeFileSync(config, typeof value === "string" ? value : JSON.stringify(value));
  const doctor = (...args) => {
    const r = run("doctor", "--repo", target, "--json", ...args);
    assert.ok(r.stdout, r.all);
    const checks = JSON.parse(r.stdout).checks;
    return (name) => checks.find((c) => c.name === name);
  };
  const setup = (...args) => run("setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor", "--json", ...args);
  return { tmp, home, target, config, env, run, setConfig, doctor, setup };
}

function listedWorkflows(fix) {
  const m = fix.match(/openspec config set workflows '(\[[^']*\])'/);
  assert.ok(m, fix);
  return JSON.parse(m[1]);
}

for (const scope of ["repo", "global"]) {
  test("doctor " + scope + " workflow fix keeps a custom profile and appends only missing required workflows", (t) => {
    const f = fixture(t);
    const initial = spawnSync(OPENSPEC, ["init", "--tools", "claude,cursor", "--force"], { cwd: f.target, env: f.env, encoding: "utf8" });
    assert.equal(initial.status, 0, initial.stdout + initial.stderr);
    const current = ["onboard", "propose", "new", "continue", "ff", "apply", "bulk-archive", "archive"];
    f.setConfig({ profile: "custom", workflows: current });
    const args = scope === "global" ? ["--global"] : [];

    if (scope === "global") {
      for (const base of [".claude/skills", ".agents/skills"]) {
        for (const dir of Object.values(dirs)) {
          fs.mkdirSync(path.join(f.target, base, dir), { recursive: true });
          fs.writeFileSync(path.join(f.target, base, dir, "SKILL.md"), "# project skill\n");
        }
      }
    }
    for (const base of [path.join(f.home, ".claude", "skills"), path.join(f.home, ".agents", "skills"),
      ...(scope === "repo" ? [path.join(f.target, ".claude", "skills"), path.join(f.target, ".agents", "skills")] : [])]) {
      for (const w of ["update", "verify"]) fs.rmSync(path.join(base, dirs[w]), { recursive: true, force: true });
    }

    const before = fs.readFileSync(f.config, "utf8");
    const check = f.doctor(...args)("openspec-workflows");
    assert.equal(check.passed, false);
    assert.deepEqual(listedWorkflows(check.fix), [...current, "update", "verify"]);
    assert.equal(fs.readFileSync(f.config, "utf8"), before);
    const text = f.run("doctor", "--repo", f.target, ...args);
    assert.ok(text.stdout.includes("Fix: " + check.fix), text.all);

    if (process.platform !== "win32") {
      const applied = spawnSync("sh", ["-c", check.fix], { cwd: f.target, env: f.env, encoding: "utf8", input: "" });
      assert.equal(applied.status, 0, applied.stdout + applied.stderr);
      assert.deepEqual(JSON.parse(fs.readFileSync(f.config, "utf8")).workflows, [...current, "update", "verify"]);
    }
  });

  test("doctor " + scope + " does not print a replacement workflow list when config cannot be read", (t) => {
    const f = fixture(t);
    for (const bad of ["{bad", "[]", JSON.stringify({ profile: "custom", workflows: "propose" }), JSON.stringify({ profile: "custom", workflows: ["new", 3] })]) {
      f.setConfig(bad);
      const get = f.doctor(...(scope === "global" ? ["--global"] : []));
      for (const name of ["openspec-workflows", "openspec-optional-workflows"]) {
        const fix = get(name).fix;
        assert.match(fix, /Could not read the currently enabled OpenSpec workflows/);
        assert.match(fix, /openspec-aihero setup/);
        assert.doesNotMatch(fix, /config set workflows/);
      }
    }
  });
}

test("doctor uses the core profile's enabled workflows when no custom profile is set", (t) => {
  const f = fixture(t);
  const fix = f.doctor("--global")("openspec-workflows").fix;
  assert.deepEqual(listedWorkflows(fix), ["propose", "explore", "apply", "update", "sync", "archive", "verify"]);
});

test("help lists --use and every other supported CLI flag", (t) => {
  const f = fixture(t);
  const help = f.run("--help");
  assert.equal(help.status, 0, help.all);
  const line = help.stdout.split("\n").find((l) => l.trim().startsWith("--use "));
  assert.ok(line, help.stdout);
  assert.match(line, /comma-separated preset list, default aihero,bugfix,docs-only/);

  const cli = fs.readFileSync(path.join(REPO_ROOT, "src", "cli.mjs"), "utf8");
  const parser = cli.slice(cli.indexOf("function parseFlags"), cli.indexOf("export function main"));
  const flags = new Set([...parser.matchAll(/["'](-{1,2}[a-z][a-z-]*)=?["']/g)].map((m) => m[1]));
  assert.ok(flags.size > 20);
  const tokens = new Set(help.stdout.match(/-{1,2}[a-z][a-z-]*/g));
  for (const flag of [...flags, "--help", "--version", "-h", "-v"]) {
    assert.ok(tokens.has(flag), "help is missing " + flag);
  }
});

function snapshot(root) {
  const out = {};
  const visit = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) visit(p);
      else out[path.relative(root, p)] = fs.readFileSync(p).toString("base64");
    }
  };
  visit(root);
  return out;
}

test("setup keeps existing domain and compatible tracker documents and reruns byte-stable", (t) => {
  const f = fixture(t);
  const domain = path.join(f.target, "docs", "agents", "domain.md");
  const tracker = path.join(f.target, "docs", "agents", "issue-tracker.md");
  fs.mkdirSync(path.dirname(domain), { recursive: true });
  const customDomain = "# Our domain\r\n\r\nMultiple contexts; see GLOSSARY-MAP.md.\r\n";
  const customTracker = "# Our tracker\nUse openspec/changes/<id>/.\nCustom team note.\n";
  fs.writeFileSync(domain, customDomain);
  fs.writeFileSync(tracker, customTracker);

  const first = f.setup("--use", "bugfix,aihero");
  assert.equal(first.status, 0, first.all);
  assert.equal(fs.readFileSync(domain, "utf8"), customDomain);
  assert.equal(fs.readFileSync(tracker, "utf8"), customTracker);
  const before = snapshot(f.target);

  const second = f.setup();
  assert.equal(second.status, 0, second.all);
  assert.deepEqual(snapshot(f.target), before);
  const cfg = parse(fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8"));
  assert.deepEqual(cfg.presets[0].use, ["bugfix", "aihero"]);

  const changed = f.setup("--use", "aihero,docs-only");
  assert.equal(changed.status, 0, changed.all);
  assert.deepEqual(parse(fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8")).presets[0].use, ["aihero", "docs-only"]);

  const forced = f.setup("--force");
  assert.equal(forced.status, 0, forced.all);
  assert.equal(fs.readFileSync(domain, "utf8"), fs.readFileSync(path.join(REPO_ROOT, "templates", "domain.md"), "utf8"));
  assert.equal(fs.readFileSync(tracker, "utf8"), fs.readFileSync(path.join(REPO_ROOT, "templates", "issue-tracker.md"), "utf8"));
});

test("setup creates a missing domain document and defaults a new link to all default presets", (t) => {
  const f = fixture(t);
  const r = f.setup();
  assert.equal(r.status, 0, r.all);
  assert.equal(fs.readFileSync(path.join(f.target, "docs", "agents", "domain.md"), "utf8"), fs.readFileSync(path.join(REPO_ROOT, "templates", "domain.md"), "utf8"));
  assert.deepEqual(parse(fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8")).presets[0].use, ["aihero", "bugfix", "docs-only"]);
});

test("diagnostic fixes recommend preserving customized tracker files and skills", (t) => {
  const f = fixture(t);
  const missing = f.doctor()("repo-issue-tracker").fix;
  assert.match(missing, /openspec-aihero setup/);
  assert.doesNotMatch(missing, /--force/);

  const tracker = path.join(f.target, "docs", "agents", "issue-tracker.md");
  fs.mkdirSync(path.dirname(tracker), { recursive: true });
  fs.writeFileSync(tracker, "# External tracker\n");
  const invalid = f.doctor()("repo-issue-tracker").fix;
  assert.match(invalid, /keeping its existing content/);
  assert.doesNotMatch(invalid, /--force/);

  const unowned = path.join(f.home, ".claude", "skills", "openspec-aihero-setup");
  fs.mkdirSync(unowned, { recursive: true });
  fs.writeFileSync(path.join(unowned, "SKILL.md"), "# mine\n");
  const refused = f.run("install", "--json");
  assert.equal(refused.status, 1, refused.all);
  assert.match(refused.all, /Back up or move/);
  assert.doesNotMatch(refused.all, /--force/);
  fs.rmSync(unowned, { recursive: true, force: true });

  assert.equal(f.run("install").status, 0);
  fs.writeFileSync(path.join(f.home, ".claude", "skills", "to-spec", "SKILL.md"), "# my edits\n");
  const drift = f.doctor("--global")("global-skills-integrity").fix;
  assert.match(drift, /Back up any local edits/);
  assert.match(drift, /openspec-aihero update/);
  assert.doesNotMatch(drift, /--force/);
});

test("setup does not replace unreadable workflow settings or relay a reset command", (t) => {
  const f = fixture(t);
  for (const bad of ["{bad", JSON.stringify({ profile: "custom", workflows: "new" })]) {
    f.setConfig(bad);
    const r = f.setup();
    assert.equal(r.status, 1, r.all);
    assert.equal(fs.readFileSync(f.config, "utf8"), bad);
    assert.doesNotMatch(r.all, /config reset/);
  }
});
