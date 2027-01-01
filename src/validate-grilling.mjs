import fs from "node:fs";
import path from "node:path";
import { checkGlossaryDelta } from "./glossary-delta.mjs";
import { designStructureErrors } from "./check-spec-coverage.mjs";

const SESSION_LOG_HEADING = /^##[ \t]+Session log[ \t]*\r?$/m;
const FORBIDDEN_PLACEHOLDERS = [
  /\bTBD\b/,
  /\bTODO\b/,
];

function extractSessionLogBody(markdown) {
  const match = markdown.match(SESSION_LOG_HEADING);
  if (!match || match.index === undefined) return null;
  const start = match.index + match[0].length;
  const rest = markdown.slice(start);
  const nextHeading = rest.search(/^##\s+/m);
  const rawBody = nextHeading === -1 ? rest : rest.slice(0, nextHeading);
  return rawBody.replace(/<!--[\s\S]*?-->/g, "").trim();
}

export function validateGrillingContext(repoDir, changeId, { checkSpec = false } = {}) {
  const errors = [];
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");

  if (!fs.existsSync(grillingPath)) {
    return { ok: false, errors: ["Missing required artifact: " + grillingPath] };
  }
  const raw = fs.readFileSync(grillingPath, "utf8");
  const stripped = raw.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (stripped.length === 0) {
    errors.push("grilling-context.md is empty");
  } else {
    const sessionLog = extractSessionLogBody(raw);
    if (sessionLog === null) {
      errors.push("Missing required section: ## Session log");
    } else if (sessionLog.length === 0) {
      errors.push("Required section is empty: ## Session log");
    }
    for (const pat of FORBIDDEN_PLACEHOLDERS) {
      if (pat.test(stripped)) {
        errors.push("grilling-context.md contains literal placeholder (" + pat.source + ")");
        break;
      }
    }
  }

  // Structural check for glossary-delta.md (skips cleanly if absent)
  const glossary = checkGlossaryDelta({ repoDir: root, changeId });
  if (!glossary.ok) {
    errors.push(...glossary.errors);
  }

  // Structural check for unnumbered ADRs in adrs/
  const adrsDir = path.join(changeDir, "adrs");
  if (fs.existsSync(adrsDir) && fs.statSync(adrsDir).isDirectory()) {
    for (const file of fs.readdirSync(adrsDir).sort()) {
      if (/^\d+-/.test(file)) {
        errors.push("ADR in adrs/ must not have a numeric prefix: adrs/" + file);
      }
    }
  }

  if (checkSpec) {
    const specPath = path.join(changeDir, "design.md");
    if (!fs.existsSync(specPath)) {
      errors.push("Missing design.md at change root: " + specPath);
    } else {
      errors.push(...designStructureErrors(fs.readFileSync(specPath, "utf8")));
    }
  }

  return { ok: errors.length === 0, errors };
}
