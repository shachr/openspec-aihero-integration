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
  }
  if (problems.length) {
    return { name: "repo-issue-tracker", passed: false, detail: file + ": " + problems.join("; "), fix: text === null
        ? SETUP_FIX
        : "Edit " + file + " to add the missing local markdown paths (openspec/changes/<id>/, openspec/changes/<id>/design.md, openspec/changes/<id>/tickets/), keeping its existing content, then rerun 'openspec-aihero setup' for this repository or run 'openspec-aihero doctor'." };
  }
  return { name: "repo-issue-tracker", passed: true, detail: "docs/agents/issue-tracker.md names the local markdown paths under openspec/changes/<id>/. The agent must read the file to judge whether its instructions direct all work there." };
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
