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
const SKILLS = ["openspec-propose", "openspec-explore", "openspec-apply-change", "openspec-update-change", "openspec-sync-specs", "openspec-archive-change", "openspec-verify-change"];

function run(cmd, args, opts) {
  try {
    const stdout = execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

// A fresh machine: its own home, its own (default, core-profile) OpenSpec config,
// and hand-written global openspec-* skills with no install record.
function fixture(t, { homeName = "home", skills = SKILLS, bases = [".agents", ".claude"] } = {}) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-24-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, homeName);
  const target = path.join(sandbox, "repo");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(sandbox, "config"), XDG_DATA_HOME: path.join(sandbox, "data"), XDG_STATE_HOME: path.join(sandbox, "state"), OPENSPEC_TELEMETRY: "0" };
  delete env.OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR;
  delete env.OPENSPEC_AIHERO_CURSOR_SKILLS_DIR;
  for (const base of bases) for (const d of skills) {
    const dir = path.join(home, base, "skills", d);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "SKILL.md"), "# hand-written " + d + "\n");
  }
  execFileSync("git", ["-C", target, "init", "-q"], { stdio: "pipe" });
  assert.equal(run(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env }).status, 0);
  assert.equal(run(process.execPath, [CLI_BIN, "install"], { env }).status, 0);
  const setup = (...extra) => run(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN, ...extra], { env });
  const skillSnapshot = () => {
    const out = {};
    for (const base of [".agents", ".claude"]) {
      const root = path.join(home, base, "skills");
      if (!fs.existsSync(root)) continue;
      for (const d of fs.readdirSync(root).sort()) {
        const f = path.join(root, d, "SKILL.md");
        if (fs.existsSync(f)) out[base + "/" + d] = fs.readFileSync(f, "utf8");
      }
    }
    return out;
  };
  return { sandbox, home, target, env, setup, skillSnapshot };
}

