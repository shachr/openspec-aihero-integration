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

function installOpenSpecWorkflows(home) {
  for (const base of [".claude/skills", ".agents/skills"]) {
    for (const d of ["openspec-propose","openspec-explore","openspec-apply-change","openspec-update-change","openspec-sync-specs","openspec-archive-change","openspec-verify-change"]) {
      const dir = path.join(home, base, d);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), "# " + d + "\n");
    }
  }
}

test("classify-schema switches preset in .openspec.yaml on single match and OpenSpec resolves the switched schema", () => {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-06-"));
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

    // Docs-only -> switches to preset: docs-only (proposal -> tasks)
    execFileSync(OPENSPEC_BIN, ["new", "change", "edit-readme"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "edit-readme", "proposal.md"), "# Proposal\nUpdate README documentation and fix a typo.\n");
    const docsOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "edit-readme", "--json"], { encoding: "utf8" }));
    assert.equal(docsOut.switched, true);
    assert.equal(docsOut.targetSchema, "docs-only");
    const docsStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "edit-readme", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(docsStatus.schemaName, "docs-only");
    assert.deepEqual(docsStatus.artifacts.map((a) => a.id), ["proposal", "tasks"]);

    // Bugfix -> switches to preset: bugfix (proposal -> specs -> tasks)
    execFileSync(OPENSPEC_BIN, ["new", "change", "fix-parser"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "fix-parser", "proposal.md"), "# Proposal\nFix a regression bug where parser crashes on empty input.\n");
    const bugOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "fix-parser", "--json"], { encoding: "utf8" }));
    assert.equal(bugOut.switched, true);
    assert.equal(bugOut.targetSchema, "bugfix");
    const bugStatus = JSON.parse(execFileSync(OPENSPEC_BIN, ["status", "--change", "fix-parser", "--json"], { cwd: target, encoding: "utf8" }));
    assert.equal(bugStatus.schemaName, "bugfix");

    // Feature -> stays on aihero
    execFileSync(OPENSPEC_BIN, ["new", "change", "new-billing"], { cwd: target, stdio: "pipe" });
    fs.writeFileSync(path.join(target, "openspec", "changes", "new-billing", "proposal.md"), "# Proposal\nAdd new billing API endpoint and DB migration.\n");
    const featOut = JSON.parse(execFileSync(process.execPath, [CLI_BIN, "classify-schema", "--repo", target, "--change", "new-billing", "--json"], { encoding: "utf8" }));
    assert.equal(featOut.switched, false);
    assert.equal(featOut.targetSchema, "aihero");
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
