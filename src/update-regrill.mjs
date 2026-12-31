import fs from "node:fs";
import path from "node:path";
import { validateGrillingContext } from "./validate-grilling.mjs";
import { checkTicketGitState } from "./check-tickets.mjs";

export function runUpdateRegrill({ repoDir, changeId, delta, date = new Date().toISOString().slice(0, 10) }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");
  const specPath = path.join(changeDir, "design.md");

  if (!fs.existsSync(grillingPath)) return { ok: false, error: "Cannot re-grill: missing " + grillingPath };
  if (!delta || !delta.trim()) return { ok: false, error: "Update delta must be non-empty" };

  const gitState = checkTicketGitState(root, changeId);
  if (!gitState.ok) return gitState;

  const existing = fs.readFileSync(grillingPath, "utf8");
  const augmented = existing.trimEnd() + "\n\n## Update Round (" + date + ")\n\n" + delta.trim() + "\n";
  fs.writeFileSync(grillingPath, augmented, "utf8");

  const validation = validateGrillingContext(root, changeId, { checkSpec: false, requireContracts: true });
  if (!validation.ok) {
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
    nextStep: "Re-run /to-spec to synthesize a fresh openspec/changes/" + changeId + "/design.md from the updated grilling-context.md.",
  };
}
