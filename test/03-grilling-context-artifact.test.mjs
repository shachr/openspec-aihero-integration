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

test("validate-grilling requires grilling-context.md and --check-spec requires design.md referencing it", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-03-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "g-demo"], { cwd: tmp, stdio: "pipe" });
    const cDir = path.join(tmp, "openspec", "changes", "g-demo");

    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo"]).status, 1);

    fs.writeFileSync(
      path.join(cDir, "grilling-context.md"),
      "# Grilling Context\n\n## API Shape & SLA\nGET /health 200 OK, p99 < 50ms.\n\n## Event Shape\nN/A — confirmed with user: none.\n\n## DB Schema & Rollout/Migration\nN/A — confirmed with user: stateless.\n\n## Behavior Contract\nExisting health responses remain unchanged.\n\n## Observability Contract\nN/A — confirmed with user: no telemetry changes."
    );
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo"]).status, 0);
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 1);

    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec without source reference\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 1);

    fs.writeFileSync(path.join(cDir, "design.md"), "# Spec\n> Source: grilling-context.md\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate-grilling checks non-empty content and the template requires confirmed decisions", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-03-empty-"));
  try {
    const cDir = path.join(tmp, "openspec", "changes", "g-demo");
    fs.mkdirSync(cDir, { recursive: true });
    const g = path.join(cDir, "grilling-context.md");
    const nl = String.fromCharCode(10);
    const run = () => runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--json"]);
    for (const empty of ["", "  " + nl + String.fromCharCode(9)]) {
      fs.writeFileSync(g, empty);
      const r = run();
      assert.equal(r.status, 1);
      assert.match(r.stdout, /is empty/);
    }
    fs.writeFileSync(g, [
      "# G", "## API Shape & SLA", "GET", "## Event Shape", "None",
      "## DB Schema & Rollout/Migration", "None",
      "## Behavior Contract", "Preserves GET.",
      "## Observability Contract", "No telemetry changes.",
    ].join(nl));
    assert.equal(run().status, 0);
    const template = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "grilling-context.md"), "utf8");
    assert.match(template, /Record decisions explicitly confirmed with the user, with no unconfirmed assumptions/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
