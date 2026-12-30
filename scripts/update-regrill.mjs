#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateGrillingContext } from "./validate-grilling.mjs";

export function runUpdateRegrill({ repoDir, changeId, delta, date = new Date().toISOString().slice(0, 10) }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");
  const specPath = path.join(changeDir, "spec.md");

  if (!fs.existsSync(grillingPath)) {
    return { ok: false, error: "Cannot re-grill: missing " + grillingPath };
  }
  if (!delta || !delta.trim()) {
    return { ok: false, error: "Update delta must be non-empty" };
  }

  const existing = fs.readFileSync(grillingPath, "utf8");
  const augmented =
    existing.trimEnd() +
    "\n\n## Update Round (" +
    date +
    ")\n\n" +
    delta.trim() +
    "\n";
  fs.writeFileSync(grillingPath, augmented, "utf8");

  const validation = validateGrillingContext(root, changeId, { checkSpec: false, requireContracts: true });
  if (!validation.ok) {
    // Roll back grilling-context.md if the update broke validation
    fs.writeFileSync(grillingPath, existing, "utf8");
    return { ok: false, error: "Updated grilling-context.md failed validation: " + validation.errors.join("; ") };
  }

  let deletedStaleSpec = false;
  if (fs.existsSync(specPath)) {
    fs.unlinkSync(specPath);
    deletedStaleSpec = true;
  }

  return {
    ok: true,
    grillingPath,
    deletedStaleSpec,
    nextStep: "Re-run /to-spec to synthesize a fresh openspec/changes/" + changeId + "/spec.md from the updated grilling-context.md.",
  };
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", delta: "", deltaFile: "", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--delta" && argv[i + 1]) opts.delta = argv[++i];
    else if (a === "--delta-file" && argv[i + 1]) opts.deltaFile = path.resolve(argv[++i]);
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.change) {
    console.error("Usage: update-regrill.mjs --repo <dir> --change <id> (--delta <text> | --delta-file <path>) [--json]");
    process.exit(2);
  }
  const deltaText = opts.deltaFile ? fs.readFileSync(opts.deltaFile, "utf8") : opts.delta;
  const res = runUpdateRegrill({ repoDir: opts.repo, changeId: opts.change, delta: deltaText });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log(res.nextStep);
  else console.error("UPDATE REGRILL ERROR: " + res.error);
  process.exit(res.ok ? 0 : 1);
}
