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

const VALID_DESIGN = [
  "## Problem Statement", "Problem.",
  "## Solution", "Solution.",
  "## User Stories", "1. As a user, I want health checks, so that uptime is visible.",
  "## Implementation Decisions", "- Return 200 OK.",
  "## Testing Decisions", "- Test HTTP GET /health.",
  "## Out of Scope", "- Metrics.",
  "## Further Notes", "",
].join("\n\n");

test("validate-grilling requires grilling-context.md with Session log and --check-spec checks design.md headings", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-03-"));
  try {
    execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: tmp, stdio: "pipe" });
    execFileSync(OPENSPEC_BIN, ["new", "change", "g-demo"], { cwd: tmp, stdio: "pipe" });
    const cDir = path.join(tmp, "openspec", "changes", "g-demo");

    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo"]).status, 1);

    fs.writeFileSync(
      path.join(cDir, "grilling-context.md"),
      "# Grilling Context\n\n## Session log\n\nRound 1:\n1. GET /health returns 200 OK? Recommended: yes.\nUser: yes.\n"
    );
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo"]).status, 0);
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 1);

    fs.writeFileSync(path.join(cDir, "design.md"), "## Solution\nIncomplete design.\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 1);

    fs.writeFileSync(path.join(cDir, "design.md"), VALID_DESIGN + "\n");
    assert.equal(runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo", "--check-spec"]).status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate-grilling checks non-empty Session log and the template has Session log only", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-03-empty-"));
  try {
    const cDir = path.join(tmp, "openspec", "changes", "g-demo");
    fs.mkdirSync(cDir, { recursive: true });
    const g = path.join(cDir, "grilling-context.md");
    const run = () => runCli(["validate-grilling", "--repo", tmp, "--change", "g-demo"]);
    fs.writeFileSync(g, "   \n");
    assert.equal(run().status, 1);
    fs.writeFileSync(g, "# Grilling Context\n\n## Session log\n\n<!-- empty -->\n");
    assert.equal(run().status, 1);
    const tpl = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "templates", "grilling-context.md"), "utf8");
    assert.match(tpl, /^## Session log$/m);
    assert.doesNotMatch(tpl, /^## Shared understanding$/m);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
