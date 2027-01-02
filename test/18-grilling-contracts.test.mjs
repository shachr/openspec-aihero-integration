import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "openspec-aihero.mjs");

function runValidate(repo, change, extra = []) {
  try {
    const stdout = execFileSync(process.execPath, [CLI, "validate-grilling", "--repo", repo, "--change", change, ...extra, "--json"], { encoding: "utf8", stdio: "pipe" });
    return { status: 0, ...JSON.parse(stdout) };
  } catch (err) {
    return { status: err.status ?? 1, ...JSON.parse(err.stdout.toString()) };
  }
}

test("unfilled grilling template is rejected because Session log is empty", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-18-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "demo");
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(ROOT, "schemas", "aihero", "templates", "grilling-context.md"), path.join(dir, "grilling-context.md"));
  const r = runValidate(tmp, "demo");
  assert.equal(r.status, 1);
  assert.ok(r.errors.some((e) => /Session log/i.test(e)), JSON.stringify(r));
});

test("validate-grilling no longer requires proposal Confirmed Intent or five contract headings", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-18-slim-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "demo");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: aihero\n");
  fs.writeFileSync(path.join(dir, "proposal.md"), "# Proposal\n\n## Why\nVanilla proposal without Confirmed Intent.\n");
  fs.writeFileSync(path.join(dir, "grilling-context.md"), "# Grilling Context\n\n## Session log\n\nRound 1:\n1. Keep existing endpoints unchanged? Recommended: yes.\nUser: yes.\n");
  const r = runValidate(tmp, "demo");
  assert.equal(r.status, 0, JSON.stringify(r));
  assert.equal(fs.existsSync(path.join(ROOT, "src", "check-proposal-intent.mjs")), false);
});
