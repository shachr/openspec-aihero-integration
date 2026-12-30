#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function auditChangeLayout(repoDir, changeId) {
  const errors = [];
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);

  if (!fs.existsSync(changeDir)) {
    return { ok: false, errors: ["Change directory does not exist: " + changeDir] };
  }

  // 1. No .scratch/ leak
  if (fs.existsSync(path.join(root, ".scratch"))) {
    errors.push("Forbidden .scratch/ directory exists at repo root; all AI Hero outputs must live under openspec/changes/" + changeId + "/");
  }

  // 2. No root grilling-context.md or glossary-delta.md leaks
  for (const leaked of ["grilling-context.md", "glossary-delta.md"]) {
    if (fs.existsSync(path.join(root, leaked))) {
      errors.push("Forbidden root artifact " + leaked + "; must live under openspec/changes/" + changeId + "/" + leaked);
    }
  }

  // 3. No specs/spec.md clash (AI Hero spec must be at change root spec.md, not specs/spec.md)
  const clashedSpec = path.join(changeDir, "specs", "spec.md");
  if (fs.existsSync(clashedSpec)) {
    errors.push("Path clash: openspec/changes/" + changeId + "/specs/spec.md exists; AI Hero spec must be at openspec/changes/" + changeId + "/spec.md");
  }

  // 4. ADRs inside change folder must be unnumbered (no NNNN- prefix)
  const adrsDir = path.join(changeDir, "adrs");
  if (fs.existsSync(adrsDir)) {
    for (const entry of fs.readdirSync(adrsDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      if (/^\d{3,4}-/.test(entry.name)) {
        errors.push("ADR inside change folder must be unnumbered, found: adrs/" + entry.name);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export function rewritePathForChange(filePath, changeId) {
  const norm = filePath.replace(/\\/g, "/");
  // .scratch/<slug>/spec.md -> openspec/changes/<id>/spec.md
  const scratchSpec = norm.match(/(?:^|\/)\.scratch\/[^/]+\/spec\.md$/);
  if (scratchSpec) return "openspec/changes/" + changeId + "/spec.md";

  // .scratch/<slug>/issues/<file> -> openspec/changes/<id>/tickets/<file>
  const scratchIssue = norm.match(/(?:^|\/)\.scratch\/[^/]+\/issues\/(.+)$/);
  if (scratchIssue) return "openspec/changes/" + changeId + "/tickets/" + scratchIssue[1];

  // openspec/changes/<id>/specs/spec.md -> openspec/changes/<id>/spec.md
  const clash = norm.match(/openspec\/changes\/([^/]+)\/specs\/spec\.md$/);
  if (clash) return "openspec/changes/" + clash[1] + "/spec.md";

  return null;
}

export function evaluateHookInput(payload, { changeId, format = "claude", blockRootDocs = false } = {}) {
  const toolInput = payload?.tool_input || payload?.input || {};
  const command = toolInput.command || "";
  const filePath = toolInput.file_path || toolInput.path || "";

  const deny = (reason) =>
    format === "cursor"
      ? { permission: "deny", user_message: reason, agent_message: reason }
      : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } };

  const rewrite = (newPath) => {
    const updated = { ...toolInput, ...(toolInput.file_path ? { file_path: newPath } : { path: newPath }) };
    return format === "cursor"
      ? { permission: "allow", updated_input: updated }
      : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", updatedInput: updated } };
  };

  if (command && /\b(gh|glab)\s+issue\s+create\b/.test(command)) {
    return deny("External issue tracker commands (gh/glab issue create) are blocked; use openspec/changes/<id>/ local markdown tracker.");
  }

  if (filePath) {
    const norm = filePath.replace(/\\/g, "/");
    if (blockRootDocs && (/(?:^|\/)GLOSSARY\.md$/.test(norm) || /(?:^|\/)docs\/adr\//.test(norm))) {
      return deny("Direct writes to root GLOSSARY.md or docs/adr/ are blocked during an active change; write to openspec/changes/<id>/glossary-delta.md or adrs/<slug>.md.");
    }
    if (changeId) {
      const rewritten = rewritePathForChange(norm, changeId);
      if (rewritten) return rewrite(rewritten);
    } else if (/(?:^|\/)\.scratch\//.test(norm)) {
      return deny("Writes to .scratch/ are blocked and no active OpenSpec change id was provided.");
    }
  }

  return format === "cursor" ? { permission: "allow" } : {};
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", hook: "", blockRootDocs: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--hook" && argv[i + 1]) opts.hook = argv[++i];
    else if (a === "--block-root-docs") opts.blockRootDocs = true;
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.hook) {
    const raw = fs.readFileSync(0, "utf8").trim();
    const payload = raw ? JSON.parse(raw) : {};
    const out = evaluateHookInput(payload, {
      changeId: opts.change || process.env.OPENSPEC_CHANGE_ID || "",
      format: opts.hook,
      blockRootDocs: opts.blockRootDocs,
    });
    console.log(JSON.stringify(out));
    process.exit(0);
  }
  if (!opts.change) {
    console.error("Usage: check-layout.mjs --repo <dir> --change <id> [--json] | --hook <claude|cursor>");
    process.exit(2);
  }
  const res = auditChangeLayout(opts.repo, opts.change);
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log("Layout OK for change " + opts.change);
  else for (const e of res.errors) console.error("LAYOUT ERROR: " + e);
  process.exit(res.ok ? 0 : 1);
}
