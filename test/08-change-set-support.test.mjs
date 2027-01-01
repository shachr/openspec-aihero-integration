import { parseDocument } from "yaml";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_BIN = path.join(REPO_ROOT, "bin", "openspec-aihero.mjs");
const OPENSPEC_BIN = path.join(REPO_ROOT, "node_modules", ".bin", "openspec");


let planCounter = 0;
function planFor(ids) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-plan-"));
  const p = path.join(dir, "plan-" + (planCounter++) + ".json");
  fs.writeFileSync(p, JSON.stringify({ children: ids.map((id) => ({ change: id, responsibility: "Responsibility of " + id })) }));
  return p;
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

const DELTA = `# Spec Delta

## Purpose
Demo capability.

## ADDED Requirements

### Requirement: Works
The system SHALL work.

#### Scenario: Basic
- **WHEN** invoked
- **THEN** it works
`;

test("changeset create links x-change-set, replaces oversized change, passes openspec validate --strict, and auto-archives on final archive", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-08-"));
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
    execFileSync("git", ["-C", target, "init", "-q"], { stdio: "pipe" });
    execFileSync("git", ["-C", target, "config", "user.name", "Test"], { stdio: "pipe" });
    execFileSync("git", ["-C", target, "config", "user.email", "test@example.com"], { stdio: "pipe" });
    execFileSync("git", ["-C", target, "config", "commit.gpgsign", "false"], { stdio: "pipe" });
    execFileSync("git", ["-C", target, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "add", "-A"], { stdio: "pipe" });
    execFileSync("git", ["-C", target, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "initial"], { stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
    execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });

    // Verify preset lifecycle lists changeset-auto-archive on change.archive.completed
    const lc = execFileSync(OPENSPEC_BIN, ["lifecycle", "actions"], { cwd: target, encoding: "utf8" });
    assert.match(lc, /change\.archive\.completed/);
    assert.match(lc, /changeset-check-archive \(auto\)/);
    assert.doesNotMatch(fs.readFileSync(path.join(REPO_ROOT, "presets", "aihero.yaml"), "utf8"), /changeset-auto-archive/);

    execFileSync(OPENSPEC_BIN, ["new", "change", "mega"], { cwd: target, stdio: "pipe" });
    const created = JSON.parse(
      execFileSync(process.execPath, [CLI_BIN, "changeset", "create", "--repo", target, "--slug", "pay-v2", "--changes", "auth-s,bill-s", "--replace-change", "mega", "--plan", planFor(["auth-s", "bill-s"]), "--json"], { encoding: "utf8" })
    );
    assert.equal(created.ok, true);
    assert.equal(fs.existsSync(path.join(target, "openspec", "changes", "mega")), false);
    assert.match(fs.readFileSync(path.join(target, "openspec", "changes", "auth-s", ".openspec.yaml"), "utf8"), /^x-change-set: pay-v2$/m);
    const csDir = path.join(target, "openspec", "changesets", "pay-v2");
    const csBefore = {
      readme: fs.readFileSync(path.join(csDir, "README.md"), "utf8"),
      json: fs.readFileSync(path.join(csDir, "changeset.json"), "utf8"),
    };
    assert.doesNotMatch(csBefore.readme, /status/i);
    assert.deepEqual(Object.keys(JSON.parse(csBefore.json)).sort(), ["buildOrder", "changes", "children", "created", "outOfScope", "purpose", "slug", "splitHistory", "title"]);
    assert.match(csBefore.readme, /## Split history/);
    assert.match(csBefore.readme, /\| `mega` \| `[0-9a-f]{40}` \|/);
    assert.equal("status" in created, false);
    assert.equal("state" in created, false);

    for (const id of ["auth-s", "bill-s"]) {
      const d = path.join(target, "openspec", "changes", id);
      fs.mkdirSync(path.join(d, "specs", id), { recursive: true });
      fs.writeFileSync(path.join(d, "specs", id, "spec.md"), DELTA);
      fs.mkdirSync(path.join(d, "tickets"), { recursive: true });
      fs.writeFileSync(path.join(d, "tickets", "01-" + id + ".md"), "# 01: " + id + "\n\n**Blocked by:** None (can start immediately)\n\n**Status:** done\n\n- [x] Delivered\n");
      execFileSync(OPENSPEC_BIN, ["validate", id, "--strict"], { cwd: target, stdio: "pipe" });
    }

    execFileSync(OPENSPEC_BIN, ["archive", "auth-s", "--yes"], { cwd: target, stdio: "pipe" });
    const check1 = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "changeset", "check-archive", "--repo", target, "--json"], { encoding: "utf8" }));
    assert.equal(check1.archived.length, 0);

    execFileSync(OPENSPEC_BIN, ["archive", "bill-s", "--yes"], { cwd: target, stdio: "pipe" });
    const check2 = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "changeset", "check-archive", "--repo", target, "--json"], { encoding: "utf8" }));
    assert.equal(check2.archived.length, 1);
    assert.ok(fs.existsSync(path.join(target, "openspec", "changesets", "archive", "pay-v2", "changeset.json")));
    assert.equal(fs.existsSync(csDir), false);
    const archivedCs = path.join(target, "openspec", "changesets", "archive", "pay-v2");
    assert.equal(fs.readFileSync(path.join(archivedCs, "README.md"), "utf8"), csBefore.readme);
    assert.equal(fs.readFileSync(path.join(archivedCs, "changeset.json"), "utf8"), csBefore.json);
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test("terminal archive runs change-set completion only after a successful archive", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-08-archive-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  const osRun = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: target, env, encoding: "utf8", stdio: "pipe" });
  const cli = (...args) => {
    try {
      return { status: 0, data: JSON.parse(execFileSync(process.execPath, [CLI_BIN, ...args], { cwd: target, env, encoding: "utf8", stdio: "pipe" })) };
    } catch (e) {
      if (!e.stdout) throw e;
      return { status: e.status ?? 1, data: JSON.parse(e.stdout.toString()) };
    }
  };
  osRun("init", "--tools", "none", "--force");
  assert.equal(cli("setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor", "--json").status, 0);
  assert.equal(cli("changeset", "create", "--repo", target, "--slug", "pair", "--changes", "first,second", "--json").status, 0);
  for (const id of ["first", "second"]) {
    const d = path.join(target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true\n");
    fs.writeFileSync(path.join(d, "proposal.md"), "# Proposal\n\n## Why\nTest the terminal archive sequence for a change set.\n\n## What Changes\n\n- Test archive.\n");
    fs.writeFileSync(path.join(d, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n");
  }
  const active = path.join(target, "openspec", "changesets", "pair");
  const archived = path.join(target, "openspec", "changesets", "archive", "pair");

  const first = cli("archive", "--repo", target, "--change", "first", "--yes", "--json");
  assert.equal(first.status, 0, JSON.stringify(first.data));
  assert.ok(fs.existsSync(active));

  const fake = path.join(sandbox, "fail-openspec");
  fs.writeFileSync(fake, "#!" + process.execPath + "\n" +
    "if(process.argv[2]==='archive'){console.error('archive failed');process.exit(1);}\n" +
    "const r=require('node:child_process').spawnSync(" + JSON.stringify(OPENSPEC_BIN) + ",process.argv.slice(2),{stdio:'inherit'});process.exit(r.status??1);\n", { mode: 0o755 });
  const failed = cli("archive", "--repo", target, "--change", "second", "--yes", "--json", "--openspec-bin", fake);
  assert.equal(failed.status, 1);
  assert.deepEqual(failed.data.steps.map((s) => s.step), ["change.archive.before:changeset-check-archive-order", "change.archive.before:archive-promote", "openspec archive"]);
  assert.ok(fs.existsSync(active));

  const second = cli("archive", "--repo", target, "--change", "second", "--yes", "--json");
  assert.equal(second.status, 0, JSON.stringify(second.data));
  assert.deepEqual(second.data.steps.map((s) => s.step), ["change.archive.before:changeset-check-archive-order", "change.archive.before:archive-promote", "openspec archive", "change.archive.completed:changeset-check-archive", "change-set progress"]);
  assert.equal(fs.existsSync(active), false);
  assert.ok(fs.existsSync(path.join(archived, "changeset.json")));
});

function csFixture(t) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-08-life-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home); fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  const osRun = (...args) => execFileSync(OPENSPEC_BIN, args, { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const cli = (...args) => {
    try { return { status: 0, stdout: execFileSync(process.execPath, [CLI_BIN, ...args], { cwd: target, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; }
    catch (e) { return { status: e.status ?? 1, stdout: e.stdout?.toString() || "", stderr: e.stderr?.toString() || "" }; }
  };
  osRun("init", "--tools", "none", "--force");
  return { sandbox, target, env, osRun, cli };
}

test("setup writes the project change-set lifecycle once and keeps preset action ids distinct", (t) => {
  const f = csFixture(t);
  for (let i = 0; i < 2; i++) assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  const cfg = fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8");
  assert.equal(cfg.match(/^lifecycle:$/gm).length, 1);
  assert.equal(cfg.match(/changeset-check-archive/g).length, 4);
  assert.equal(cfg.match(/changeset-check-archive-order/g).length, 2);
  assert.equal(cfg.match(/changeset-apply-order/g).length, 2);
  const lc = f.osRun("lifecycle", "actions");
  assert.match(lc, /changeset-check-archive \(auto\)/);
  assert.match(lc, /changeset-apply-order \(auto\)/);
  assert.doesNotMatch(lc, /Error/);
});

test("changeset check-order blocks a member until earlier members are done and names the blocker", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "order", "--changes", "one,two").status, 0);
  const blocked = f.cli("changeset", "check-order", "--repo", f.target, "--change", "two", "--json");
  assert.equal(blocked.status, 1);
  assert.match(JSON.parse(blocked.stdout).error, /earlier change-set member 'one'/);
  const first = f.cli("changeset", "check-order", "--repo", f.target, "--change", "one");
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const tickets = path.join(f.target, "openspec", "changes", "one", "tickets");
  fs.mkdirSync(tickets, { recursive: true });
  fs.writeFileSync(path.join(tickets, "01-one.md"), "# 01: One\n\n**Status:** done\n\n- [x] Done\n");
  const open = f.cli("changeset", "check-order", "--repo", f.target, "--change", "two");
  assert.equal(open.status, 0, open.stdout + open.stderr);
  fs.writeFileSync(path.join(tickets, "01-one.md"), "# 01: One\n\n**Status:** ready-for-agent\n\n- [ ] Done\n");
  assert.equal(f.cli("changeset", "check-order", "--repo", f.target, "--change", "two").status, 1);
});

test("archive reports change-set progress without a post-archive out-of-order warning", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "prog", "--changes", "alpha,beta").status, 0);
  for (const id of ["alpha", "beta"]) {
    const d = path.join(f.target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true\n");
    fs.writeFileSync(path.join(d, "proposal.md"), "# Proposal\n\n## Why\nTest change-set progress output from archive.\n\n## What Changes\n\n- Test progress.\n");
    fs.writeFileSync(path.join(d, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n");
  }
  const later = f.cli("archive", "--repo", f.target, "--change", "beta", "--yes", "--json");
  assert.equal(later.status, 0, later.stdout + later.stderr);
  const data = JSON.parse(later.stdout);
  assert.match(data.changeSet.message, /1 of 2 archived; next: alpha/);
  assert.equal(data.changeSet.warning, "");
  const human = f.cli("archive", "--repo", f.target, "--change", "alpha", "--yes");
  assert.equal(human.status, 0, human.stdout + human.stderr);
  assert.match(human.stdout, /2 of 2 archived/);
  assert.ok(fs.existsSync(path.join(f.target, "openspec", "changesets", "archive", "prog", "changeset.json")));
});

test("archive omits the empty change-set message when it reports progress", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "quiet", "--changes", "one,two").status, 0);
  f.osRun("new", "change", "standalone");
  for (const id of ["one", "two", "standalone"]) {
    const d = path.join(f.target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true" + String.fromCharCode(10));
    fs.writeFileSync(path.join(d, "proposal.md"), ["# Proposal", "", "## Why", "Test the archive output for change sets and standalone changes.", "", "## What Changes", "", "- Test archive output.", ""].join(String.fromCharCode(10)));
    fs.writeFileSync(path.join(d, "design.md"), ["# Spec", "> Source: grilling-context.md", "", "## Problem Statement", "", "The fixture needs the AI Hero design sections.", "", "## Solution", "", "The fixture includes those sections.", "", "## User Stories", "", "1. As a user, I want the fixture to be valid, so that unrelated checks can run.", "", "## Implementation Decisions", "", "- Keep the fixture small.", "", "## Testing Decisions", "", "- Exercise the command under test.", "", "## Out of Scope", "", "- Unrelated behavior.", "", "## OpenSpec coverage", ""].join(String.fromCharCode(10)));
  }
  const one = f.cli("archive", "--repo", f.target, "--change", "one", "--yes");
  assert.equal(one.status, 0, one.stdout + one.stderr);
  assert.match(one.stdout, /1 of 2 archived; next: two/);
  assert.doesNotMatch(one.stdout, /No completed change sets to archive/);

  const standalone = f.cli("archive", "--repo", f.target, "--change", "standalone", "--yes");
  assert.equal(standalone.status, 0, standalone.stdout + standalone.stderr);
  assert.doesNotMatch(standalone.stdout, /No completed change sets to archive/);
  assert.doesNotMatch(standalone.stdout, /change-set progress/);

  const two = f.cli("archive", "--repo", f.target, "--change", "two", "--yes", "--json");
  assert.equal(two.status, 0, two.stdout + two.stderr);
  const data = JSON.parse(two.stdout);
  assert.ok(data.steps.some((s) => s.message === "Archived change set(s): quiet"));
  assert.ok(!data.steps.some((s) => /No completed change sets to archive/.test(s.message)));
  assert.ok(data.steps.some((s) => /2 of 2 archived/.test(s.message)));
});

