#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { auditChangeLayout } from "./check-layout.mjs";
import { validateGrillingContext } from "./validate-grilling.mjs";

function resolveOpenspecBin(repoDir, explicitBin) {
  if (explicitBin) return explicitBin;
  const local = path.join(path.resolve(repoDir), "node_modules", ".bin", "openspec");
  if (fs.existsSync(local)) return local;
  const pkgLocal = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "node_modules", ".bin", "openspec");
  if (fs.existsSync(pkgLocal)) return pkgLocal;
  return "openspec";
}

function readChangeSchema(changeDir) {
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return "aihero";
  const m = fs.readFileSync(metaPath, "utf8").match(/^schema:\s*([^\s#]+)/m);
  return m ? m[1] : "aihero";
}

export function runReviewGate({ repoDir, changeId, openspecBin = "" }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const checks = [];

  if (!fs.existsSync(changeDir)) {
    return {
      ok: false,
      verdict: "BLOCKED",
      authority: "openspec-verify",
      aiheroInternalReview: "non-binding",
      checks: [{ name: "change-exists", passed: false, detail: "Change directory not found: " + changeDir }],
    };
  }

  // 1. OpenSpec strict validation (authoritative)
  const bin = resolveOpenspecBin(root, openspecBin);
  try {
    execFileSync(bin, ["validate", changeId, "--strict"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    checks.push({ name: "openspec-validate-strict", passed: true, detail: "openspec validate --strict passed" });
  } catch (err) {
    const msg = (err.stderr || err.stdout || String(err)).trim();
    checks.push({ name: "openspec-validate-strict", passed: false, detail: msg });
  }

  // 2. Tasks completion check
  const tasksPath = path.join(changeDir, "tasks.md");
  if (!fs.existsSync(tasksPath)) {
    checks.push({ name: "tasks-complete", passed: false, detail: "Missing tasks.md" });
  } else {
    const raw = fs.readFileSync(tasksPath, "utf8");
    const unchecked = (raw.match(/^- \[ \]/gm) || []).length;
    const checked = (raw.match(/^- \[[xX]\]/gm) || []).length;
    if (unchecked > 0 || checked === 0) {
      checks.push({
        name: "tasks-complete",
        passed: false,
        detail: unchecked + " incomplete task(s), " + checked + " completed",
      });
    } else {
      checks.push({ name: "tasks-complete", passed: true, detail: checked + "/" + checked + " tasks complete" });
    }
  }

  // 3. Layout audit
  const layout = auditChangeLayout(root, changeId);
  checks.push({
    name: "change-folder-layout",
    passed: layout.ok,
    detail: layout.ok ? "Layout clean" : layout.errors.join("; "),
  });

  // 4. Grilling context + spec.md check (when using aihero schema)
  const schema = readChangeSchema(changeDir);
  if (schema === "aihero") {
    const grilling = validateGrillingContext(root, changeId, { checkSpec: true, requireContracts: true });
    checks.push({
      name: "grilling-and-spec",
      passed: grilling.ok,
      detail: grilling.ok ? "grilling-context.md and spec.md valid" : grilling.errors.join("; "),
    });
  }

  const allPassed = checks.every((c) => c.passed);
  return {
    ok: allPassed,
    verdict: allPassed ? "PASSED" : "BLOCKED",
    authority: "openspec-verify",
    aiheroInternalReview: "non-binding",
    adversarialReviewAllowed: allPassed,
    checks,
  };
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", openspecBin: "", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--openspec-bin" && argv[i + 1]) opts.openspecBin = path.resolve(argv[++i]);
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.change) {
    console.error("Usage: review-gate.mjs --repo <dir> --change <id> [--openspec-bin <path>] [--json]");
    process.exit(2);
  }
  const res = runReviewGate({ repoDir: opts.repo, changeId: opts.change, openspecBin: opts.openspecBin });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else {
    console.log("Review Gate Verdict: " + res.verdict + " (authority: " + res.authority + "; AI Hero internal review: " + res.aiheroInternalReview + ")");
    for (const c of res.checks) console.log("  [" + (c.passed ? "PASS" : "FAIL") + "] " + c.name + ": " + c.detail);
  }
  process.exit(res.ok ? 0 : 1);
}
