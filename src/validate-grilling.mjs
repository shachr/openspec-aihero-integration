import fs from "node:fs";
import path from "node:path";
import { checkProposalIntent } from "./check-proposal-intent.mjs";

// Changes already in flight may still use the legacy "## API Shape & SLA" heading.
export const MANDATORY_CONTRACT_SECTIONS = [
  { id: "api-shape-sla", label: "API / Interface Shape & SLA", headingRegex: /^##\s+.*api\s+(?:\/\s*interface\s+)?shape.*(?:sla)?/im },
  { id: "event-shape", label: "Event Shape", headingRegex: /^##\s+.*event\s+shape/im },
  { id: "db-schema-rollout", label: "DB Schema & Rollout/Migration", headingRegex: /^##\s+.*db\s+schema.*(?:rollout|migration)/im },
  { id: "behavior-contract", label: "Behavior Contract", headingRegex: /^##[ \t]+Behavior Contract[ \t]*\r?$/im },
  { id: "observability-contract", label: "Observability Contract", headingRegex: /^##[ \t]+Observability Contract[ \t]*\r?$/im },
];

const FORBIDDEN_PLACEHOLDERS = [
  /\bTBD\b/,
  /\bTODO\b/,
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
        const legacy = sec.id === "api-shape-sla" ? " (legacy heading ## API Shape & SLA is also accepted)" : "";
        errors.push("Missing mandatory contract section: ## " + sec.label + legacy);
        continue;
      }
      if (body.length === 0) {
        errors.push("Mandatory contract section is empty: ## " + sec.label);
        continue;
      }
      for (const pat of FORBIDDEN_PLACEHOLDERS) {
        if (pat.test(body)) {
          errors.push(
            "Mandatory contract section ## " + sec.label + " contains literal template placeholder (" + pat.source + "); agent must record an answer or a looked-up fact"
          );
          break;
        }
      }
    }
  }

  if (requireContracts) {
    errors.push(...checkProposalIntent(repoDir, changeId, { grillingContent: content }));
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
