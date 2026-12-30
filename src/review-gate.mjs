import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { resolveCommand, spawnOptions } from "./platform.mjs";
import { PACKAGE_ROOT } from "./paths.mjs";
import { auditChangeLayout } from "./check-layout.mjs";
import { checkSpecCoverage } from "./check-spec-coverage.mjs";
import { validateGrillingContext } from "./validate-grilling.mjs";
import { checkTickets, readTickets } from "./check-tickets.mjs";
import { checkGlossaryDelta } from "./glossary-delta.mjs";
import { checkPurposeLength } from "./check-purpose.mjs";
import { explainMetadataError } from "./metadata-error.mjs";

function resolveOpenspecBin(repoDir, explicitBin) {
  if (explicitBin) return explicitBin;
  const local = path.join(path.resolve(repoDir), "node_modules", ".bin", "openspec");
  if (fs.existsSync(local)) return local;
  const localCmd = local + ".cmd";
  if (fs.existsSync(localCmd)) return localCmd;
  const pkgLocal = path.join(PACKAGE_ROOT, "node_modules", ".bin", "openspec");
  if (fs.existsSync(pkgLocal)) return pkgLocal;
  return "openspec";
}

function readChangeWorkflow(changeDir) {
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return "aihero";
  const raw = fs.readFileSync(metaPath, "utf8");
  const m = raw.match(/^(?:preset|schema):\s*([^\s#]+)/m);
  return m ? m[1] : "aihero";
}

export function runReviewGate({ repoDir, changeId, openspecBin = "", base = "HEAD" }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const checks = [];

  if (!fs.existsSync(changeDir)) {
    return {
      ok: false,
      verdict: "BLOCKED",
      authority: "openspec-verify",
      aiheroInternalReview: "non-binding",
      adversarialReviewAllowed: false,
      checks: [{ name: "change-exists", passed: false, detail: "Change directory not found: " + changeDir }],
    };
  }

  const bin = resolveOpenspecBin(root, openspecBin);
  try {
    const resolved = resolveCommand(bin);
    execFileSync(resolved.command, [...resolved.prefixArgs, "validate", changeId, "--strict"], spawnOptions({ cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    checks.push({ name: "openspec-validate-strict", passed: true, detail: "openspec validate --strict passed" });
  } catch (err) {
    checks.push({ name: "openspec-validate-strict", passed: false, detail: explainMetadataError(changeDir, (err.stderr || err.stdout || String(err)).trim()) });
  }

  const workflow = readChangeWorkflow(changeDir);
  if (workflow === "bugfix" || workflow === "docs-only") {
    // Golden-path schemas keep their own simple tasks.md checklist.
    const tasksPath = path.join(changeDir, "tasks.md");
    if (!fs.existsSync(tasksPath)) {
      checks.push({ name: "tasks-complete", passed: false, detail: "Missing tasks.md" });
    } else {
      const raw = fs.readFileSync(tasksPath, "utf8");
      const unchecked = (raw.match(/^\s*[-*] \[ \]/gm) || []).length;
      const checked = (raw.match(/^\s*[-*] \[[xX]\]/gm) || []).length;
      checks.push(
        unchecked > 0 || checked === 0
          ? { name: "tasks-complete", passed: false, detail: unchecked + " incomplete task(s), " + checked + " completed" }
          : { name: "tasks-complete", passed: true, detail: checked + "/" + checked + " tasks complete" }
      );
    }
  } else {
    // aihero: same glob OpenSpec tracks (apply.tracks: tickets/*.md).
    const tickets = readTickets(changeDir);
    if (tickets.length === 0) {
      checks.push({ name: "tickets-complete", passed: false, detail: "No ticket files matched tickets/*.md" });
    } else {
      const active = tickets.filter((t) => t.state !== "superseded");
      const open = active.reduce((n, t) => n + t.open, 0);
      const checked = active.reduce((n, t) => n + t.checked, 0);
      const noBoxes = active.filter((t) => t.boxes === 0).map((t) => t.file);
      const problems = [];
      if (open > 0) problems.push(open + " open acceptance checkbox(es)");
      if (checked === 0) problems.push("no checked acceptance checkboxes");
      if (noBoxes.length) problems.push("ticket(s) without acceptance checkboxes: " + noBoxes.join(", "));
      checks.push(
        problems.length
          ? { name: "tickets-complete", passed: false, detail: problems.join("; ") + " across tickets/*.md" }
          : { name: "tickets-complete", passed: true, detail: checked + "/" + checked + " acceptance checkboxes ticked across " + active.length + " ticket(s)" }
      );

      const inconsistent = [];
      for (const t of tickets) {
        if (t.state === "superseded") {
          if (t.open > 0) inconsistent.push(t.file + " is superseded but still has open checkboxes");
          continue;
        }
        const allTicked = t.boxes > 0 && t.open === 0;
        const statusDone = t.status === "done";
        if (allTicked && !statusDone) inconsistent.push(t.file + " has all boxes ticked but Status is '" + (t.status || "missing") + "'");
        if (statusDone && !allTicked) inconsistent.push(t.file + " has Status: done but " + (t.boxes === 0 ? "no acceptance checkboxes" : t.open + " open checkbox(es)"));
      }
      checks.push(
        inconsistent.length
          ? { name: "ticket-status-consistent", passed: false, detail: inconsistent.join("; ") }
          : { name: "ticket-status-consistent", passed: true, detail: "Every fully ticked ticket has Status: done and vice versa" }
      );
    }

    const ticketRules = checkTickets({ repoDir: root, changeId, base });
    checks.push({
      name: "ticket-update-rules",
      passed: ticketRules.ok,
      detail: ticketRules.ok ? "check-tickets passed against git " + ticketRules.base : ticketRules.errors.join("; "),
    });
  }

  const layout = auditChangeLayout(root, changeId);
  checks.push({ name: "change-folder-layout", passed: layout.ok, detail: layout.ok ? "Layout clean" : layout.errors.join("; ") });

  if (readChangeWorkflow(changeDir) === "aihero") {
    const grilling = validateGrillingContext(root, changeId, { checkSpec: true, requireContracts: true });
    checks.push({ name: "grilling-and-spec", passed: grilling.ok, detail: grilling.ok ? "grilling-context.md and design.md valid" : grilling.errors.join("; ") });
  }

  if (readChangeWorkflow(changeDir) === "aihero") {
    const coverage = checkSpecCoverage({ repoDir: root, changeId });
    checks.push({ name: "spec-coverage", passed: coverage.ok, detail: coverage.detail || coverage.errors.join("; ") });
  }

  if (readChangeWorkflow(changeDir) === "aihero") {
    const glossary = checkGlossaryDelta({ repoDir: root, changeId });
    checks.push({
      name: "glossary-delta",
      passed: glossary.ok,
      detail: glossary.ok ? (glossary.skipped ? "No glossary-delta.md" : "glossary-delta.md parses and can merge") : glossary.errors.join("; "),
    });
  }

  const purpose = checkPurposeLength({ repoDir: root, changeId });
  checks.push({
    name: "purpose-length",
    passed: purpose.ok,
    detail: purpose.ok ? "New capability Purpose length is sufficient" : purpose.errors.join("; "),
  });

  const ok = checks.every((c) => c.passed);
  return {
    ok,
    verdict: ok ? "PASSED" : "BLOCKED",
    authority: "openspec-verify",
    aiheroInternalReview: "non-binding",
    adversarialReviewAllowed: ok,
    checks,
  };
}
