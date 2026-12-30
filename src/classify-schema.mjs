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

export function promoteToAihero(repoDir, changeId) {
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return { ok: false, error: "Missing .openspec.yaml at " + metaPath };
  const raw = fs.readFileSync(metaPath, "utf8");
  const current = changeSchemaName(raw);
  if (!GOLDEN_PATHS.has(current)) {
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
  const tasksPath = path.join(changeDir, "tasks.md");
  const droppedTasks = fs.existsSync(tasksPath);
  if (droppedTasks) fs.rmSync(tasksPath);
  return {
    ok: true,
    change: changeId,
    previousSchema: current,
    targetSchema: "aihero",
    droppedTasks,
    message: "Promoted '" + changeId + "' from '" + current + "' to 'aihero'" + (droppedTasks ? " and removed the golden-path tasks.md" : "") + ". proposal.md is kept; resume at grilling. Existing delta specs came from the golden path and must be revisited after grilling.",
  };
}

function addedCapabilities(proposal) {
  const lines = proposal.split("\n");
  const start = lines.findIndex((l) => /^###\s+New Capabilities/i.test(l) || /^###\s+Added Capabilities/i.test(l));
  if (start === -1) return [];
  const found = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{2,3}\s/.test(line)) break;
    const m = line.match(/^\s*[-*]\s+(.+)$/);
    if (!m) continue;
    const name = m[1].split(String.fromCharCode(96)).join("").replace(/\*/g, "").trim();
    if (!name || /^<.*>$/.test(name) || /^(none|n\/a)\b/i.test(name)) continue;
    found.push(name);
  }
  return found;
}

export function checkGoldenPathFit(repoDir, changeId) {
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return { ok: false, skipped: false, signals: [], error: "Missing .openspec.yaml at " + metaPath };
  const schema = changeSchemaName(fs.readFileSync(metaPath, "utf8"));
  if (!GOLDEN_PATHS.has(schema)) {
    return { ok: true, skipped: true, schema, signals: [], message: "Change '" + changeId + "' uses schema '" + schema + "'; golden-path fit check skipped." };
  }
  const signals = [];
  const proposalPath = path.join(changeDir, "proposal.md");
  if (fs.existsSync(proposalPath)) {
    for (const cap of addedCapabilities(fs.readFileSync(proposalPath, "utf8"))) {
      signals.push("proposal.md lists a new capability under New Capabilities: " + cap);
    }
  }
  for (const f of walkFiles(path.join(changeDir, "specs"))) {
    if (!f.endsWith(".md")) continue;
    const text = fs.readFileSync(f, "utf8");
    const rel = path.relative(changeDir, f);
    if (/\bmigrations?\b/i.test(text)) signals.push(rel + " mentions a migration");
    if (/\bnew\s+(api|endpoints?)\b/i.test(text)) signals.push(rel + " mentions a new API or endpoint");
  }
  if (signals.length) {
    return {
      ok: false,
      skipped: false,
      schema,
      signals,
      message: "Change '" + changeId + "' is on golden-path schema '" + schema + "' but shows signals that it does not fit. Run " + String.fromCharCode(96) + "openspec-aihero classify-schema --promote " + changeId + String.fromCharCode(96) + " and resume at grilling.",
    };
  }
  return { ok: true, skipped: false, schema, signals, message: "Change '" + changeId + "' fits golden-path schema '" + schema + "'." };
}
