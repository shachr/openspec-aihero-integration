import fs from "node:fs";
import path from "node:path";
import { PACKAGE_ROOT } from "./paths.mjs";

function readSchemasFromDir(schemasDir) {
  if (!fs.existsSync(schemasDir)) return [];
  const schemas = [];
  for (const entry of fs.readdirSync(schemasDir, { withFileTypes: true })) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const yamlPath = path.join(schemasDir, entry.name, "schema.yaml");
    if (!fs.existsSync(yamlPath)) continue;
    const raw = fs.readFileSync(yamlPath, "utf8");
    const nameMatch = raw.match(/^name:\s*["']?([^"'\n]+)["']?/m);
    const descMatch = raw.match(/^description:\s*["']?([^\n]+?)["']?\s*$/m);
    schemas.push({
      name: nameMatch ? nameMatch[1].trim() : entry.name,
      description: descMatch ? descMatch[1].trim() : "",
      isGoldenPath: (descMatch ? descMatch[1] : "").toLowerCase().includes("golden-path"),
    });
  }
  return schemas;
}

export function loadAvailableSchemas(repoDir) {
  const byName = new Map();
  // Bundled preset collection schemas first, then any project-local overrides
  for (const s of readSchemasFromDir(path.join(PACKAGE_ROOT, "schemas"))) byName.set(s.name, s);
  for (const s of readSchemasFromDir(path.join(path.resolve(repoDir), "openspec", "schemas"))) byName.set(s.name, s);
  return [...byName.values()];
}

export function classifyProposalText(proposalText, schemas) {
  const text = proposalText.toLowerCase();
  const goldenPaths = schemas.filter((s) => s.isGoldenPath && s.name !== "aihero");
  const matches = [];
  for (const s of goldenPaths) {
    if (s.name === "docs-only") {
      const mentionsDocs = /\b(readme|documentation|docs-only|doc-only|runbook|guide|typo|markdown docs?)\b/.test(text);
      const mentionsCode = /\b(endpoint|api|database|migration|schema change|event|bugfix|regression|fix bug|runtime code)\b/.test(text);
      if (mentionsDocs && !mentionsCode) matches.push(s);
    } else if (s.name === "bugfix") {
      const mentionsBug = /\b(bug|bugfix|defect|regression|repro|reproduce|crash|broken|incorrectly returns)\b/.test(text);
      const mentionsNewCap = /\b(new capability|new api|new endpoint|new event|db migration|architecture|multi-service)\b/.test(text);
      if (mentionsBug && !mentionsNewCap) matches.push(s);
    }
  }
  return matches;
}

export function switchChangeSchema(repoDir, changeId, targetName, { skipSpecs = false } = {}) {
  const metaPath = path.join(path.resolve(repoDir), "openspec", "changes", changeId, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) throw new Error("Missing .openspec.yaml at " + metaPath);
  let raw = fs.readFileSync(metaPath, "utf8");
  if (/^preset:/m.test(raw)) {
    raw = raw.replace(/^preset:\s*.*$/m, "preset: " + targetName);
  } else if (/^schema:/m.test(raw)) {
    raw = raw.replace(/^schema:\s*.*$/m, "schema: " + targetName);
  } else {
    raw = "preset: " + targetName + "\n" + raw;
  }
  if (skipSpecs && !/^skip_specs:/m.test(raw)) {
    raw = raw.trimEnd() + "\nskip_specs: true\n";
  }
  fs.writeFileSync(metaPath, raw, "utf8");
  return metaPath;
}

export function classifyAndSwitch(repoDir, changeId, { forceSchema = "" } = {}) {
  const schemas = loadAvailableSchemas(repoDir);
  const proposalPath = path.join(path.resolve(repoDir), "openspec", "changes", changeId, "proposal.md");
  if (!fs.existsSync(proposalPath)) {
    return { ok: false, switched: false, error: "Missing proposal.md at " + proposalPath };
  }
  if (forceSchema) {
    const found = schemas.find((s) => s.name === forceSchema);
    if (!found) return { ok: false, switched: false, error: "Unknown schema: " + forceSchema };
    switchChangeSchema(repoDir, changeId, found.name, { skipSpecs: found.name === "docs-only" });
    return { ok: true, switched: true, targetSchema: found.name, matched: [found.name], message: "Switched to '" + found.name + "'." };
  }
  const matched = classifyProposalText(fs.readFileSync(proposalPath, "utf8"), schemas);
  if (matched.length === 1) {
    const target = matched[0];
    switchChangeSchema(repoDir, changeId, target.name, { skipSpecs: target.name === "docs-only" });
    return {
      ok: true,
      switched: true,
      targetSchema: target.name,
      matched: [target.name],
      message: "Golden-path classification matched '" + target.name + "'. Switched .openspec.yaml to '" + target.name + "'.",
    };
  }
  return {
    ok: true,
    switched: false,
    targetSchema: "aihero",
    matched: matched.map((m) => m.name),
    message: matched.length === 0 ? "No golden-path schema matched; keeping 'aihero'." : "Multiple golden-path schemas matched; keeping 'aihero'.",
  };
}
