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

function installOpenSpecWorkflows(home) {
  for (const base of [".claude/skills", ".agents/skills"]) {
    for (const d of ["openspec-propose","openspec-explore","openspec-apply-change","openspec-update-change","openspec-sync-specs","openspec-archive-change","openspec-verify-change"]) {
      const dir = path.join(home, base, d);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + d + "\n");
    }
  }
}

const GRILLING = "# Grilling\n\n## API Shape & SLA\nGET /health 200 OK, p99 < 50ms.\n\n## Event Shape\nN/A — confirmed with user: none.\n\n## DB Schema & Rollout/Migration\nN/A — confirmed with user: stateless.\n" + "\n## Behavior Contract\nExisting health responses remain unchanged.\n\n## Observability Contract\nN/A — confirmed with user: no telemetry changes.";
const DELTA = "# Spec Delta\n\n## Purpose\nHealth.\n\n## ADDED Requirements\n\n### Requirement: Health\nThe system SHALL return 200.\n\n#### Scenario: Ok\n- **WHEN** called\n- **THEN** 200\n";

function git(cwd, ...args) {
  return execFileSync("git", ["-C", cwd, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function commitAll(cwd) {
  git(cwd, "add", "-A");
  git(cwd, "commit", "-q", "--allow-empty", "-m", "test commit");
  return git(cwd, "rev-parse", "HEAD");
}

test("update-regrill augments grilling-context.md, deletes stale design.md, and marks design ready in OpenSpec", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-10-"));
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
    execFileSync(OPENSPEC_BIN, ["new", "change", "regrill-x"], { cwd: target, stdio: "pipe" });

    const cDir = path.join(target, "openspec", "changes", "regrill-x");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), DELTA);
    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n");

    git(target, "init", "-q");
    commitAll(target);
    const out = JSON.parse(
      execFileSync(process.execPath, [CLI_BIN, "update-regrill", "--repo", target, "--change", "regrill-x", "--delta", "- **Q**: Add uptime? **A**: Yes, integer seconds.", "--json"], { encoding: "utf8" })
    );
    assert.equal(out.ok, true);
    assert.equal(out.deletedStaleSpec, true);
    assert.equal(fs.existsSync(path.join(cDir, "design.md")), false);
    assert.match(fs.readFileSync(path.join(cDir, "grilling-context.md"), "utf8"), /integer seconds/);

    const status = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "regrill-x", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(status.artifacts.find((a) => a.id === "design").status, "ready");
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

function ticketFile(nn, title, status, boxes, extra = "") {
  return "# " + nn + ": " + title + "\n\n**What to build:** " + title + ".\n\n**Blocked by:** None (can start immediately)\n\n**Status:** " + status + "\n" + extra + "\n" + boxes.join("\n") + "\n";
}

function setupTicketChange() {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-10-tickets-"));
  const home = path.join(sandbox, "home");
  const xdg = path.join(sandbox, "xdg");
  const target = path.join(sandbox, "target");
  for (const d of [home, xdg, target]) fs.mkdirSync(d, { recursive: true });
  installOpenSpecWorkflows(home);
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: xdg };
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: target, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "install"], { env, stdio: "pipe" });
  execFileSync(process.execPath, [CLI_BIN, "setup", "--target", target, "--path", REPO_ROOT, "--openspec-bin", OPENSPEC_BIN], { env, stdio: "pipe" });
  execFileSync(OPENSPEC_BIN, ["new", "change", "upd"], { cwd: target, stdio: "pipe" });
  const cDir = path.join(target, "openspec", "changes", "upd");
  fs.writeFileSync(path.join(cDir, "grilling-context.md"), GRILLING);
  const tDir = path.join(cDir, "tickets");
  fs.mkdirSync(tDir);
  const base = {
    "01-done.md": ticketFile("01", "Done one", "done", ["- [x] a", "- [x] b"]),
    "02-progress.md": ticketFile("02", "In progress", "in-progress", ["- [x] c", "- [ ] d"]),
    "03-todo.md": ticketFile("03", "Not started", "ready-for-agent", ["- [ ] e"]),
    "04-obsolete.md": ticketFile("04", "Obsolete", "ready-for-agent", ["- [ ] f"]),
  };
  for (const [f, body] of Object.entries(base)) fs.writeFileSync(path.join(tDir, f), body);
  git(target, "init", "-q");
  const baseCommit = commitAll(target);
  execFileSync(process.execPath, [CLI_BIN, "update-regrill", "--repo", target, "--change", "upd", "--delta", "- **Q**: Change? **A**: Yes."], { env, stdio: "pipe" });
  const check = (...extra) => {
    try {
      const stdout = execFileSync(process.execPath, [CLI_BIN, "check-tickets", "--repo", target, "--change", "upd", "--json", ...extra], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { status: 0, json: JSON.parse(stdout) };
    } catch (err) {
      return { status: err.status, json: JSON.parse(err.stdout) };
    }
  };
  const write = (f, body) => fs.writeFileSync(path.join(tDir, f), body);
  return { sandbox, target, cDir, tDir, base, baseCommit, check, write, cleanup: () => fs.rmSync(sandbox, { recursive: true, force: true }) };
}