test("CLI help lists changeset check-order with a description", () => {
  const help = execFileSync(process.execPath, [CLI_BIN, "--help"], { encoding: "utf8" });
  assert.match(help, /changeset check-order .*--change <id>/);
  assert.match(help, /Block apply when an earlier member of the change set is not done/);
});

test("changeset check-archive prints readable progress instead of JSON", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "prog", "--changes", "alpha,beta").status, 0);
  const human = f.cli("changeset", "check-archive", "--repo", f.target);
  assert.equal(human.status, 0, human.stdout + human.stderr);
  assert.equal(human.stdout.trim(), "0 of 2 archived in prog; next: alpha");
  assert.doesNotMatch(human.stdout, /^\{/);
  const json = f.cli("changeset", "check-archive", "--repo", f.target, "--json");
  assert.equal(json.status, 0, json.stdout + json.stderr);
  assert.equal(JSON.parse(json.stdout).ok, true);
  const cfg = fs.readFileSync(path.join(f.target, "openspec", "config.yaml"), "utf8");
  assert.match(cfg, /Relay the printed line to the user/);
  assert.match(cfg, /changeset check-archive-order/);
});

test("archive confirms an out-of-order member before changing files", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "prog", "--changes", "alpha,beta").status, 0);
  for (const id of ["alpha", "beta"]) {
    const d = path.join(f.target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true\n");
    fs.writeFileSync(path.join(d, "proposal.md"), "# Proposal\n\n## Why\nTest change-set archive order confirmation.\n\n## What Changes\n\n- Test order.\n");
    fs.writeFileSync(path.join(d, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n");
  }
  const order = f.cli("changeset", "check-archive-order", "--repo", f.target, "--change", "beta");
  assert.equal(order.status, 0, order.stdout + order.stderr);
  assert.match(order.stdout, /before earlier change-set member 'alpha'/);
  const blocked = f.cli("archive", "--repo", f.target, "--change", "beta", "--json");
  assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
  assert.match(blocked.stdout + blocked.stderr, /before earlier change-set member 'alpha'/);
  assert.match(blocked.stdout + blocked.stderr, /nothing was changed/);
  assert.ok(fs.existsSync(path.join(f.target, "openspec", "changes", "beta")));

  const later = f.cli("archive", "--repo", f.target, "--change", "beta", "--yes", "--json");
  assert.equal(later.status, 0, later.stdout + later.stderr);
  const data = JSON.parse(later.stdout);
  assert.equal(data.changeSet.warning, "");
  assert.ok(!data.steps.some((s) => /Warning:/.test(s.message || "")));
});

test("out-of-order archive asks once on a TTY and check-archive-order asks to confirm", (t) => {
  const f = csFixture(t);
  assert.equal(f.cli("setup", "--target", f.target, "--path", REPO_ROOT, "--skip-doctor").status, 0);
  assert.equal(f.cli("changeset", "create", "--repo", f.target, "--slug", "prog", "--changes", "alpha,beta").status, 0);
  for (const id of ["alpha", "beta"]) {
    const d = path.join(f.target, "openspec", "changes", id);
    fs.writeFileSync(path.join(d, ".openspec.yaml"), fs.readFileSync(path.join(d, ".openspec.yaml"), "utf8") + "skip_specs: true\n");
    fs.writeFileSync(path.join(d, "proposal.md"), "# Proposal\n\n## Why\nTest a single archive confirmation prompt.\n\n## What Changes\n\n- Test prompt.\n");
    fs.writeFileSync(path.join(d, "design.md"), "# Spec\n> Source: grilling-context.md\n## Problem Statement\n\nThe fixture needs the AI Hero design sections.\n\n## Solution\n\nThe fixture includes those sections.\n\n## User Stories\n\n1. As a user, I want the fixture to be valid, so that unrelated checks can run.\n\n## Implementation Decisions\n\n- Keep the fixture small.\n\n## Testing Decisions\n\n- Exercise the command under test.\n\n## Out of Scope\n\n- Unrelated behavior.\n\n## OpenSpec coverage\n\n");
  }
  const order = f.cli("changeset", "check-archive-order", "--repo", f.target, "--change", "beta");
  assert.equal(order.status, 0, order.stdout + order.stderr);
  assert.match(order.stdout, /Confirm with the user before archiving\./);

  const runPty = (answer) => {
    const cmd = "script -qefc " + JSON.stringify(process.execPath + " " + CLI_BIN + " archive --repo " + f.target + " --change beta") + " /dev/null";
    return null;
  };
  const py = `
import os, pty, sys, select, time
answer = sys.argv[1].encode()
args = sys.argv[2:]
pid, fd = pty.fork()
if pid == 0:
    os.execvp(args[0], args)
out = b""
sent = False
deadline = time.time() + 20
while time.time() < deadline:
    r, _, _ = select.select([fd], [], [], 0.5)
    if fd in r:
        try:
            chunk = os.read(fd, 4096)
        except OSError:
            break
        if not chunk:
            break
        out += chunk
        if (not sent) and b"[y/N]" in out:
            os.write(fd, answer + b"\\n")
            sent = True
    else:
        wpid, status = os.waitpid(pid, os.WNOHANG)
        if wpid:
            sys.stdout.buffer.write(out)
            sys.exit(os.waitstatus_to_exitcode(status))
else:
    os.kill(pid, 9)
sys.stdout.buffer.write(out)
_, status = os.waitpid(pid, 0)
sys.exit(os.waitstatus_to_exitcode(status))
`;
  const ptyRun = (answer) => {
    const res = spawnSync("python3", ["-c", py, answer, process.execPath, CLI_BIN, "archive", "--repo", f.target, "--change", "beta"], { encoding: "utf8", env: f.env });
    return { status: res.status, output: (res.stdout || "") + (res.stderr || "") };
  };
  const declined = ptyRun("n");
  assert.match(declined.output, /Archive cancelled; nothing was changed/);
  assert.equal(declined.output.split("[y/N]").length - 1, 1, declined.output);
  assert.match(declined.output, /before earlier change-set member 'alpha'/);
  assert.ok(fs.existsSync(path.join(f.target, "openspec", "changes", "beta")));

  const accepted = ptyRun("y");
  assert.equal(accepted.status, 0, accepted.output);
  assert.equal(accepted.output.split("[y/N]").length - 1, 1, accepted.output);
  assert.equal(fs.existsSync(path.join(f.target, "openspec", "changes", "beta")), false);
});

test("change-set proposal instruction avoids adding a second x-change-set key", () => {
  const schema = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  const line = schema.split("\n").find((l) => l.includes("every smaller change created when decomposing"));
  assert.ok(line);
  assert.match(line, /Make sure/);
  assert.ok(line.includes("changeset create normally sets it; don't add a second copy"));
  assert.match(line, /Do NOT set it on standalone single-capability changes/);
});

test("project before-archive check rejects duplicate metadata for bugfix and docs-only", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-project-duplicate-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(target);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, env, stdio: "pipe" });
  const setup = () => execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--skip-doctor"], { env, stdio: "pipe" });
  setup();
  const configPath = path.join(target, "openspec", "config.yaml");
  const config = fs.readFileSync(configPath, "utf8");
  assert.ok(config.includes("If this command fails, stop and fix the reported error before archiving."));
  const parsed = parseDocument(config);
  const old = parsed.getIn(["lifecycle", "actions", "changeset-check-archive-order", "instructions"]);
  parsed.setIn(["lifecycle", "actions", "changeset-check-archive-order", "instructions"], old.replace(/\nIf this command fails, stop and fix the reported error before archiving\./, ""));
  fs.writeFileSync(configPath, String(parsed));
  setup();
  assert.ok(fs.readFileSync(configPath, "utf8").includes("If this command fails, stop and fix the reported error before archiving."));

  const lifecycle = JSON.parse(execFileSync(OPENSPEC_BIN, ["lifecycle", "actions", "--json"], { cwd: target, env, encoding: "utf8" }));
  const before = (lifecycle.hooks || []).find((h) => h.hook === "change.archive.before");
  assert.ok(before.actions.some((a) => a.id === "changeset-check-archive-order" && a.mode === "auto"));
  for (const name of ["bugfix", "docs-only"]) {
    const preset = (lifecycle.presets || []).find((p) => p.name === name);
    const hooks = preset?.hooks || [];
    assert.ok(!hooks.some((h) => (h.actions || []).some((a) => a.id === "archive-promote")));
    const dir = path.join(target, "openspec", "changes", name);
    fs.mkdirSync(dir, { recursive: true });
    const meta = path.join(dir, ".openspec.yaml");
    fs.writeFileSync(meta, "preset: " + name + "\nskip_specs: true\nskip_specs: true\n");
    const bad = spawnSync(process.execPath, [CLI_BIN, "changeset", "check-archive-order", "--repo", target, "--change", name], { env, encoding: "utf8" });
    assert.equal(bad.status, 1, bad.stdout + bad.stderr);
    assert.ok((bad.stdout + bad.stderr).includes("Duplicate key 'skip_specs' in " + meta), bad.stdout + bad.stderr);
    fs.writeFileSync(meta, "preset: " + name + "\nskip_specs: true\n");
    const good = spawnSync(process.execPath, [CLI_BIN, "changeset", "check-archive-order", "--repo", target, "--change", name], { env, encoding: "utf8" });
    assert.equal(good.status, 0, good.stdout + good.stderr);
  }
});

