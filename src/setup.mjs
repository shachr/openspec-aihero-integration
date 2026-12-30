import { toPosixPath } from "./platform.mjs";
import { parseDocument } from "yaml";
import { enableMissingWorkflows } from "./workflows.mjs";
import fs from "node:fs";
import path from "node:path";
import { PACKAGE_ROOT } from "./paths.mjs";
import { runDoctor } from "./doctor.mjs";
import { prepareAgentPointers, writeAgentPointers } from "./agent-pointers.mjs";

export const DEFAULT_PRESET_REPO = "https://github.com/shachr/openspec-aihero-integration";
export const DEFAULT_PRESETS = ["aihero"];

export function runSetup({
  target = process.cwd(),
  repoUrl = DEFAULT_PRESET_REPO,
  sha = "",
  presetPath = "",
  presets = DEFAULT_PRESETS,
  force = false,
  skipDoctor = false,
  openspecBin = "",
} = {}) {
  const errors = [];
  const actions = [];
  const root = path.resolve(target);

  if (!fs.existsSync(root)) {
    return { ok: false, errors: ["Target directory does not exist: " + root], actions };
  }

  if (!presetPath && (!sha || !/^[0-9a-f]{40}$/i.test(sha))) {
    return {
      ok: false,
      errors: [
        "A pinned 40-character --sha <commit-sha> (or local --path <dir>) is required to link the preset in openspec/config.yaml.",
      ],
      actions,
    };
  }

  // 1. Check existing docs/agents/issue-tracker.md for incompatible override
  const trackerPath = path.join(root, "docs", "agents", "issue-tracker.md");
  if (fs.existsSync(trackerPath) && !force) {
    const existing = fs.readFileSync(trackerPath, "utf8");
    const pointsToChanges = existing.includes("openspec/changes/");
    const usesGh = /\bgh issue create\b/i.test(existing) && !/do not run\b.*\bgh issue create/i.test(existing);
    const usesScratch = /\.scratch\//.test(existing) && !/never write to.*\.scratch\//i.test(existing);
    if (!pointsToChanges || usesGh || usesScratch) {
      errors.push(
        "Required setting overridden: " +
          trackerPath +
          " does not enforce the local markdown tracker under openspec/changes/<id>/. Re-run with --force to overwrite."
      );
    }
  }

  // 2. Check existing openspec/config.yaml for incompatible custom schema override
  const configPath = path.join(root, "openspec", "config.yaml");
  if (fs.existsSync(configPath) && !force) {
    const existingCfg = fs.readFileSync(configPath, "utf8");
    const schemaMatch = existingCfg.match(/^schema:\s*([^\s#]+)/m);
    if (schemaMatch && schemaMatch[1] !== "spec-driven" && schemaMatch[1] !== "aihero") {
      errors.push(
        "Required setting overridden: " +
          configPath +
          " pins schema: " +
          schemaMatch[1] +
          ". Re-run with --force to link the aihero preset."
      );
    }
  }

  const agentPointers = prepareAgentPointers(root);
  errors.push(...agentPointers.errors);

  if (errors.length > 0) {
    return { ok: false, errors, actions };
  }

  // 3. Write docs/agents/issue-tracker.md and docs/agents/domain.md
  const trackerTpl = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "issue-tracker.md"), "utf8");
  fs.mkdirSync(path.dirname(trackerPath), { recursive: true });
  fs.writeFileSync(trackerPath, trackerTpl, "utf8");
  actions.push("Wrote docs/agents/issue-tracker.md (local markdown under openspec/changes/<id>/)");

  const domainPath = path.join(root, "docs", "agents", "domain.md");
  const domainTpl = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "domain.md"), "utf8");
  fs.writeFileSync(domainPath, domainTpl, "utf8");
  actions.push("Wrote docs/agents/domain.md");

  writeAgentPointers(agentPointers.writes, actions);

  // 4. Write/pin preset link in openspec/config.yaml (no files copied into target repo!)
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  const useList = "[" + presets.join(", ") + "]";
  let presetBlock;
  if (presetPath) {
    const resolvedPreset = path.resolve(presetPath);
    presetBlock =
      "# min-cli-version: 0.1.0\n" +
      "presets:\n" +
      "  - path: " + toPosixPath(resolvedPreset) + "\n" +
      "    use: " + useList + "\n";
  } else {
    presetBlock =
      "# min-cli-version: 0.1.0\n" +
      "presets:\n" +
      "  - repo: " + repoUrl + "\n" +
      "    sha: " + sha + "\n" +
      "    use: " + useList + "\n";
  }
  if (fs.existsSync(configPath)) {
    const doc = parseDocument(fs.readFileSync(configPath, "utf8"));
    if (doc.errors.length) {
      return { ok: false, errors: ["Cannot parse " + configPath + ": " + doc.errors[0].message], actions };
    }
    const entry = presetPath ? { path: toPosixPath(path.resolve(presetPath)) } : { repo: repoUrl, sha };
    entry.use = [...presets];
    const existing = doc.get("presets");
    const items = existing && Array.isArray(existing.items) ? existing.items : null;
    const same = (item) => {
      const v = item && typeof item.toJSON === "function" ? item.toJSON() : item;
      return v && ((presetPath && v.path === entry.path) || (!presetPath && v.repo === entry.repo));
    };
    if (!items) doc.set("presets", [entry]);
    else {
      const index = items.findIndex(same);
      if (index >= 0) items[index] = doc.createNode(entry);
      else items.push(doc.createNode(entry));
    }
    fs.writeFileSync(configPath, String(doc), "utf8");
  } else {
    fs.writeFileSync(configPath, presetBlock, "utf8");
  }
  actions.push("Linked preset(s) " + useList + " in openspec/config.yaml");

  // 5. Enable missing OpenSpec workflows before doctor checks them
  const workflows = enableMissingWorkflows({ repoDir: root, openspecBin });
  for (const m of workflows.messages) actions.push(m);
  if (!workflows.ok) {
    return { ok: false, errors: [workflows.error], actions };
  }

  // 6. Run doctor unless skipped
  let doctor = null;
  if (!skipDoctor) {
    doctor = runDoctor({ repoDir: root, openspecBin });
    for (const c of doctor.checks) {
      if (c.passed && !c.warning) continue;
      actions.push("[" + (c.warning ? "WARN" : "FAIL") + "] " + c.name + ": " + c.detail);
      if (c.fix) actions.push("       Fix: " + c.fix);
    }
    if (!doctor.ok) {
      return { ok: false, errors: ["Doctor checks failed after setup; see the failures above."], actions, doctor };
    }
    if (!doctor.checks.some((c) => c.warning)) actions.push("openspec-aihero doctor passed");
  }

  return { ok: true, errors: [], actions, doctor };
}
