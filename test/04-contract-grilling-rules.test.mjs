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

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return { status: err.status ?? 1, stdout: err.stdout?.toString() || "", stderr: err.stderr?.toString() || "" };
  }
}

test("validate-grilling fails on missing mandatory contract section or assumed/TBD placeholder", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-04-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "c-demo"], { cwd: tmp, stdio: "pipe" });
    const gPath = path.join(tmp, "openspec", "changes", "c-demo", "grilling-context.md");

    // Missing DB Schema & Rollout/Migration
    fs.writeFileSync(gPath, "# Grilling\n\n## API Shape & SLA\nGET /x 200 OK.\n\n## Event Shape\nNone confirmed.\n");
    const missDb = runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo", "--json"]);
    assert.equal(missDb.status, 1);
    assert.match(missDb.stdout, /DB Schema/i);

    // Assumed / TBD rejected
    fs.writeFileSync(
      gPath,
      "# Grilling\n\n## API Shape & SLA\nAssumed REST JSON, SLA TBD.\n\n## Event Shape\nN/A — confirmed with user: none.\n\n## DB Schema & Rollout/Migration\nN/A — confirmed with user: none.\n"
    );
    const assumed = runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo", "--json"]);
    assert.equal(assumed.status, 1);
    assert.match(assumed.stdout, /forbidden assumption/i);

    // Fully answered passes
    fs.writeFileSync(
      gPath,
      "# Grilling\n\n## API Shape & SLA\nGET /v1/x returns 200 OK, p99 < 100ms.\n\n## Event Shape\nN/A — confirmed with user: no events.\n\n## DB Schema & Rollout/Migration\nAdd nullable col; zero-downtime deploy.\n"
    );
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo"]).status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate-grilling allows the domain words todo/todos but rejects TODO, TBD, and assumed placeholders", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-04-case-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "todo-app"], { cwd: tmp, stdio: "pipe" });
    const gPath = path.join(tmp, "openspec", "changes", "todo-app", "grilling-context.md");
    const write = (api) => fs.writeFileSync(gPath, [
      "# Grilling", "",
      "## API Shape & SLA", api, "",
      "## Event Shape", "A todo.completed event is emitted when a todo is marked done.", "",
      "## DB Schema & Rollout/Migration", "The todos table stores id, title, and completed; existing rows are migrated.", "",
    ].join("\n"));
    const run = () => runCli(["validate-grilling", "--repo", tmp, "--change", "todo-app", "--json"]);

    write("GET /todos returns all todos and POST /todos creates a todo; Todo lists render in under 100ms.");
    const ok = run();
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);

    for (const placeholder of ["TODO", "TBD", "assumed", "Assumed"]) {
      write("GET /todos returns all todos; the SLA is " + placeholder + " for now.");
      const bad = run();
      assert.equal(bad.status, 1, placeholder + ": " + bad.stdout + bad.stderr);
      assert.match(bad.stdout, /forbidden assumption/i);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
