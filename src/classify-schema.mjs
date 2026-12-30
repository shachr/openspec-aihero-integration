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

function proposalChangeText(proposal) {
  const lines = proposal.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  let start = -1;
  let level = 0;
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (h && /^what changes:?$/i.test(h[2].replace(/[*_]/g, "").trim())) {
      start = i;
      level = h[1].length;
      break;
    }
  }
  if (start === -1) {
    // Template headings describe sections, not proposed changes.
    return { scope: "proposal.md", text: lines.filter((l) => !/^\s{0,3}#{1,6}\s+/.test(l)).join("\n") };
  }
  const body = [];
  for (const line of lines.slice(start + 1)) {
    const h = line.match(/^\s{0,3}(#{1,6})\s+/);
    if (h && h[1].length <= level) break;
    body.push(line);
  }
  return { scope: "proposal.md What Changes", text: body.join("\n") };
}

const PROPOSAL_RULES = [
  ["a new capability", [
    /\b(?:new|additional)\s+(?:capabilit(?:y|ies)|features?)\b/i,
    /\b(?:add|adds|create|creates|introduce|introduces|implement|implements)\s+(?:an?\s+)?capabilit(?:y|ies)\b/i,
  ]],
  ["a new API or endpoint", [
    /\b(?:new|additional)\s+(?:[\w-]+\s+){0,2}?(?:apis?|endpoints?)\b/i,
    /\b(?:add|adds|adding|create|creates|creating|introduce|introduces|introducing|implement|implements|expose|exposes)\b(?:\s+[\w-]+){0,3}?\s+(?:apis?|endpoints?)\b/i,
  ]],
  ["an event", [
    /\b(?:new|additional)\s+(?:[\w-]+\s+){0,2}?events?\b/i,
    /\b(?:add|adds|adding|create|creates|creating|introduce|introduces|introducing|publish|publishes|publishing|emit|emits|emitting|remove|removes)\b(?:\s+[\w-]+){0,3}?\s+events?\b/i,
    /\b(?:change|changes|changing|modify|modifies|alter|alters)\b(?:\s+[\w-]+){0,2}?\s+event\s+(?:contracts?|schemas?|types?|payloads?)\b/i,
  ]],
  ["a DB migration or schema change", [
    /\bmigrations?\b/i,
    /\bmigrate\s+(?:(?:the|existing|stored)\s+)?(?:db|database|data|storage|schema|tables?)\b/i,
    /\b(?:new|additional)\s+(?:db|database)\s+(?:tables?|columns?|schemas?|fields?)\b/i,
    /\b(?:db|database)\s+(?:schema\s+)?(?:changes?|alterations?|updates?)\b/i,
    /\bschema\s+(?:changes?|alterations?)\b/i,
    /\b(?:change|changes|changing|modify|modifies|alter|alters|update|updates|extend|extends|drop|drops)\s+(?:(?:the|existing|current)\s+)*(?:db|database|schema)(?:\s+(?:schema|tables?|columns?))?\b(?!\s+(?:docs?|documentation|guide|readme|section|description|diagram)\b)/i,
    /\b(?:add|adds|adding|remove|removes|drop|drops|rename|renames)\s+(?:an?\s+)?(?:db|database)\s+(?:tables?|columns?)\b/i,
    /\b(?:add|adds|adding|drop|drops)\s+(?:an?\s+)?(?:tables?|columns?)\s+(?:to|from|in)\s+(?:the\s+)?(?:db|database)\b/i,
  ]],
  ["non-trivial design decisions", [
    /\bnon(?:-| |\u2010)?trivial\s+design(?:\s+decisions?)?\b/i,
    /\bdesign\s+(?:alternatives|decisions|trade(?:-| |\u2010)?offs)\b/i,
    /\b(?:compare|compares|comparing|evaluate|evaluates|evaluating|consider|considers|weigh|weighs|choose|chooses|decide)\b(?:\s+[\w-]+){0,3}?\s+(?:alternatives|trade(?:-| |\u2010)?offs)\b/i,
    /\b(?:alternative|new)\s+architectures?\b/i,
    /\barchitectur(?:e|al)\s+(?:changes?|decisions?|redesign)\b/i,
    /\b(?:change|changes|changing|redesign|redesigns|rework|reworks|replace|replaces)\b(?:\s+[\w-]+){0,2}?\s+architecture\b/i,
    /\bredesign(?:s|ing)?\b/i,
  ]],
];

const CODE_EDIT = "(?:add|adds|adding|change|changes|changing|modify|modifies|modifying|update|updates|updating|edit|edits|editing|fix|fixes|fixing|remove|removes|delete|deletes|refactor|refactors|touch|touches|patch|patches)";
const DOCS_ONLY_RULES = [
  ["a runtime code change", [
    /\b(?:runtime|run-time|source|application|production|implementation)\s+code\s+(?:changes?|edits?|updates?|fixes?|modifications?)\b/i,
    /\b(?:runtime|code)\s+changes?\b/i,
    new RegExp("\\b" + CODE_EDIT + "\\s+(?:(?:the|a|an|some|existing|actual)\\s+)*(?:runtime|run-time|source|application|production)(?:\\s+code)?\\b(?!\\s+(?:docs?|documentation|readme|guide|section|description)\\b)", "i"),
    new RegExp("\\b" + CODE_EDIT + "\\s+(?:(?:the|a|an|some|existing|actual)\\s+)*(?:code|implementation)\\b(?!\\s+(?:examples?|snippets?|samples?|blocks?|comments?|documentation|docs?)\\b)", "i"),
    new RegExp("\\b" + CODE_EDIT + "\\s+(?:(?:the|files?|modules?|in|under)\\s+)*\\.?\\/?src\\/", "i"),
    /\bchanges?\s+to\s+(?:the\s+)?(?:runtime(?:\s+code)?|source\s+code|application\s+code|code|src\/[\w./-]*|implementation)\b/i,
  ]],
];

function isNegated(clause, index, length) {
  const before = clause.slice(0, index);
  const after = clause.slice(index + length);
  const neg = before.match(/\b(?:no|not|without|never|zero|nor|neither|don't|doesn't|won't|isn't|aren't|excluding)\b((?:\s+[\w'-]+){0,3}\s*)$/i);
  if (neg && !/\bonly\b/i.test(neg[1])) return true;
  return /^\s*(?:(?:are|is|will be|remain|remains)\s+)?(?:unchanged|not\s+(?:needed|required|included))\b/i.test(after);
}

function proposalDisqualifiers(proposal, schema) {
  const { scope, text } = proposalChangeText(proposal);
  const normalized = text.replace(/[\u2018\u2019]/g, "'").split(String.fromCharCode(96)).join("").replace(/[*_]/g, "");
  const clauses = normalized.split(/[\n!?;,]+|\.(?=\s|$)|\b(?:but|however|and then|while)\b|\s+and\s+(?=(?:add|create|introduce|change|modify|update|emit|publish|implement|migrate|refactor)\b)/i);
  const rules = schema === "docs-only" ? [...PROPOSAL_RULES, ...DOCS_ONLY_RULES] : PROPOSAL_RULES;
  const found = [];
  for (const [label, patterns] of rules) {
    let hit = false;
    for (const clause of clauses) {
      for (const pattern of patterns) {
        const re = new RegExp(pattern.source, pattern.flags.replace("g", "") + "g");
        for (const m of clause.matchAll(re)) {
          if (!isNegated(clause, m.index, m[0].length)) hit = true;
        }
      }
    }
    if (hit) found.push(scope + " mentions " + label);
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
    const proposal = fs.readFileSync(proposalPath, "utf8");
    for (const cap of addedCapabilities(proposal)) {
      signals.push("proposal.md lists a new capability under New Capabilities: " + cap);
    }
    signals.push(...proposalDisqualifiers(proposal, schema));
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