function assertRepoSetUp(target) {
  assert.match(fs.readFileSync(path.join(target, "openspec", "config.yaml"), "utf8"), /path: /);
  assert.ok(fs.existsSync(path.join(target, "docs", "agents", "issue-tracker.md")));
  assert.match(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8"), /docs\/agents\/issue-tracker\.md/);
  assert.match(fs.readFileSync(path.join(target, "CLAUDE.md"), "utf8"), /docs\/agents\/issue-tracker\.md/);
}

function listedFiles(stdout) {
  return stdout.split("\n").filter((l) => l.startsWith("  - WARNING:   ")).map((l) => l.slice("  - WARNING:   ".length));
}

test("setup warns and succeeds when OpenSpec refuses to refresh unverifiable shared global skills", (t) => {
  const f = fixture(t);
  const before = f.skillSnapshot();
  const res = f.setup();
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /OpenSpec \+ AI Hero repo setup complete:/);
  assert.match(res.stdout, /WARNING: This repository is set up, but the shared global OpenSpec skills were not refreshed/);
  assert.match(res.stdout, /openspec-aihero doctor passed/);
  assertRepoSetUp(f.target);
  const listed = listedFiles(res.stdout);
  assert.equal(listed.length, 14);
  for (const base of ["~/.agents", "~/.claude"]) for (const d of SKILLS) assert.ok(listed.some((l) => l.includes(base + "/skills/" + d + "/SKILL.md")), base + "/" + d);
  assert.match(res.stdout, /WARNING: Review the listed files\. If you want OpenSpec's versions, run 'openspec update --force' yourself\. That command discards local edits in those files and affects every repository on this machine\./);
  assert.doesNotMatch(res.stdout + res.stderr, /ERROR/);
  assert.deepEqual(f.skillSnapshot(), before);
});

test("repeated setup after the warning is clean and leaves the repository unchanged", (t) => {
  const f = fixture(t);
  assert.equal(f.setup().status, 0);
  const cfg = fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8");
  const second = f.setup();
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.doesNotMatch(second.stdout, /WARNING/);
  assert.match(second.stdout, /OpenSpec workflows unchanged/);
  assert.equal(fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8"), cfg);
});

test("setup --force warns too and does not discard edits to shared global skills", (t) => {
  const f = fixture(t);
  const before = f.skillSnapshot();
  const res = f.setup("--force");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /WARNING: This repository is set up/);
  assert.deepEqual(f.skillSnapshot(), before);
  const help = run(process.execPath, [CLI_BIN, "--help"], { env: f.env });
  assert.doesNotMatch(help.stdout + help.stderr, /replace-global|global-skills/);
});

test("setup --json reports success and includes the warning", (t) => {
  const f = fixture(t);
  const res = f.setup("--json");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const json = JSON.parse(res.stdout);
  assert.equal(json.ok, true);
  assert.ok(json.actions.some((a) => a.startsWith("WARNING: This repository is set up, but the shared global OpenSpec skills were not refreshed")));
});

test("setup prints no warning when the global skills directories are missing", (t) => {
  const f = fixture(t, { skills: [] });
  // Doctor still fails afterwards when the required skills are missing; that is unchanged.
  const res = f.setup("--skip-doctor");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.doesNotMatch(res.stdout, /WARNING: This repository is set up/);
  assert.match(res.stdout, /Ran openspec update/);
});

test("the warning lists only the skills OpenSpec refused", (t) => {
  const f = fixture(t, { skills: ["openspec-explore"], bases: [".agents"] });
  const res = f.setup("--skip-doctor");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(listedFiles(res.stdout), ["update  ~/.agents/skills/openspec-explore/SKILL.md (unknown)"]);
});

test("setup warns when installed global skills were edited", (t) => {
  const f = fixture(t, { skills: [] });
  assert.equal(run(OPENSPEC_BIN, ["init", "--tools", "claude,cursor", "--force"], { cwd: f.target, env: f.env }).status, 0);
  const edited = path.join(f.home, ".agents", "skills", "openspec-explore", "SKILL.md");
  assert.ok(fs.existsSync(edited));
  fs.appendFileSync(edited, "\nlocal edit\n");
  // Make setup run openspec update again by dropping the custom profile.
  assert.equal(run(OPENSPEC_BIN, ["config", "set", "profile", "core"], { cwd: f.target, env: f.env }).status, 0);
  // OpenSpec init does not install the verify skill until update runs, so doctor
  // afterwards reports verify as missing; skip it to check the warning itself.
  const res = f.setup("--skip-doctor");
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.deepEqual(listedFiles(res.stdout), ["update  ~/.agents/skills/openspec-explore/SKILL.md (edited)"]);
  assert.match(fs.readFileSync(edited, "utf8"), /local edit/);
});

test("the warning keeps paths unchanged when the home directory contains spaces", (t) => {
  const f = fixture(t, { homeName: "home dir with spaces" });
  // Enable verify first, as setup does, so the direct refusal lists the same files.
  assert.equal(run(OPENSPEC_BIN, ["config", "set", "workflows", JSON.stringify(SKILLS.map((s) => s.replace("openspec-", "").replace("-change", "").replace("-specs", "")))], { cwd: f.target, env: f.env }).status, 0);
  assert.equal(run(OPENSPEC_BIN, ["config", "set", "profile", "custom"], { cwd: f.target, env: f.env }).status, 0);
  const direct = run(OPENSPEC_BIN, ["update"], { cwd: f.target, env: f.env });
  assert.equal(direct.status, 1);
  const cfgPath = path.join(f.sandbox, "config", "openspec", "config.json");
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  cfg.profile = "core";
  fs.writeFileSync(cfgPath, JSON.stringify(cfg));
  const res = f.setup();
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const fromOpenspec = (direct.stdout + direct.stderr).split("\n").map((l) => l.trim()).filter((l) => /^update\s+\S/.test(l));
  assert.ok(fromOpenspec.length > 0, direct.stdout + direct.stderr);
  assert.deepEqual(listedFiles(res.stdout), fromOpenspec);
  assert.ok(listedFiles(res.stdout).every((l) => l.includes("~/.agents/skills/") || l.includes("~/.claude/skills/")));
});

function fakeOpenspec(f, updateScript) {
  const bin = path.join(f.sandbox, "fake-openspec.mjs");
  fs.writeFileSync(bin, "#!/usr/bin/env node\nimport { spawnSync } from 'node:child_process';\nconst args = process.argv.slice(2);\nif (args[0] === 'update') {\n" + updateScript + "\n}\nconst r = spawnSync(" + JSON.stringify(OPENSPEC_BIN) + ", args, { stdio: 'inherit' });\nprocess.exit(r.status ?? 1);\n");
  fs.chmodSync(bin, 0o755);
  return bin;
}

test("a different openspec update failure still fails setup", (t) => {
  const f = fixture(t);
  const bin = fakeOpenspec(f, "console.error('✖ Error: EACCES: permission denied, mkdir something'); process.exit(1);");
  const res = run(process.execPath, [CLI_BIN, "setup", "--target", f.target, "--path", REPO_ROOT, "--openspec-bin", bin], { env: f.env });
  assert.equal(res.status, 1, res.stdout + res.stderr);
  assert.match(res.stderr, /ERROR: openspec update failed: ✖ Error: EACCES/);
  assert.doesNotMatch(res.stdout, /setup complete/);
});

test("the refusal together with another update error still fails setup", (t) => {
  const f = fixture(t);
  const bin = fakeOpenspec(f, "const r = spawnSync(" + JSON.stringify(OPENSPEC_BIN) + ", args, { encoding: 'utf8' });\nprocess.stderr.write(r.stderr + r.stdout + '\\n✖ Error: disk full while writing project files\\n');\nprocess.exit(1);");
  const res = run(process.execPath, [CLI_BIN, "setup", "--target", f.target, "--path", REPO_ROOT, "--openspec-bin", bin], { env: f.env });
  assert.equal(res.status, 1, res.stdout + res.stderr);
  assert.match(res.stderr, /ERROR: openspec update failed/);
  assert.match(res.stderr, /disk full/);
});
