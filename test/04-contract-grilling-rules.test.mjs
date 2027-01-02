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

test("validate-grilling fails on missing Session log or TBD placeholder and passes when filled", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-04-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "c-demo"], { cwd: tmp, stdio: "pipe" });
    const gPath = path.join(tmp, "openspec", "changes", "c-demo", "grilling-context.md");

    fs.writeFileSync(gPath, "# Grilling\n\nSome notes without Session log.\n");
    const miss = runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo", "--json"]);
    assert.equal(miss.status, 1);
    assert.match(miss.stdout, /Session log/i);

    fs.writeFileSync(gPath, "# Grilling\n\n## Session log\n\nRound 1: SLA TBD.\n");
    const tbd = runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo", "--json"]);
    assert.equal(tbd.status, 1);
    assert.match(tbd.stdout, /literal placeholder/i);

    fs.writeFileSync(gPath, "# Grilling\n\n## Session log\n\nRound 1:\n1. GET /v1/x returns 200 OK? Recommended: yes.\nUser: yes.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-demo"]).status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate-grilling allows the domain words todo/todos but rejects TODO and TBD placeholders", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-04-case-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "c-todo"], { cwd: tmp, stdio: "pipe" });
    const gPath = path.join(tmp, "openspec", "changes", "c-todo", "grilling-context.md");

    fs.writeFileSync(gPath, "# Grilling\n\n## Session log\n\nPOST /todos creates a todo item; tbd is lowercase.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-todo"]).status, 0);

    fs.writeFileSync(gPath, "# Grilling\n\n## Session log\n\nPOST /todos creates a todo; TODO fill later.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-todo"]).status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate-grilling structurally checks glossary-delta.md and unnumbered adrs/ while leaving judgment to the agent", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-04-struct-"));
  try {
    const cDir = path.join(tmp, "openspec", "changes", "c-struct");
    fs.mkdirSync(cDir, { recursive: true });
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), "# Grilling\n\n## Session log\n\nProbably maybe assumed wording is still structurally valid.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-struct"]).status, 0);

    fs.writeFileSync(path.join(cDir, "glossary-delta.md"), "Invalid glossary without operations.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-struct"]).status, 1);
    fs.rmSync(path.join(cDir, "glossary-delta.md"));

    fs.mkdirSync(path.join(cDir, "adrs"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "adrs", "0001-bad.md"), "# Bad\n");
    const badAdr = runCli(["validate-grilling", "--repo", tmp, "--change", "c-struct", "--json"]);
    assert.equal(badAdr.status, 1);
    assert.match(badAdr.stdout, /numeric prefix/);

    fs.rmSync(path.join(cDir, "adrs", "0001-bad.md"));
    fs.writeFileSync(path.join(cDir, "adrs", "use-sqlite.md"), "# Use SQLite\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "c-struct"]).status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
