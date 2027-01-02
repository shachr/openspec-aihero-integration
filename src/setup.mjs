import { toPosixPath } from "./platform.mjs";
import { parseDocument, stringify } from "yaml";
import { isDeepStrictEqual } from "node:util";
import { enableMissingWorkflows } from "./workflows.mjs";
import fs from "node:fs";
import path from "node:path";
import { PACKAGE_ROOT } from "./paths.mjs";
import { runDoctor } from "./doctor.mjs";
import { prepareAgentPointers, writeAgentPointers } from "./agent-pointers.mjs";

export const DEFAULT_PRESET_REPO = "https://github.com/shachr/openspec-aihero-integration";
export const DEFAULT_PRESETS = ["aihero", "bugfix", "docs-only"];

// Replace only the refreshed action, preserving surrounding spacing and comments.
function refreshActionText(source, id, value, expected) {
  const doc = parseDocument(source);
  if (doc.errors.length) return null;
  const actions = doc.getIn(["lifecycle", "actions"], true);
  if (!actions || !Array.isArray(actions.items) || actions.flow) return null;
  const pair = actions.items.find((p) => p.key && p.key.value === id);
  if (!pair || !pair.key.range || !pair.value || !pair.value.range) return null;
  const start = pair.key.range[0];
  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const indent = source.slice(lineStart, start);
  if (!/^ *$/.test(indent)) return null;

  // End at the last non-whitespace character of the old action. Following
  // blank lines belong to the separation before the next YAML entry.
  let last = pair.value.range[2];
  while (last > start && /\s/.test(source[last - 1])) last--;
  const newline = source.indexOf("\n", last);
  let end;
  let suffix;
  if (newline < 0) {
    end = source.length;
    suffix = "";
  } else {
    end = newline + 1;
    suffix = "\n";
  }
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const rendered = stringify({ [id]: value }, { lineWidth: Math.max(20, 80 - indent.length) }).trimEnd().split("\n")
    .map((line) => (line ? indent + line : line)).join(eol);
  if (suffix && eol === "\r\n") suffix = "\r\n";
  const result = source.slice(0, lineStart) + rendered + suffix + source.slice(end);
  const checked = parseDocument(result);
  if (checked.errors.length) return null;

  if (!isDeepStrictEqual(checked.toJSON(), expected)) return null;
  return result;
}

