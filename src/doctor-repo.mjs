import fs from "node:fs";
import path from "node:path";
import { hasAgentPointer, importsAgents } from "./agent-pointers.mjs";

const SETUP_FIX = "Run 'openspec-aihero setup' first: openspec-aihero setup --target . --sha <40-char-commit-sha> (or --path <dir>)";

function read(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return null; }
}

export function checkTrackerConfig(root) {
  const file = path.join(root, "docs", "agents", "issue-tracker.md");
  const text = read(file);
  const problems = [];
  if (text === null) {
    problems.push(file + " is missing");
  } else {
    if (!/openspec\/changes\/<[^>]+>\//.test(text)) problems.push("does not point to local markdown under openspec/changes/<id>/");
    if (!/openspec\/changes\/<[^>]+>\/design\.md/.test(text)) problems.push("does not name openspec/changes/<id>/design.md");
    if (!/openspec\/changes\/<[^>]+>\/tickets\//.test(text)) problems.push("does not name openspec/changes/<id>/tickets/");
    if (!/\.scratch/.test(text) || !/(never|do not|don't|must not|forbid)[^\n]*\.scratch/i.test(text)) problems.push("does not forbid .scratch/");
    if (!/\bgh\b/.test(text) || !/\bglab\b/.test(text) || !/(do not|don't|never|must not|forbid)[^\n]*\b(gh|glab)\b/i.test(text)) problems.push("does not forbid gh/glab issues");
  }
  if (problems.length) {
    return { name: "repo-issue-tracker", passed: false, detail: file + ": " + problems.join("; "), fix: "Run 'openspec-aihero setup --force' to rewrite " + file + ", or fix the file by hand. Setup: openspec-aihero setup --target . --force --sha <40-char-commit-sha> (or --path <dir>)" };
  }
  return { name: "repo-issue-tracker", passed: true, detail: "docs/agents/issue-tracker.md configures the local markdown tracker under openspec/changes/<id>/" };
}

export function checkAgentPointers(root) {
  const agents = read(path.join(root, "AGENTS.md"));
  const claude = read(path.join(root, "CLAUDE.md"));
  const missing = [];
  const agentsOk = agents !== null && hasAgentPointer(agents);
  if (!agentsOk) missing.push(agents === null ? "AGENTS.md is missing" : "AGENTS.md has no openspec-aihero pointer");
  const claudeOk = claude !== null && (hasAgentPointer(claude) || (importsAgents(claude) && agentsOk));
  if (!claudeOk) missing.push(claude === null ? "CLAUDE.md is missing" : "CLAUDE.md has no openspec-aihero pointer and does not import AGENTS.md");
  if (missing.length) {
    return { name: "repo-agent-pointers", passed: false, detail: missing.join("; "), fix: SETUP_FIX };
  }
  return { name: "repo-agent-pointers", passed: true, detail: "AGENTS.md and CLAUDE.md point agents to docs/agents/issue-tracker.md" };
}
