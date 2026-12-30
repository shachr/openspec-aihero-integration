import { toPosixPath } from "./platform.mjs";
import { parseDocument } from "yaml";
import { enableMissingWorkflows } from "./workflows.mjs";
import fs from "node:fs";
import path from "node:path";
import { PACKAGE_ROOT } from "./paths.mjs";
import { runDoctor } from "./doctor.mjs";
import { prepareAgentPointers, writeAgentPointers } from "./agent-pointers.mjs";

export const DEFAULT_PRESET_REPO = "https://github.com/shachr/openspec-aihero-integration";
export const DEFAULT_PRESETS = ["aihero", "bugfix", "docs-only"];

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
    if (!pointsToChanges) {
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

  // Project-level change-set lifecycle, combined by OpenSpec with every preset.
  {
    const doc = parseDocument(fs.readFileSync(configPath, "utf8"));
    if (doc.errors.length) return { ok: false, errors: ["Cannot parse " + configPath + ": " + doc.errors[0].message], actions };
    let lifecycle = doc.get("lifecycle");
    if (!lifecycle) {
      doc.set("lifecycle", doc.createNode({}));
      lifecycle = doc.get("lifecycle");
    }
    if (!lifecycle.get("actions")) lifecycle.set("actions", doc.createNode({}));
    if (!lifecycle.get("triggers")) lifecycle.set("triggers", doc.createNode([]));
    const actionsNode = lifecycle.get("actions");
    const triggersNode = lifecycle.get("triggers");
    const wanted = {
      "changeset-check-archive": {
        title: "Archive completed change sets",
        description: "Moves a change set to openspec/changesets/archive/<slug> when all of its member changes are archived, regardless of schema.",
        instructions: "Requires openspec-aihero CLI >= 0.1.0 (if missing, run openspec-aihero doctor).\nAfter archiving a change, run:\nopenspec-aihero changeset check-archive --repo .\nRelay the printed line to the user. The line is informational: no action is needed beyond continuing with next if you are continuing.",
      },
      "changeset-check-archive-order": {
        title: "Confirm change-set archive order",
        description: "Reports when an earlier member of the change set is still unarchived, so the agent can confirm with the user before archive continues.",
        instructions: "Requires openspec-aihero CLI >= 0.1.0 (if missing, run openspec-aihero doctor).\nBefore archiving, run:\nopenspec-aihero changeset check-archive-order --repo . --change <change-id>\nIf it reports that an earlier member is still unarchived, confirm with the user before continuing. This is a confirmation, not a block.\nIf this command fails, stop and fix the reported error before archiving.",
      },
      "changeset-apply-order": {
        title: "Block apply until earlier change-set members are done",
        description: "Blocks apply when the change belongs to a change set and an earlier member in the set order is not done.",
        instructions: "Requires openspec-aihero CLI >= 0.1.0 (if missing, run openspec-aihero doctor).\nBefore implementing a change that has x-change-set, run:\nopenspec-aihero changeset check-order --repo . --change <change-id>\nIf it fails, stop. Do not start implementation until the earlier member it names is done (all tracked tickets or tasks ticked, or the member archived).",
      },
    };
    let added = false;
    for (const [id, value] of Object.entries(wanted)) {
      if (!actionsNode.has(id)) {
        actionsNode.set(id, doc.createNode(value));
        added = true;
      } else if (id === "changeset-check-archive" || id === "changeset-check-archive-order") {
        const current = actionsNode.get(id);
        const text = current && typeof current.toJSON === "function" ? current.toJSON() : null;
        if (!text || text.instructions !== value.instructions) {
          actionsNode.set(id, doc.createNode(value));
          added = true;
        }
      }
    }
    const triggers = [
      { on: "change.archive.before", action: "changeset-check-archive-order", mode: "auto" },
      { on: "change.archive.completed", action: "changeset-check-archive", mode: "auto" },
      { on: "change.apply.before", action: "changeset-apply-order", mode: "auto" },
    ];
    for (const trigger of triggers) {
      const exists = triggersNode.items.some((item) => {
        const v = item && typeof item.toJSON === "function" ? item.toJSON() : item;
        return v && v.on === trigger.on && v.action === trigger.action;
      });
      if (!exists) {
        triggersNode.add(doc.createNode(trigger));
        added = true;
      }
    }
    if (added) {
      fs.writeFileSync(configPath, String(doc), "utf8");
      actions.push("Wrote project lifecycle for schema-independent change sets in openspec/config.yaml");
    } else {
      actions.push("Project lifecycle for change sets already present in openspec/config.yaml");
    }
  }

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
