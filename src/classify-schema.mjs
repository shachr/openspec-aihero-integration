import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { PACKAGE_ROOT } from "./paths.mjs";

function readSchemasFromDir(schemasDir) {
  if (!fs.existsSync(schemasDir)) return [];
  const schemas = [];
  for (const entry of fs.readdirSync(schemasDir, { withFileTypes: true })) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const yamlPath = path.join(schemasDir, entry.name, "schema.yaml");
    if (!fs.existsSync(yamlPath)) continue;
    const raw = fs.readFileSync(yamlPath, "utf8");
    const doc = parse(raw) || {};
    const description = typeof doc.description === "string" ? doc.description.trim() : "";
    schemas.push({
      name: doc.name || entry.name,
      description,
      isGoldenPath: description.toLowerCase().includes("golden-path"),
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

function descriptionPart(description, label) {
  const lower = description.toLowerCase();
  const start = lower.indexOf(label);
  if (start === -1) return "";
  let rest = description.slice(start + label.length);
  if (label === "match when:") {
    const end = rest.toLowerCase().indexOf("disqualifiers:");
    if (end !== -1) rest = rest.slice(0, end);
  }
  return rest.trim();
}

export function listGoldenPathSchemas(repoDir) {
  const schemas = loadAvailableSchemas(repoDir)
    .filter((s) => s.isGoldenPath && s.name !== "aihero")
    .map((s) => ({
      name: s.name,
      description: s.description,
      matchWhen: descriptionPart(s.description, "match when:"),
      disqualifiers: descriptionPart(s.description, "disqualifiers:"),
    }));
  const lines = schemas.length
    ? schemas.map((s) => "- " + s.name + String.fromCharCode(10) + "  Match when: " + (s.matchWhen || s.description) + String.fromCharCode(10) + "  Disqualifiers: " + (s.disqualifiers || "(none listed)"))
    : ["No golden-path schemas are available."];
  lines.push('Choose a schema and run: openspec-aihero classify-schema --repo . --change <id> --schema <name> --reason "<one-line reason>". When in doubt, stay on aihero.');
  return { ok: true, switched: false, schemas, message: lines.join(String.fromCharCode(10)) };
}

function reasonError(reason) {
  if (reason === undefined) return null;
  if (typeof reason !== "string" || !reason.trim()) return "--reason requires a non-empty text";
  return null;
}

function recordReason(metaPath, reason) {
  const nl = String.fromCharCode(10);
  const lines = fs.readFileSync(metaPath, "utf8").trimEnd().split(nl)
    .filter((line) => !line.startsWith("x-classification-reason:"));
  if (reason !== undefined) lines.push("x-classification-reason: " + JSON.stringify(reason.trim()));
  fs.writeFileSync(metaPath, lines.join(nl) + nl, "utf8");
}

export function classifyAndSwitch(repoDir, changeId, { schema = "", reason = undefined } = {}) {
  if (!schema) {
    if (reason !== undefined) return { ok: false, switched: false, error: "--reason requires --schema <name> or --promote <id>" };
    return listGoldenPathSchemas(repoDir);
  }
  const invalid = reasonError(reason);
  if (invalid) return { ok: false, switched: false, error: invalid };
  if (!changeId) return { ok: false, switched: false, error: "Missing --change <id>" };
  const proposalPath = path.join(path.resolve(repoDir), "openspec", "changes", changeId, "proposal.md");
  if (!fs.existsSync(proposalPath)) {
    return { ok: false, switched: false, error: "Missing proposal.md at " + proposalPath };
  }
  const metaPath = path.join(path.resolve(repoDir), "openspec", "changes", changeId, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return { ok: false, switched: false, error: "Missing .openspec.yaml at " + metaPath };
  const found = loadAvailableSchemas(repoDir).find((s) => s.name === schema);
  if (!found) return { ok: false, switched: false, error: "Unknown schema: " + schema };
  switchChangeSchema(repoDir, changeId, found.name, { skipSpecs: found.name === "docs-only" });
  recordReason(metaPath, reason);
  return {
    ok: true,
    switched: true,
    targetSchema: found.name,
    ...(reason !== undefined ? { reason: reason.trim() } : {}),
    message: "Switched to '" + found.name + "'." + (reason !== undefined ? " Reason: " + reason.trim() : ""),
  };
}

const GOLDEN_PATHS = new Set(["bugfix", "docs-only"]);

function changeSchemaName(metaRaw) {
  const m = metaRaw.match(/^preset:\s*["']?([^"'\n]+)["']?/m) || metaRaw.match(/^schema:\s*["']?([^"'\n]+)["']?/m);
  return m ? m[1].trim() : "aihero";
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, out);
    else if (e.isFile()) out.push(full);
  }
  return out;
}

function applyStarted(changeDir) {
  const files = [path.join(changeDir, "tasks.md"), ...walkFiles(path.join(changeDir, "tickets"))];
  return files.some((f) => fs.existsSync(f) && /^\s*[-*]\s+\[[xX]\]/m.test(fs.readFileSync(f, "utf8")));
}

export function promoteToAihero(repoDir, changeId, { reason = undefined } = {}) {
  const invalid = reasonError(reason);
  if (invalid) return { ok: false, error: invalid };
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return { ok: false, error: "Missing .openspec.yaml at " + metaPath };
  const raw = fs.readFileSync(metaPath, "utf8");
  const current = changeSchemaName(raw);
  const golden = loadAvailableSchemas(repoDir).some((s) => s.isGoldenPath && s.name !== "aihero" && s.name === current);
  if (!golden && !GOLDEN_PATHS.has(current)) {
    return { ok: false, error: "Change '" + changeId + "' uses schema '" + current + "', not a golden-path schema; nothing to promote." };
  }
  if (applyStarted(changeDir)) {
    return { ok: false, error: "Cannot promote '" + changeId + "': apply has started (a task or ticket is ticked). Nothing was changed." };
  }
  let next = raw;
  if (/^preset:/m.test(next)) next = next.replace(/^preset:\s*.*$/m, "preset: aihero");
  else if (/^schema:/m.test(next)) next = next.replace(/^schema:\s*.*$/m, "schema: aihero");
  else next = "preset: aihero\n" + next;
  next = next.replace(/^skip_specs:.*\n?/m, "");
  next = next.replace(/^x-promoted-from:.*\n?/m, "");
  next = next.trimEnd() + "\nx-promoted-from: " + current + "\n";
  fs.writeFileSync(metaPath, next, "utf8");
  recordReason(metaPath, reason);
  const tasksPath = path.join(changeDir, "tasks.md");
  const droppedTasks = fs.existsSync(tasksPath);
  if (droppedTasks) fs.rmSync(tasksPath);
  return {
    ok: true,
    change: changeId,
    previousSchema: current,
    targetSchema: "aihero",
    droppedTasks,
    ...(reason !== undefined ? { reason: reason.trim() } : {}),
    message: "Promoted '" + changeId + "' from '" + current + "' to 'aihero'" + (droppedTasks ? " and removed the golden-path tasks.md" : "") + ". proposal.md is kept; resume at grilling. Existing delta specs came from the golden path and must be revisited after grilling.",
  };
}
