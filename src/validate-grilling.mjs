import fs from "node:fs";
import path from "node:path";

export function validateGrillingContext(repoDir, changeId, { checkSpec = false } = {}) {
  const errors = [];
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");

  if (!fs.existsSync(grillingPath)) {
    return { ok: false, errors: ["Missing required artifact: " + grillingPath] };
  }
  const content = fs.readFileSync(grillingPath, "utf8").trim();
  if (content.length < 20) {
    errors.push("grilling-context.md is empty or too short to serve as input to /to-spec");
  }
  if (checkSpec) {
    const specPath = path.join(changeDir, "design.md");
    if (!fs.existsSync(specPath)) {
      errors.push("Missing design.md at change root: " + specPath);
    } else if (!/grilling-context\.md/.test(fs.readFileSync(specPath, "utf8"))) {
      errors.push("design.md must reference grilling-context.md as its sole input");
    }
  }
  return { ok: errors.length === 0, errors };
}