test("update-regrill uses committed git state, and an unchanged or compliant ticket update passes check-tickets", () => {
  const s = setupTicketChange();
  try {
    for (const [f, body] of Object.entries(s.base)) assert.equal(git(s.target, "show", "HEAD:openspec/changes/upd/tickets/" + f), body.trim());
    assert.equal(fs.readdirSync(s.cDir).some((f) => f.endsWith(".json")), false);
    const initial = s.check();
    assert.equal(initial.status, 0);
    assert.equal(initial.json.base, "HEAD");

    // Not-started ticket rewritten; obsolete one superseded with reason and plain bullets; new rework ticket after highest NN, blocked by done 01.
    s.write("03-todo.md", ticketFile("03", "Not started, rewritten", "ready-for-agent", ["- [ ] e2"]));
    s.write("04-obsolete.md", ticketFile("04", "Obsolete", "superseded", ["- f"], "\n**Reason:** Dropped by the update round.\n"));
    s.write("05-rework-done-one.md", ticketFile("05", "Rework of 01", "ready-for-agent", ["- [ ] g"]).replace("**Blocked by:** None (can start immediately)", "**Blocked by:** 01"));
    const ok = s.check();
    assert.equal(ok.status, 0, JSON.stringify(ok.json.errors));
    assert.equal(fs.readFileSync(path.join(s.tDir, "01-done.md"), "utf8"), s.base["01-done.md"]);
  } finally {
    s.cleanup();
  }
});

test("check-tickets fails when a done ticket is edited, deleted, or renumbered", () => {
  for (const mode of ["edited", "deleted", "renumbered"]) {
    const s = setupTicketChange();
    try {
      if (mode === "edited") s.write("01-done.md", s.base["01-done.md"] + "\nExtra note.\n");
      if (mode === "deleted") fs.unlinkSync(path.join(s.tDir, "01-done.md"));
      if (mode === "renumbered") fs.renameSync(path.join(s.tDir, "01-done.md"), path.join(s.tDir, "06-done.md"));
      const res = s.check();
      assert.equal(res.status, 1, mode);
      const pattern = mode === "edited" ? /Done ticket tickets\/01-done\.md was edited/ : mode === "deleted" ? /Done ticket tickets\/01-done\.md was deleted/ : /Done ticket tickets\/01-done\.md was renumbered to tickets\/06-done\.md/;
      assert.match(res.json.errors.join("\n"), pattern, mode);
    } finally {
      s.cleanup();
    }
  }
});

test("check-tickets fails when a ticket is deleted instead of superseded, or a superseded ticket keeps open boxes or lacks a reason", () => {
  const cases = [
    ["deleted", (s) => fs.unlinkSync(path.join(s.tDir, "04-obsolete.md")), /Ticket tickets\/04-obsolete\.md was deleted/],
    ["open boxes", (s) => s.write("04-obsolete.md", ticketFile("04", "Obsolete", "superseded", ["- [ ] f"], "\n**Reason:** Dropped.\n")), /still has 1 open checkbox/],
    ["no reason", (s) => s.write("04-obsolete.md", ticketFile("04", "Obsolete", "superseded", ["- f"])), /no one-line reason/],
  ];
  for (const [name, mutate, pattern] of cases) {
    const s = setupTicketChange();
    try {
      mutate(s);
      const res = s.check();
      assert.equal(res.status, 1, name);
      assert.match(res.json.errors.join("\n"), pattern, name);
    } finally {
      s.cleanup();
    }
  }
});

test("check-tickets fails when numbering is reused or a new ticket is not numbered after the highest existing number", () => {
  const dup = setupTicketChange();
  try {
    dup.write("03-other.md", ticketFile("03", "Other", "ready-for-agent", ["- [ ] h"]));
    const res = dup.check();
    assert.equal(res.status, 1);
    assert.match(res.json.errors.join("\n"), /Numbering reused/);
  } finally {
    dup.cleanup();
  }

  const low = setupTicketChange();
  try {
    fs.unlinkSync(path.join(low.tDir, "04-obsolete.md"));
    low.write("04-replacement.md", ticketFile("04", "Replacement", "ready-for-agent", ["- [ ] h"]));
    const res = low.check();
    assert.equal(res.status, 1);
    assert.match(res.json.errors.join("\n"), /reuses number 04/);
  } finally {
    low.cleanup();
  }
});