export function runSetup({
  target = process.cwd(),
  repoUrl = DEFAULT_PRESET_REPO,
  sha = "",
  presetPath = "",
  presets,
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
          " does not enforce the local markdown tracker under openspec/changes/<id>/. Edit the file to add the local markdown tracker and rerun setup, or back it up before rerunning with --force."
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
          ". Review and edit the schema in that file to keep your settings, or back it up before rerunning with --force."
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
  if (fs.existsSync(trackerPath) && !force) {
    actions.push("Kept existing docs/agents/issue-tracker.md");
  } else {
    fs.writeFileSync(trackerPath, trackerTpl, "utf8");
    actions.push("Wrote docs/agents/issue-tracker.md (local markdown under openspec/changes/<id>/)");
  }

  const domainPath = path.join(root, "docs", "agents", "domain.md");
  if (fs.existsSync(domainPath) && !force) {
    actions.push("Kept existing docs/agents/domain.md");
  } else {
    const domainTpl = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "domain.md"), "utf8");
    fs.writeFileSync(domainPath, domainTpl, "utf8");
    actions.push("Wrote docs/agents/domain.md");
  }

  writeAgentPointers(agentPointers.writes, actions);

  // 4. Write/pin preset link in openspec/config.yaml (no files copied into target repo!)
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  let selectedPresets = presets || DEFAULT_PRESETS;
  if (presets === undefined && fs.existsSync(configPath)) {
    const existingDoc = parseDocument(fs.readFileSync(configPath, "utf8"));
    const existingLinks = existingDoc.get("presets");
    if (existingLinks && Array.isArray(existingLinks.items)) {
      for (const item of existingLinks.items) {
        const link = item && typeof item.toJSON === "function" ? item.toJSON() : item;
        const matches = link && (presetPath ? link.path === toPosixPath(path.resolve(presetPath)) : link.repo === repoUrl);
        if (matches && Array.isArray(link.use)) {
          selectedPresets = link.use.includes("aihero") ? [...link.use] : [...link.use, "aihero"];
          break;
        }
      }
    }
  }
  const useList = "[" + selectedPresets.join(", ") + "]";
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
    entry.use = [...selectedPresets];
    const existing = doc.get("presets");
    const items = existing && Array.isArray(existing.items) ? existing.items : null;
    const same = (item) => {
      const v = item && typeof item.toJSON === "function" ? item.toJSON() : item;
      return v && ((presetPath && v.path === entry.path) || (!presetPath && v.repo === entry.repo));
    };
    let preserved = false;
    if (!items && existing !== undefined && existing !== null && !(existing && typeof existing.toJSON === "function" && existing.toJSON() === null)) {
      return { ok: false, errors: ["Cannot merge presets in " + configPath + ": presets is not a list. Edit the file to make presets a list and rerun openspec-aihero setup."], actions };
    }
    if (!items) doc.set("presets", [entry]);
    else {
      const index = items.findIndex(same);
      if (index >= 0) {
        const previous = items[index] && typeof items[index].toJSON === "function" ? items[index].toJSON() : items[index];
        if (isDeepStrictEqual(previous, entry)) {
          preserved = true;
        } else {
          items[index] = doc.createNode(entry);
          // Preserve the style of the existing preset list when its pin changes.
          const oldUse = parseDocument(fs.readFileSync(configPath, "utf8")).getIn(["presets", index, "use"], true);
          if (oldUse && oldUse.flow) items[index].get("use", true).flow = true;
          if (!presetPath && previous && isDeepStrictEqual({ ...previous, sha }, entry)) {
            const original = fs.readFileSync(configPath, "utf8");
            const oldSha = parseDocument(original).getIn(["presets", index, "sha"], true);
            if (oldSha && oldSha.range && typeof oldSha.value === "string") {
              const quoted = original[oldSha.range[0]];
              const replacement = quoted === '"' || quoted === "'" ? quoted + sha + quoted : sha;
              // An all-digit commit could parse as a number; quote it to keep it a string.
              const safe = /^[0-9]+$/.test(sha) && quoted !== '"' && quoted !== "'" ? '"' + sha + '"' : replacement;
              const updated = original.slice(0, oldSha.range[0]) + safe + original.slice(oldSha.range[1]);
              const check = parseDocument(updated);
              if (!check.errors.length && isDeepStrictEqual(check.toJSON(), doc.toJSON())) {
                fs.writeFileSync(configPath, updated, "utf8");
                preserved = true;
              }
            }
          }
        }
      }
      else items.push(doc.createNode(entry));
    }
    if (!preserved) fs.writeFileSync(configPath, String(doc), "utf8");
  } else {
    fs.writeFileSync(configPath, presetBlock, "utf8");
  }
  actions.push("Linked preset(s) " + useList + " in openspec/config.yaml");

  // Project-level change-set lifecycle, combined by OpenSpec with every preset.
  {
    const lifecycleSource = fs.readFileSync(configPath, "utf8");
    const doc = parseDocument(lifecycleSource);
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
    let onlyRefresh = true;
    const refreshed = [];
    for (const [id, value] of Object.entries(wanted)) {
      if (!actionsNode.has(id)) {
        actionsNode.set(id, doc.createNode(value));
        added = true;
        onlyRefresh = false;
      } else if (id === "changeset-check-archive" || id === "changeset-check-archive-order") {
        const current = actionsNode.get(id);
        const text = current && typeof current.toJSON === "function" ? current.toJSON() : null;
        if (!text || text.instructions !== value.instructions) {
          actionsNode.set(id, doc.createNode(value));
          added = true;
          refreshed.push(id);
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
        onlyRefresh = false;
      }
    }
    if (added) {
      let result = onlyRefresh && refreshed.length ? lifecycleSource : null;
      if (result !== null) {
        try {
          for (const id of refreshed) {
            const partial = parseDocument(result);
            partial.setIn(["lifecycle", "actions", id], wanted[id]);
            result = refreshActionText(result, id, wanted[id], partial.toJSON());
            if (result === null) break;
          }
          if (result !== null && !isDeepStrictEqual(parseDocument(result).toJSON(), doc.toJSON())) result = null;
        } catch {
          result = null;
        }
      }
      fs.writeFileSync(configPath, result !== null ? result : String(doc), "utf8");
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