test("changeset create refuses a missing --replace-change without changing files or HEAD", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-missing-replace-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  fs.mkdirSync(home);
  fs.mkdirSync(path.join(target, "openspec", "changes", "existing"), { recursive: true });
  fs.mkdirSync(path.join(target, "openspec", "changes", "archive", "2026-12-30-old"), { recursive: true });
  fs.writeFileSync(path.join(target, "openspec", "changes", "existing", ".openspec.yaml"), "preset: aihero\n");
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  const git = (...args) => execFileSync("git", ["-C", target, ...args], { env, encoding: "utf8" });
  git("init", "-q");
  git("add", "-A");
  git("-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "initial");
  const snapshot = (dir = target, rel = "") => {
    const out = {};
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!rel && entry.name === ".git") continue;
      const name = rel ? rel + "/" + entry.name : entry.name;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out[name + "/"] = "";
        Object.assign(out, snapshot(abs, name));
      } else out[name] = fs.readFileSync(abs).toString("base64");
    }
    return out;
  };
  const before = snapshot();
  const head = git("rev-parse", "HEAD");
  const status = git("status", "--porcelain");
  for (const missing of ["nope", "archive", "old"]) {
    for (const json of [false, true]) {
      const args = [CLI_BIN, "changeset", "create", "--repo", target, "--slug", "split", "--changes", "existing,new-child", "--replace-change", missing];
      if (json) args.push("--json");
      const result = spawnSync(process.execPath, args, { env, encoding: "utf8" });
      assert.notEqual(result.status, 0, result.stdout + result.stderr);
      assert.ok((result.stdout + result.stderr).includes("'" + missing + "'"), result.stdout + result.stderr);
      assert.deepEqual(snapshot(), before);
      assert.equal(git("rev-parse", "HEAD"), head);
      assert.equal(git("status", "--porcelain"), status);
    }
  }
});