test("schema update path states the ticket update rules, including stopping to ask before changing in-progress tickets", () => {
  const schema = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  assert.match(schema, /Done tickets are frozen/);
  assert.match(schema, /Status:\*\* superseded/);
  assert.match(schema, /numbered after the highest existing NN/);
  assert.match(schema, /STOP and ask the user before changing them/);
  assert.match(schema, /openspec-aihero check-tickets --repo \. --change <id>/);
});

test("update-regrill refuses dirty ticket files and leaves the change unchanged", () => {
  const modes = ["modified", "staged", "untracked", "deleted"];
  for (const mode of modes) {
    const s = setupTicketChange();
    try {
      fs.writeFileSync(path.join(s.cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n");
      if (mode === "modified" || mode === "staged") s.write("03-todo.md", s.base["03-todo.md"] + "\nChanged.\n");
      if (mode === "staged") git(s.target, "add", "openspec/changes/upd/tickets/03-todo.md");
      if (mode === "untracked") s.write("05-new.md", ticketFile("05", "New", "ready-for-agent", ["- [ ] h"]));
      if (mode === "deleted") fs.unlinkSync(path.join(s.tDir, "03-todo.md"));
      const before = fs.readFileSync(path.join(s.cDir, "grilling-context.md"), "utf8");
      const res = spawnSync(process.execPath, [CLI_BIN, "update-regrill", "--repo", s.target, "--change", "upd", "--delta", "Another change", "--json"], { encoding: "utf8" });
      assert.equal(res.status, 1, mode + ": " + res.stdout + res.stderr);
      assert.match(res.stdout, /openspec\/changes\/upd\/tickets\/ has uncommitted changes/, mode);
      assert.equal(fs.readFileSync(path.join(s.cDir, "grilling-context.md"), "utf8"), before);
      assert.equal(fs.existsSync(path.join(s.cDir, "design.md")), true);
    } finally {
      s.cleanup();
    }
  }
});

test("update-regrill allows uncommitted changes outside tickets and refuses a non-git directory", () => {
  const s = setupTicketChange();
  try {
    const run = () => spawnSync(process.execPath, [CLI_BIN, "update-regrill", "--repo", s.target, "--change", "upd", "--delta", "Another change", "--json"], { encoding: "utf8" });
    // The first update already left grilling-context.md uncommitted; tickets are still clean.
    assert.equal(run().status, 0);

    fs.writeFileSync(path.join(s.cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n");
    fs.rmSync(path.join(s.target, ".git"), { recursive: true, force: true });
    const before = fs.readFileSync(path.join(s.cDir, "grilling-context.md"), "utf8");
    const res = run();
    assert.equal(res.status, 1, res.stdout + res.stderr);
    assert.match(res.stdout, /is not a git repository/);
    assert.equal(fs.readFileSync(path.join(s.cDir, "grilling-context.md"), "utf8"), before);
    assert.equal(fs.existsSync(path.join(s.cDir, "design.md")), true);

    const checked = s.check();
    assert.equal(checked.status, 1);
    assert.match(checked.json.errors.join("\n"), /is not a git repository/);
  } finally {
    s.cleanup();
  }
});

test("check-tickets --base compares against the given git ref and rejects unknown refs", () => {
  const s = setupTicketChange();
  try {
    s.write("01-done.md", s.base["01-done.md"] + "\nEdited later.\n");
    assert.equal(s.check().status, 1);
    commitAll(s.target);
    // HEAD now contains the edit; the earlier commit still shows it.
    assert.equal(s.check().status, 0);
    const earlier = s.check("--base", s.baseCommit);
    assert.equal(earlier.status, 1);
    assert.match(earlier.json.errors.join("\n"), /Done ticket tickets\/01-done\.md was edited/);
    assert.equal(s.check("--base", "HEAD~1").status, 1);

    const unknown = s.check("--base", "no-such-ref");
    assert.equal(unknown.status, 1);
    assert.match(unknown.json.errors.join("\n"), /Git ref not found: no-such-ref/);
  } finally {
    s.cleanup();
  }
});

test("schema update instructions mention updating the delta specs", () => {
  const schema = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
  const start = schema.indexOf("Update path (`openspec-update-change`)");
  assert.ok(start >= 0);
  const section = schema.slice(start, schema.indexOf("requires:", start));
  assert.match(section, /update the delta specs/i);
  assert.match(section, /openspec\/changes\/<id>\/specs\//);
});
