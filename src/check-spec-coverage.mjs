import fs from "node:fs";
import path from "node:path";

function workflowOf(changeDir) {
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return "aihero";
  const raw = fs.readFileSync(metaPath, "utf8");
  const m = raw.match(/^preset:\s*["']?([^"'\s]+)/m) || raw.match(/^schema:\s*["']?([^"'\s]+)/m);
  return m ? m[1] : "aihero";
}

export const DESIGN_SECTIONS = [
  "Problem Statement",
  "Solution",
  "User Stories",
  "Implementation Decisions",
  "Testing Decisions",
  "Out of Scope",
];

function sectionBody(markdown, heading) {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp("^##[ \\t]+" + escaped + "[ \\t]*\\r?$", "m");
  const match = markdown.match(re);
  if (!match || match.index === undefined) return null;
  const rest = markdown.slice(match.index + match[0].length);
  const next = rest.search(/^##\s+/m);
  return (next === -1 ? rest : rest.slice(0, next)).replace(/<!--[\s\S]*?-->/g, "").trim();
}

export function designStructureErrors(design) {
  const errors = [];
  for (const heading of DESIGN_SECTIONS) {
    const body = sectionBody(design, heading);
    if (body === null) {
      errors.push("design.md is missing required section: ## " + heading);
      continue;
    }
    if (heading === "User Stories") {
      const story = body.split(/\r?\n/).some((line) => /^\s*(?:\d+[.)]|[-*+])\s+\S/.test(line));
      if (!story) errors.push("design.md ## User Stories must contain at least one story");
    }
  }
  return errors;
}

export function checkSpecCoverage({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(changeDir)) {
    return { ok: false, skipped: false, errors: ["Change directory does not exist: " + changeDir] };
  }
  const workflow = workflowOf(changeDir);
  if (workflow !== "aihero") {
    return { ok: true, skipped: true, workflow, errors: [], detail: "Design structure check applies only to aihero changes; skipped " + workflow };
  }

  const designPath = path.join(changeDir, "design.md");
  if (!fs.existsSync(designPath)) {
    return { ok: false, skipped: false, workflow, errors: ["Missing design.md at " + designPath] };
  }
  const design = fs.readFileSync(designPath, "utf8");
  const errors = [...designStructureErrors(design)];

  return {
    ok: errors.length === 0,
    skipped: false,
    workflow,
    errors,
    detail: errors.length ? errors.join(" ") : "design.md structure is valid",
  };
}
