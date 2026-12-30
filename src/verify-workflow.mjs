import fs from "node:fs";
import path from "node:path";
import { getHomeDir, getSkillTargets } from "./paths.mjs";

export const ENABLE_WORKFLOWS_COMMANDS =
  'openspec config set workflows \'["propose","explore","apply","update","sync","archive","verify"]\'' +
  " && openspec config set profile custom && openspec update";

export const REQUIRED_WORKFLOWS = ["propose", "apply", "update", "archive", "verify"];
const SKILL_DIRS = {
  propose: "openspec-propose",
  explore: "openspec-explore",
  apply: "openspec-apply-change",
  update: "openspec-update-change",
  sync: "openspec-sync-specs",
  archive: "openspec-archive-change",
  verify: "openspec-verify-change",
};

export const OPTIONAL_WORKFLOWS = ["explore", "sync"];

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}

// Same candidate locations as the previous verify-workflow check, per workflow name,
// including the legacy command forms. globalOnly keeps machine-global locations.
function candidatesFor(root, workflow, globalOnly) {
  const home = getHomeDir();
  const targets = Object.fromEntries(getSkillTargets().map((t) => [t.tool, t.dir]));
  const skill = path.join(SKILL_DIRS[workflow], "SKILL.md");
  const list = {
    claude: [
      [path.join(targets.claude, skill), true],
      [path.join(home, ".claude", "skills", skill), true],
      [path.join(root, ".claude", "skills", skill), false],
      [path.join(home, ".claude", "commands", "opsx", workflow + ".md"), true],
      [path.join(root, ".claude", "commands", "opsx", workflow + ".md"), false],
    ],
    cursor: [
      [path.join(home, ".agents", "skills", skill), true],
      [path.join(root, ".agents", "skills", skill), false],
      [path.join(targets.cursor, skill), true],
      [path.join(home, ".cursor", "skills", skill), true],
      [path.join(root, ".cursor", "skills", skill), false],
      [path.join(home, ".cursor", "commands", "opsx-" + workflow + ".md"), true],
      [path.join(root, ".cursor", "commands", "opsx-" + workflow + ".md"), false],
    ],
  };
  const out = {};
  for (const [tool, files] of Object.entries(list)) {
    out[tool] = files.filter(([, g]) => g || !globalOnly).map(([f]) => f);
  }
  return out;
}

function missingTools(root, workflow, globalOnly) {
  return Object.entries(candidatesFor(root, workflow, globalOnly))
    .filter(([, files]) => !files.some(isFile))
    .map(([tool]) => tool);
}

export function checkOpenSpecWorkflows(repoDir, { global = false } = {}) {
  const root = path.resolve(repoDir);
  const scope = global ? "machine-global " : "";
  const checks = [];
  const reqMissing = [];
  for (const w of REQUIRED_WORKFLOWS) {
    const tools = missingTools(root, w, global);
    if (tools.length) reqMissing.push(w + " (" + tools.join(", ") + ")");
  }
  if (reqMissing.length) {
    checks.push({
      name: "openspec-workflows",
      passed: false,
      detail: "Required OpenSpec " + scope + "skills or commands are missing: " + reqMissing.join("; "),
      fix: ENABLE_WORKFLOWS_COMMANDS,
    });
  } else {
    checks.push({
      name: "openspec-workflows",
      passed: true,
      detail: "Required OpenSpec " + scope + "workflows (" + REQUIRED_WORKFLOWS.join(", ") + ") are available to Claude Code and Cursor",
    });
  }
  const optMissing = [];
  for (const w of OPTIONAL_WORKFLOWS) {
    const tools = missingTools(root, w, global);
    if (tools.length) optMissing.push(w + " (" + tools.join(", ") + ")");
  }
  if (optMissing.length) {
    checks.push({
      name: "openspec-optional-workflows",
      passed: true,
      warning: true,
      detail: "OpenSpec " + scope + "skills or commands are missing: " + optMissing.join("; "),
      fix: ENABLE_WORKFLOWS_COMMANDS,
    });
  } else {
    checks.push({
      name: "openspec-optional-workflows",
      passed: true,
      detail: "OpenSpec " + scope + "workflows (" + OPTIONAL_WORKFLOWS.join(", ") + ") are available to Claude Code and Cursor",
    });
  }
  return checks;
}
