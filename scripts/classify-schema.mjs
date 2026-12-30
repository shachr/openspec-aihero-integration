#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function loadProjectSchemas(repoDir) {
  const schemasDir = path.join(path.resolve(repoDir), "openspec", "schemas");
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

export function switchChangeSchema(repoDir, changeId, targetSchema, { skipSpecs = false } = {}) {
  const metaPath = path.join(path.resolve(repoDir), "openspec", "changes", changeId, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) {
    throw new Error("Missing .openspec.yaml at " + metaPath);
  }
  let raw = fs.readFileSync(metaPath, "utf8");
  if (/^schema:/m.test(raw)) {
    raw = raw.replace(/^schema:\s*.*$/m, "schema: " + targetSchema);
  } else {
    raw = "schema: " + targetSchema + "\n" + raw;
  }
  if (skipSpecs && !/^skip_specs:/m.test(raw)) {
    raw = raw.trimEnd() + "\nskip_specs: true\n";
  }
  fs.writeFileSync(metaPath, raw, "utf8");
  return metaPath;
}

export function classifyAndSwitch(repoDir, changeId, { forceSchema = "" } = {}) {
  const schemas = loadProjectSchemas(repoDir);
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const proposalPath = path.join(changeDir, "proposal.md");
  if (!fs.existsSync(proposalPath)) {
    return { ok: false, switched: false, error: "Missing proposal.md at " + proposalPath };
  }

  if (forceSchema) {
    const found = schemas.find((s) => s.name === forceSchema);
    if (!found) return { ok: false, switched: false, error: "Unknown schema: " + forceSchema };
    switchChangeSchema(repoDir, changeId, found.name, { skipSpecs: found.name === "docs-only" });
    return {
      ok: true,
      switched: true,
      targetSchema: found.name,
      matched: [found.name],
      message: "Switched change '" + changeId + "' to golden-path schema '" + found.name + "' (explicit selection).",
    };
  }

  const proposalText = fs.readFileSync(proposalPath, "utf8");
  const matched = classifyProposalText(proposalText, schemas);

  if (matched.length === 1) {
    const target = matched[0];
    switchChangeSchema(repoDir, changeId, target.name, { skipSpecs: target.name === "docs-only" });
    return {
      ok: true,
      switched: true,
      targetSchema: target.name,
      matched: [target.name],
      message:
        "Golden-path classification matched exactly one schema ('" +
        target.name +
        "'). Switched .openspec.yaml to schema: " +
        target.name +
        ".",
    };
  }

  return {
    ok: true,
    switched: false,
    targetSchema: "aihero",
    matched: matched.map((m) => m.name),
    message:
      matched.length === 0
        ? "No golden-path schema matched; keeping default 'aihero' schema."
        : "Multiple golden-path schemas matched (" +
          matched.map((m) => m.name).join(", ") +
          "); keeping default 'aihero' schema because classification requires exactly one match.",
  };
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", switchTo: "", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--switch" && argv[i + 1]) opts.switchTo = argv[++i];
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.change) {
    console.error("Usage: classify-schema.mjs --repo <dir> --change <id> [--switch <schema>] [--json]");
    process.exit(2);
  }
  const res = classifyAndSwitch(opts.repo, opts.change, { forceSchema: opts.switchTo });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log(res.message);
  else console.error("CLASSIFY ERROR: " + res.error);
  process.exit(res.ok ? 0 : 1);
}
