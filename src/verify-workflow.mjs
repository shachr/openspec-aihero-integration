import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PACKAGE_ROOT } from "./paths.mjs";
import { resolveCommand, spawnOptions } from "./platform.mjs";
import { getHomeDir, getSkillTargets } from "./paths.mjs";
import { workflowsFixCommand } from "./platform.mjs";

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

const CORE_WORKFLOWS = ["propose", "explore", "apply", "update", "sync", "archive"];
const UNREADABLE_FIX = "Could not read the currently enabled OpenSpec workflows. Run 'openspec-aihero setup' to add missing workflows while keeping existing ones: openspec-aihero setup --target . --sha <40-char-commit-sha> (or --path <dir>).";

// OpenSpec 2.5.0 keeps workflow settings in global config for both repository
// and machine-global installations. Read them in the scope being checked.
function readCurrentWorkflows(root, global, explicitBin) {
  try {
    let bin = explicitBin;
    if (!bin) {
      const dirs = global ? [PACKAGE_ROOT] : [root, PACKAGE_ROOT];
      bin = dirs.map((dir) => path.join(dir, "node_modules", ".bin", "openspec")).find((candidate) => fs.existsSync(candidate)) || "openspec";
    }
    const resolved = resolveCommand(bin);
    const run = (args) => {
      const r = spawnSync(resolved.command, [...resolved.prefixArgs, ...args], spawnOptions({ cwd: global ? os.tmpdir() : root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env }));
      if (r.error || r.status !== 0) throw new Error("Cannot read OpenSpec configuration");
      return r.stdout || "";
    };
    const configPath = run(["config", "path"]).trim();
    if (!configPath) throw new Error("Cannot locate OpenSpec configuration");
    // OpenSpec returns defaults for an invalid file; do not build a fix from those defaults.
    let exists = true;
    try { fs.lstatSync(configPath); }
    catch (error) {
      if (error.code === "ENOENT") exists = false;
      else throw error;
    }
    if (exists) {
      const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid OpenSpec configuration");
    }
    const config = JSON.parse(run(["config", "list", "--json"]));
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("Invalid OpenSpec configuration");
    const profile = config.profile === undefined ? "core" : config.profile;
    if (profile !== "core" && profile !== "custom") throw new Error("Unknown OpenSpec profile");
    const stored = config.workflows === undefined ? [] : config.workflows;
    if (!Array.isArray(stored) || !stored.every((w) => typeof w === "string" && /^[A-Za-z0-9_-]+$/.test(w))) {
      throw new Error("Invalid OpenSpec workflow list");
    }
    if (profile === "core") return [...CORE_WORKFLOWS, ...stored.filter((w) => !CORE_WORKFLOWS.includes(w))];
    return [...stored];
  } catch {
    return null;
  }
}

export function checkOpenSpecWorkflows(repoDir, { global = false, openspecBin = "" } = {}) {
  const root = path.resolve(repoDir);
  let loaded = false;
  let current = null;
  const currentWorkflows = () => {
    if (!loaded) {
      current = readCurrentWorkflows(root, global, openspecBin);
      loaded = true;
    }
    return current;
  };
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
      fix: currentWorkflows() === null
        ? UNREADABLE_FIX
        : workflowsFixCommand(process.platform, [...current, ...REQUIRED_WORKFLOWS.filter((w) => !current.includes(w))]),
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
      fix: currentWorkflows() === null
        ? UNREADABLE_FIX
        : "Run 'openspec-aihero setup' to add the missing optional workflows while keeping existing ones: openspec-aihero setup --target . --sha <40-char-commit-sha> (or --path <dir>).",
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
