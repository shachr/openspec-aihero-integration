import fs from "node:fs";
import path from "node:path";

export const MANDATORY_CONTRACT_SECTIONS = [
  { id: "api-shape-sla", label: "API Shape & SLA", headingRegex: /^##\s+.*api\s+shape.*(?:sla)?/im },
  { id: "event-shape", label: "Event Shape", headingRegex: /^##\s+.*event\s+shape/im },
  { id: "db-schema-rollout", label: "DB Schema & Rollout/Migration", headingRegex: /^##\s+.*db\s+schema.*(?:rollout|migration)/im },
];

const FORBIDDEN_PLACEHOLDERS = [
  /\bTBD\b/,
  /\bTODO\b/,
  /\bassumed\b/i,
  /\bassuming\b/i,
  /\bto be decided\b/i,
  /\bunanswered\b/i,
  /\bleft to implementation\b/i,
  /<explicit answer/i,
];

function extractSectionBody(markdown, headingRegex) {
  const match = markdown.match(headingRegex);
  if (!match || match.index === undefined) return null;
  const start = match.index + match[0].length;
  const rest = markdown.slice(start);
  const nextHeading = rest.search(/^##\s+/m);
  const rawBody = nextHeading === -1 ? rest : rest.slice(0, nextHeading);
  return rawBody.replace(/<!--[\s\S]*?-->/g, "").trim();
}

export function validateGrillingContext(repoDir, changeId, { checkSpec = false, requireContracts = true } = {}) {
  const errors = [];
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");

  if (!fs.existsSync(grillingPath)) {
    return { ok: false, errors: ["Missing required artifact: " + grillingPath] };
  }
  const content = fs.readFileSync(grillingPath, "utf8").trim();
  if (content.length === 0) {
    errors.push("grilling-context.md is empty");
  }

  if (requireContracts) {
    for (const sec of MANDATORY_CONTRACT_SECTIONS) {
      const body = extractSectionBody(content, sec.headingRegex);
      if (body === null) {
        errors.push("Missing mandatory contract section: ## " + sec.label);
        continue;
      }
      if (body.length < 10) {
        errors.push("Mandatory contract section is empty/unanswered: ## " + sec.label);
        continue;
      }
      for (const pat of FORBIDDEN_PLACEHOLDERS) {
        if (pat.test(body)) {
          errors.push(
            "Mandatory contract section ## " + sec.label + " contains forbidden assumption/placeholder (" + pat.source + "); agent must ask explicitly and record an answer"
          );
          break;
        }
      }
    }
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
