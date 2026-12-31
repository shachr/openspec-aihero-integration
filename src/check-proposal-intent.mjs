import fs from "node:fs";
import path from "node:path";

// Changes already in flight may retain the legacy interface heading in grilling-context.md.
const LEGACY_API = /^##\s+.*api\s+shape.*(?:sla)?/im;

function workflow(changeDir) {
  const meta = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(meta)) return "aihero";
  const raw = fs.readFileSync(meta, "utf8");
  const m = raw.match(/^preset:\s*["']?([^"'\s]+)/m) || raw.match(/^schema:\s*["']?([^"'\s]+)/m);
  return m ? m[1] : "aihero";
}

function intentLines(markdown) {
  let found = false;
  let fence = null;
  const body = [];
  for (const line of markdown.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/)) {
    const f = line.match(/^\s*(`{3,}|~{3,})[ \t]*/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (fence === f[1][0]) fence = null;
      if (found) body.push(line);
      continue;
    }
    if (!fence) {
      if (!found) {
        if (/^##[ \t]+Confirmed Intent[ \t]*$/.test(line)) found = true;
        continue;
      }
      if (/^#{1,2}[ \t]+/.test(line)) break;
    }
    if (found) body.push(line);
  }
  return found ? body : null;
}

function hasOutOfScope(body) {
  for (let i = 0; i < body.length; i++) {
    const line = body[i];
    const heading = /^#{3,6}[ \t]+Out[ -]of[ -]scope[ \t]*:?[ \t]*$/i.test(line);
    const item = line.match(/^\s*(?:[-*+]\s+)?(?:\*\*|__)?Out[ -]of[ -]scope(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/i);
    if (!heading && !item) continue;
    if (item && item[1].trim()) return true;
    for (let j = i + 1; j < body.length; j++) {
      const next = body[j];
      if (!next.trim()) continue;
      if (/^#{3,6}[ \t]+/.test(next)) break;
      if (/^\s*(?:[-*+]\s+)?(?:\*\*|__)?(?:Outcome|User|Why now|Success|Constraint|User confirmation)(?:\*\*|__)?\s*:/i.test(next)) break;
      if (heading || /^\s+/.test(next) || /^\s*[-*+]\s+/.test(next)) return true;
      break;
    }
  }
  return false;
}

export function checkProposalIntent(repoDir, changeId, { grillingContent = "" } = {}) {
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  if (workflow(changeDir) !== "aihero") return [];
  const proposalPath = path.join(changeDir, "proposal.md");
  const exists = fs.existsSync(proposalPath);
  const body = exists ? intentLines(fs.readFileSync(proposalPath, "utf8")) : null;
  if (body === null) {
    const grilling = grillingContent.replace(/<!--[\s\S]*?-->/g, "");
    if (LEGACY_API.test(grilling)) return [];
    const missing = exists
      ? "proposal.md is missing required section: ## Confirmed Intent"
      : "Missing required artifact: " + proposalPath;
    return [missing + ". Record the confirmed intent with an Out of scope line in proposal.md (changes in flight that retain ## API Shape & SLA in grilling-context.md are exempt)."];
  }
  const text = body.join("\n").trim();
  if (!text) return ["proposal.md ## Confirmed Intent is empty"];
  const errors = [];
  if (!hasOutOfScope(body)) errors.push("proposal.md ## Confirmed Intent must contain a non-empty Out of scope line");
  for (const pat of [/\bTBD\b/, /\bTODO\b/, /<explicit answer/i]) {
    if (pat.test(text)) {
      errors.push("proposal.md ## Confirmed Intent contains literal template placeholder (" + pat.source + ")");
      break;
    }
  }
  return errors;
}
