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

function mkIsolatedEnv() {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-00-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const repo = path.join(sandbox, "repo");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(xdg, { recursive: true });
  fs.mkdirSync(repo, { recursive: true });
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };
  return { sandbox, home, xdg, repo, env };
}

function runCli(args, env, cwd = REPO_ROOT) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("install writes global skills + manifest, refuses to clobber unowned skills without --force", () => {
  const { sandbox, home, xdg, env } = mkIsolatedEnv();
  try {
    // Pre-create an unowned same-named skill
    const unownedDir = path.join(home, ".claude", "skills", "to-spec");
    fs.mkdirSync(unownedDir, { recursive: true });
    fs.writeFileSync(path.join(unownedDir, "SKILL.md"), "# My custom skill\n");

    const blocked = runCli(["install", "--json"], env);
    assert.equal(blocked.status, 1);
    const blockedJson = JSON.parse(blocked.stdout);
    assert.equal(blockedJson.ok, false);
    assert.match(blockedJson.errors.join("\n"), /Refusing to clobber/i);

    // With --force it installs cleanly and records manifest under XDG_DATA_HOME
    const ok = runCli(["install", "--force", "--json"], env);
    assert.equal(ok.status, 0, ok.stderr);
    const okJson = JSON.parse(ok.stdout);
    assert.equal(okJson.ok, true);
    assert.equal(okJson.manifestPath, path.join(xdg, "openspec-aihero", "manifest.json"));
    assert.ok(fs.existsSync(okJson.manifestPath));
    assert.ok(fs.existsSync(path.join(home, ".claude", "skills", "implement-spec", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(home, ".cursor", "skills", "implement-spec", "SKILL.md")));
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("update replaces only owned files and uninstall removes only manifest-owned files", () => {
  const { sandbox, home, xdg, env } = mkIsolatedEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);

    // Add a user-owned unrelated skill AND a user file inside ~/.claude/skills
    const userSkillFile = path.join(home, ".claude", "skills", "my-custom-skill", "SKILL.md");
    fs.mkdirSync(path.dirname(userSkillFile), { recursive: true });
    fs.writeFileSync(userSkillFile, "# Keep me\n");

    // Mutate one owned file to simulate drift
    const ownedFile = path.join(home, ".claude", "skills", "to-spec", "SKILL.md");
    fs.writeFileSync(ownedFile, "# drifted\n");

    // update restores the owned file and leaves user skill untouched
    const upd = runCli(["update", "--json"], env);
    assert.equal(upd.status, 0, upd.stderr);
    const updJson = JSON.parse(upd.stdout);
    assert.equal(updJson.updated.length, 1);
    assert.equal(fs.readFileSync(userSkillFile, "utf8"), "# Keep me\n");

    // uninstall removes all owned files and manifest, keeps user skill intact
    const un = runCli(["uninstall", "--json"], env);
    assert.equal(un.status, 0, un.stderr);
    const unJson = JSON.parse(un.stdout);
    assert.ok(unJson.removedCount > 0);
    assert.equal(fs.existsSync(ownedFile), false);
    assert.equal(fs.existsSync(path.join(xdg, "openspec-aihero", "manifest.json")), false);
    assert.equal(fs.existsSync(userSkillFile), true);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("doctor passes on clean install and catches skill drift from pinned upstream", () => {
  const { sandbox, home, repo, env } = mkIsolatedEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);

    const passDoc = runCli(["doctor", "--repo", repo, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(passDoc.status, 0, passDoc.stdout + passDoc.stderr);
    const passJson = JSON.parse(passDoc.stdout);
    assert.equal(passJson.ok, true);

    // Tamper with a globally installed AI Hero skill -> doctor must fail and report drift
    fs.appendFileSync(path.join(home, ".cursor", "skills", "implement-spec", "SKILL.md"), "\n<!-- tampered -->\n");
    const driftDoc = runCli(["doctor", "--repo", repo, "--openspec-bin", OPENSPEC_BIN, "--json"], env);
    assert.equal(driftDoc.status, 1);
    const driftJson = JSON.parse(driftDoc.stdout);
    assert.equal(driftJson.ok, false);
    const integrity = driftJson.checks.find((c) => c.name === "global-skills-integrity");
    assert.equal(integrity.passed, false);
    assert.match(integrity.detail, /Skill drift/i);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("every vendored file matches MANIFEST.json and the pinned upstream commit", async () => {
  const crypto = await import("node:crypto");
  const { PINNED_UPSTREAM_COMMIT } = await import("../src/upstream-pin.mjs");
  const vendor = path.join(REPO_ROOT, "vendor", "mattpocock-skills");
  const manifest = JSON.parse(fs.readFileSync(path.join(vendor, "MANIFEST.json"), "utf8"));
  assert.equal(manifest.commit, PINNED_UPSTREAM_COMMIT);
  const found = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else found.push(path.relative(vendor, full).split(path.sep).join("/"));
    }
  };
  walk(vendor);
  assert.deepEqual(found.filter((f) => f !== "MANIFEST.json").sort(), Object.keys(manifest.files).sort());
  for (const [rel, info] of Object.entries(manifest.files)) {
    const buf = fs.readFileSync(path.join(vendor, rel));
    assert.equal(crypto.createHash("sha256").update(buf).digest("hex"), info.sha256, rel);
    assert.equal(buf.length, info.bytes, rel);
  }
});

test("vendor bump re-vendors byte-for-byte, regenerates manifest and pin, and fails on local differences", async () => {
  const crypto = await import("node:crypto");
  const { spawnSync } = await import("node:child_process");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-vendor-test-"));
  try {
    const upstream = path.join(tmp, "upstream");
    const copy = path.join(tmp, "integration");
    const skill = path.join(upstream, "skills", "engineering", "demo");
    const git = (...args) => execFileSync("git", ["-C", upstream, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    fs.mkdirSync(skill, { recursive: true });
    git("init", "-q");
    const oldBytes = Buffer.from("# Demo\r\nold\n");
    fs.writeFileSync(path.join(skill, "SKILL.md"), oldBytes);
    fs.writeFileSync(path.join(skill, "obsolete.md"), "obsolete\n");
    git("add", "-A"); git("commit", "-q", "-m", "one");
    const first = git("rev-parse", "HEAD");
    const newBytes = Buffer.from([0x23, 0x20, 0x44, 0x0d, 0x0a, 0xff, 0x00]);
    fs.writeFileSync(path.join(skill, "SKILL.md"), newBytes);
    fs.unlinkSync(path.join(skill, "obsolete.md"));
    fs.writeFileSync(path.join(skill, "added.md"), "added\n");
    git("add", "-A"); git("commit", "-q", "-m", "two");
    const second = git("rev-parse", "HEAD");

    const vendor = path.join(copy, "vendor", "mattpocock-skills");
    for (const d of ["vendor/mattpocock-skills/demo", "scripts", "src"]) fs.mkdirSync(path.join(copy, d), { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, "scripts", "vendor-bump.mjs"), path.join(copy, "scripts", "vendor-bump.mjs"));
    fs.writeFileSync(path.join(copy, "package.json"), '{"type":"module"}\n');
    const hash = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
    for (const f of ["SKILL.md", "obsolete.md"]) fs.writeFileSync(path.join(vendor, "demo", f), f === "SKILL.md" ? oldBytes : "obsolete\n");
    const obsolete = Buffer.from("obsolete\n");
    fs.writeFileSync(path.join(vendor, "MANIFEST.json"), JSON.stringify({
      repo: "https://github.com/mattpocock/skills", commit: first,
      files: {
        "demo/SKILL.md": { upstreamPath: "skills/engineering/demo/SKILL.md", sha256: hash(Buffer.from(oldBytes.toString("utf8").split("\r\n").join("\n"))), bytes: oldBytes.length },

        "demo/obsolete.md": { upstreamPath: "skills/engineering/demo/obsolete.md", sha256: hash(obsolete), bytes: obsolete.length },
      },
    }, null, 2) + "\n");
    fs.writeFileSync(path.join(copy, "README.md"), "Pinned mattpocock/skills@" + first.slice(0, 7) + "\n");

    const run = (...args) => spawnSync(process.execPath, [path.join(copy, "scripts", "vendor-bump.mjs"), ...args, "--source", upstream], { encoding: "utf8" });
    const bumped = run(second);
    assert.equal(bumped.status, 0, bumped.stdout + bumped.stderr);
    assert.deepEqual(fs.readFileSync(path.join(vendor, "demo", "SKILL.md")), newBytes);
    assert.equal(fs.readFileSync(path.join(vendor, "demo", "added.md"), "utf8"), "added\n");
    assert.equal(fs.existsSync(path.join(vendor, "demo", "obsolete.md")), false);
    const manifest = JSON.parse(fs.readFileSync(path.join(vendor, "MANIFEST.json"), "utf8"));
    assert.equal(manifest.commit, second);
    assert.deepEqual(Object.keys(manifest.files).sort(), ["demo/SKILL.md", "demo/added.md"]);
    assert.equal(manifest.files["demo/SKILL.md"].sha256, hash(newBytes));
    assert.match(fs.readFileSync(path.join(copy, "src", "upstream-pin.mjs"), "utf8"), new RegExp(second));
    assert.equal(fs.readFileSync(path.join(copy, "README.md"), "utf8"), "Pinned mattpocock/skills@" + second.slice(0, 7) + "\n");
    assert.equal(run("--check").status, 0);

    fs.appendFileSync(path.join(vendor, "demo", "added.md"), "local edit\n");
    for (const args of [["--check"], [first]]) {
      const changed = run(...args);
      assert.equal(changed.status, 1);
      assert.match(changed.stderr, /differs from upstream: demo\/added\.md/);
    }
    assert.equal(JSON.parse(fs.readFileSync(path.join(vendor, "MANIFEST.json"), "utf8")).commit, second);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("install, update, and uninstall leave OpenSpec-managed skills untouched", () => {
  const { sandbox, home, repo, env } = mkIsolatedEnv();
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "claude,cursor", "--force"], { cwd: repo, env: { ...env, XDG_CONFIG_HOME: path.join(sandbox, "config"), OPENSPEC_TELEMETRY: "0" }, stdio: "pipe" });
    const collect = () => {
      const out = {};
      const visit = (p) => {
        const st = fs.lstatSync(p);
        if (st.isSymbolicLink()) out[p] = "link:" + fs.readlinkSync(p);
        else if (st.isDirectory()) for (const e of fs.readdirSync(p)) visit(path.join(p, e));
        else out[p] = fs.readFileSync(p).toString("base64");
      };
      for (const parent of [path.join(home, ".agents", "skills"), path.join(home, ".claude", "skills"), path.join(home, ".cursor", "skills"), path.join(repo, ".agents", "skills"), path.join(repo, ".claude", "skills"), path.join(repo, ".cursor", "skills")]) {
        if (fs.existsSync(parent)) for (const e of fs.readdirSync(parent)) if (e.startsWith("openspec") && e !== "openspec-aihero-setup") visit(path.join(parent, e));
      }
      return out;
    };
    const before = collect();
    assert.ok(Object.keys(before).length > 0, "OpenSpec init should install skills");
    for (const cmd of ["install", "update", "uninstall"]) {
      const res = runCli([cmd], env);
      assert.equal(res.status, 0, cmd + ": " + res.stdout + res.stderr);
      assert.deepEqual(collect(), before, cmd);
    }
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("doctor --global runs machine checks only", () => {
  const { sandbox, home, repo, env } = mkIsolatedEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    fs.mkdirSync(path.join(repo, "openspec"));
    fs.writeFileSync(path.join(repo, "openspec", "config.yaml"), "schema: spec-driven\n");
    const local = runCli(["doctor", "--repo", repo, "--openspec-bin", OPENSPEC_BIN, "--json"], env, repo);
    assert.equal(local.status, 1);
    assert.ok(JSON.parse(local.stdout).checks.some((c) => c.name === "repo-preset-link"));
    const global = runCli(["doctor", "--global", "--repo", repo, "--openspec-bin", OPENSPEC_BIN, "--json"], env, repo);
    assert.equal(global.status, 1, global.stdout + global.stderr);
    assert.deepEqual(JSON.parse(global.stdout).checks.map((c) => c.name), ["cli-version", "openspec-cli", "global-skills-integrity", "openspec-workflows", "openspec-optional-workflows", "vanilla-drift"]);
    for (const base of [".claude/skills", ".agents/skills"]) {
      for (const d of ["openspec-propose","openspec-explore","openspec-apply-change","openspec-update-change","openspec-sync-specs","openspec-archive-change","openspec-verify-change"]) {
        const dir = path.join(home, base, d);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + d + "\n");
      }
    }
    const globalOk = runCli(["doctor", "--global", "--repo", repo, "--openspec-bin", OPENSPEC_BIN, "--json"], env, repo);
    assert.equal(globalOk.status, 0, globalOk.stdout + globalOk.stderr);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("Windows home and data directories prefer USERPROFILE and LOCALAPPDATA", async () => {
  const { getHomeDir, getDataDir } = await import("../src/paths.mjs");
  const { toPosixPath, resolveCommand, workflowsFixCommand } = await import("../src/platform.mjs");
  const env = { USERPROFILE: "C:\\Users\\sam", HOME: "/home/ignored", LOCALAPPDATA: "C:\\Users\\sam\\AppData\\Local", XDG_DATA_HOME: "C:\\xdg" };
  assert.equal(getHomeDir("win32", env), "C:\\Users\\sam");
  const data = getDataDir("win32", env);
  assert.match(data.replace(/\\/g, "/"), /AppData\/Local\/openspec-aihero$/);
  assert.doesNotMatch(data.replace(/\\/g, "/"), /xdg/);
  assert.equal(toPosixPath("openspec\\changes\\demo"), "openspec/changes/demo");
  assert.equal(resolveCommand("git", "win32").command, "git");
  assert.equal(resolveCommand("openspec", "linux").command, "openspec");
  const fix = workflowsFixCommand("win32", ["propose", "new", "verify"]);
  assert.match(fix, /openspec config set workflows '\["propose"/);
  assert.doesNotMatch(fix, /&&/);
  assert.match(fix, /;/);
});

test("integrity hashes ignore CRLF line endings", async () => {
  const { sha256File } = await import("../src/installer.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-crlf-"));
  try {
    const lf = path.join(dir, "lf.md");
    const crlf = path.join(dir, "crlf.md");
    fs.writeFileSync(lf, "one\ntwo\n");
    fs.writeFileSync(crlf, "one\r\ntwo\r\n");
    assert.equal(sha256File(lf), sha256File(crlf));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CRLF checkout keeps integrity hashes stable", async () => {
  const { sha256File } = await import("../src/installer.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-crlf-checkout-"));
  try {
    const src = path.join(tmp, "src");
    const dst = path.join(tmp, "dst");
    fs.mkdirSync(src);
    const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    git(src, "init", "-q");
    fs.writeFileSync(path.join(src, "skill.md"), "alpha\nbeta\n");
    git(src, "add", "skill.md");
    git(src, "commit", "-q", "-m", "lf");
    execFileSync("git", ["clone", "-q", "-c", "core.autocrlf=true", src, dst], { stdio: "pipe" });
    const checked = fs.readFileSync(path.join(dst, "skill.md"));
    assert.equal(checked.includes(Buffer.from("\r\n")), true, checked.toString("utf8"));
    assert.equal(sha256File(path.join(src, "skill.md")), sha256File(path.join(dst, "skill.md")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("install, update, and uninstall include retro and writing-for-agents byte-for-byte", () => {
  const { sandbox, home, env } = mkIsolatedEnv();
  try {
    assert.equal(runCli(["install"], env).status, 0);
    for (const skill of ["retro", "writing-for-agents"]) {
      const installed = path.join(home, ".claude", "skills", skill, "SKILL.md");
      const vendored = path.join(REPO_ROOT, "vendor", "mattpocock-skills", skill, "SKILL.md");
      assert.equal(fs.readFileSync(installed, "utf8"), fs.readFileSync(vendored, "utf8"));
    }
    assert.equal(runCli(["update"], env).status, 0);
    assert.ok(fs.existsSync(path.join(home, ".claude", "skills", "retro", "SKILL.md")));
    assert.equal(runCli(["uninstall"], env).status, 0);
    assert.equal(fs.existsSync(path.join(home, ".claude", "skills", "retro")), false);
    assert.equal(fs.existsSync(path.join(home, ".claude", "skills", "writing-for-agents")), false);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
