import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { PACKAGE_ROOT } from "./paths.mjs";

import os from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolveCommand, spawnOptions } from "./platform.mjs";

function failure(message, fix) {
  return new Error(message + "\nFix: " + fix);
}

function findOpenspec(root) {
  for (const dir of [root, PACKAGE_ROOT]) {
    const candidate = path.join(dir, "node_modules", ".bin", "openspec");
    if (fs.existsSync(candidate)) return candidate;
  }
  return "openspec";
}

function openspecDataDir() {
  if (process.env.XDG_DATA_HOME) return path.join(process.env.XDG_DATA_HOME, "openspec");
  if (process.platform === "win32") {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "openspec");
  }
  return path.join(os.homedir(), ".local", "share", "openspec");
}

function builtinSchema(bin, name) {
  let executable = bin;
  if (!path.isAbsolute(bin)) {
    executable = (process.env.PATH || "").split(path.delimiter)
      .flatMap((dir) => [path.join(dir, bin), ...(process.platform === "win32" ? [path.join(dir, bin + ".cmd")] : [])])
      .find((candidate) => fs.existsSync(candidate)) || bin;
  }
  const candidates = [];
  try {
    let dir = path.dirname(fs.realpathSync(executable));
    while (true) {
      candidates.push(path.join(dir, "schemas", name, "schema.yaml"));
      candidates.push(path.join(dir, "node_modules", "@fission-ai", "openspec", "schemas", name, "schema.yaml"));
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  } catch {
    return null;
  }
  // Only accept schemas belonging to the OpenSpec package itself.
  return candidates.find((candidate) => {
    if (!fs.existsSync(candidate)) return false;
    const packageRoot = path.resolve(path.dirname(candidate), "../..");
    try {
      return JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8")).name === "@fission-ai/openspec";
    } catch {
      return false;
    }
  }) || null;
}

export function loadAvailableSchemas(repoDir) {
  const root = path.resolve(repoDir);
  const setupFix = "Link presets with openspec-aihero setup --target . --sha <40-char-commit-sha> (or --path <dir>).";
  const configPath = ["config.yaml", "config.yml"]
    .map((name) => path.join(root, "openspec", name))
    .find((file) => fs.existsSync(file));
  const resolveFix = "Correct the presets links in openspec/config.yaml, then run openspec list in the repository to download them, or run openspec preset update. To relink, run openspec-aihero setup.";
  let config = {};
  if (configPath) {
    try {
      config = parse(fs.readFileSync(configPath, "utf8")) || {};
    } catch (error) {
      throw failure("Cannot read " + configPath + ": " + error.message, "Fix the YAML in " + configPath + ".");
    }
  }
  const links = config.presets;
  if (links === undefined || links === null || (Array.isArray(links) && links.length === 0)) {
    throw failure("No presets are linked in " + (configPath || path.join(root, "openspec", "config.yaml")) + ".", setupFix);
  }

  // OpenSpec validates the links and downloads any pinned collection not yet cached.
  try {
    const bin = findOpenspec(root);
    const resolved = resolveCommand(bin);
    const run = spawnSync(resolved.command, [...resolved.prefixArgs, "lifecycle", "actions", "--json"],
      spawnOptions({ cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env }));
    let lifecycle = null;
    try { lifecycle = JSON.parse(run.stdout || ""); } catch {}
    const errors = Array.isArray(lifecycle?.status) ? lifecycle.status.filter((s) => s.severity === "error") : [];
    if (run.error || run.status !== 0 || !lifecycle || errors.length) {
      const detail = errors.map((e) => e.message + (e.fix ? " (" + e.fix + ")" : "")).join("; ")
        || run.error?.message || String((run.stderr || "") + (lifecycle ? "" : (run.stdout || ""))).trim()
        || "OpenSpec could not resolve the linked presets.";
      throw new Error(detail);
    }
    if (!Array.isArray(links)) throw new Error("presets must be a list.");

    const schemas = new Map();
    for (const link of links) {
      let dir;
      if (link.repo) {
        const repo = String(link.repo).trim();
        const sha = String(link.sha).toLowerCase();
        const hash = createHash("sha256").update(repo).digest("hex").slice(0, 12);
        const cache = path.join(openspecDataDir(), "presets");
        const matches = fs.existsSync(cache)
          ? fs.readdirSync(cache).filter((name) => name.endsWith("-" + hash)).map((name) => path.join(cache, name, sha))
          : [];
        dir = matches.find((candidate) => fs.existsSync(candidate));
        if (!dir) throw new Error("The preset collection " + repo + " at " + sha + " is not in OpenSpec's download cache.");
      } else {
        dir = path.resolve(path.dirname(configPath), String(link.path).replace(/\\/g, "/"));
      }
      for (const name of link.use) {
        const preset = parse(fs.readFileSync(path.join(dir, "presets", name + ".yaml"), "utf8"));
        let schemaFile = path.join(dir, "schemas", preset.schema, "schema.yaml");
        if (!fs.existsSync(schemaFile)) {
          schemaFile = builtinSchema(bin, preset.schema);
          if (!schemaFile) throw new Error("Cannot read schema '" + preset.schema + "' for linked preset '" + name + "'.");
        }
        const doc = parse(fs.readFileSync(schemaFile, "utf8")) || {};
        const description = typeof doc.description === "string" ? doc.description.trim() : "";
        schemas.set(name, {
          name,
          description,
          isGoldenPath: description.toLowerCase().includes("golden-path"),
        });
      }
    }
    return [...schemas.values()];
  } catch (error) {
    throw failure("Cannot resolve linked presets: " + error.message, resolveFix);
  }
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
  let available;
  try { available = loadAvailableSchemas(repoDir); }
  catch (error) { return { ok: false, switched: false, error: error.message }; }
  const schemas = available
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
  let available;
  try { available = loadAvailableSchemas(repoDir); }
  catch (error) { return { ok: false, switched: false, error: error.message }; }
  const found = available.find((s) => s.name === schema);
  if (!found) return { ok: false, switched: false, error: "Unknown schema: " + schema + ". Not listed in the linked presets' use lists. Available schemas: " + available.map((s) => s.name).join(", ") + "." };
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
  let available;
  try { available = loadAvailableSchemas(repoDir); }
  catch (error) { return { ok: false, error: error.message }; }
  const golden = available.some((s) => s.isGoldenPath && s.name !== "aihero" && s.name === current);
  if (!golden) {
    return { ok: false, error: "Change '" + changeId + "' uses schema '" + current + "', not a linked golden-path schema; nothing to promote." };
  }
  if (!available.some((s) => s.name === "aihero")) {
    return { ok: false, error: "Cannot promote '" + changeId + "': aihero is not a linked preset. Available schemas: " + available.map((s) => s.name).join(", ") + ".\nFix: Add aihero to the presets links in openspec/config.yaml." };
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