test("setup refreshes lifecycle instructions without extra blank lines and repeated setup is byte-stable", (t) => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-stable-setup-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  fs.mkdirSync(home);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"), OPENSPEC_TELEMETRY: "0" };
  for (const mode of ["remote", "local"]) {
    const target = path.join(sandbox, mode);
    fs.mkdirSync(target);
    const setup = (sha = "a".repeat(40)) => execFileSync(process.execPath, [
      CLI_BIN, "setup", "--target", target,
      ...(mode === "local" ? ["--path", REPO_ROOT] : ["--sha", sha]),
      "--skip-doctor",
    ], { env, stdio: "pipe" });
    setup();
    const configPath = path.join(target, "openspec", "config.yaml");
    const initial = fs.readFileSync(configPath, "utf8");
    setup();
    assert.equal(fs.readFileSync(configPath, "utf8"), initial);

    const addition = "\n\n        If this command fails, stop and fix the reported error before archiving.\n";
    assert.ok(initial.includes(addition));
    const old = initial.replace(addition, "\n");
    fs.writeFileSync(configPath, old + "");
    setup();
    const refreshed = fs.readFileSync(configPath, "utf8");
    assert.equal(refreshed, initial);
    const current = parseDocument(refreshed).getIn(["lifecycle", "actions", "changeset-check-archive-order", "instructions"]);
    assert.ok(current.endsWith("If this command fails, stop and fix the reported error before archiving."));
    assert.match(refreshed, /If this command fails, stop and fix the reported error before archiving\.\n    changeset-apply-order:/);
    setup();
    assert.equal(fs.readFileSync(configPath, "utf8"), refreshed);

    if (mode === "remote") {
      fs.writeFileSync(configPath, old.replace(/\n/g, "\r\n"));
      setup("b".repeat(40));
      const updated = fs.readFileSync(configPath, "utf8");
      assert.equal(updated, initial.replace("a".repeat(40), "b".repeat(40)).replace(/\n/g, "\r\n"));
      setup("b".repeat(40));
      assert.equal(fs.readFileSync(configPath, "utf8"), updated);
    }
  }
});
