#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MANDATORY_CONTRACT_SECTIONS = [
  {
    id: "api-shape-sla",
    label: "API Shape & SLA",
    headingRegex: /^##\s+.*api\s+shape.*(?:sla)?/im,
  },
  {
    id: "event-shape",
    label: "Event Shape",
    headingRegex: /^##\s+.*event\s+shape/im,
  },
  {
    id: "db-schema-rollout",
    label: "DB Schema & Rollout/Migration",
    headingRegex: /^##\s+.*db\s+schema.*(?:rollout|migration)/im,
  },
];

const FORBIDDEN_PLACEHOLDERS = [
  /\bTBD\b/i,
  /\bTODO\b/i,
  /\bassumed\b/i,
  /\bassuming\b/i,
  /\bto be decided\b/i,
  /\bunanswered\b/i,
  /\bleft to implementation\b/i,
  /<explicit answer/i,
];

function extractSectionBody(markdown, headingRegex) {
  const match = markdown.match(headingRegex);
  if (!match || match.index === undefined) return null;
  const start = match.index + match[0].length;
  const rest = markdown.slice(start);
  const nextHeading = rest.search(/^##\s+/m);
  const rawBody = nextHeading === -1 ? rest : rest.slice(0, nextHeading);
  // Strip HTML comments
  return rawBody.replace(/<!--[\s\S]*?-->/g, "").trim();
}

export function validateGrillingContext(repoDir, changeId, { checkSpec = false, requireContracts = true } = {}) {
  const errors = [];
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  const grillingPath = path.join(changeDir, "grilling-context.md");

  if (!fs.existsSync(grillingPath)) {
    return { ok: false, errors: ["Missing required artifact: " + grillingPath] };
  }

  const content = fs.readFileSync(grillingPath, "utf8").trim();
  if (content.length < 20) {
    errors.push("grilling-context.md is empty or too short to serve as input to /to-spec");
  }

  if (requireContracts) {
    for (const sec of MANDATORY_CONTRACT_SECTIONS) {
      const body = extractSectionBody(content, sec.headingRegex);
      if (body === null) {
        errors.push("Missing mandatory contract section: ## " + sec.label);
        continue;
      }
      if (body.length < 10) {
        errors.push("Mandatory contract section is empty/unanswered: ## " + sec.label);
        continue;
      }
      for (const pat of FORBIDDEN_PLACEHOLDERS) {
        if (pat.test(body)) {
          errors.push(
            "Mandatory contract section ## " + sec.label + " contains forbidden assumption/placeholder (" + pat.source + "); agent must ask explicitly and record an answer"
          );
          break;
        }
      }
    }
  }

  if (checkSpec) {
    const specPath = path.join(changeDir, "spec.md");
    if (!fs.existsSync(specPath)) {
      errors.push("Missing spec.md at change root: " + specPath);
    } else {
      const specContent = fs.readFileSync(specPath, "utf8");
      if (!/grilling-context\.md/.test(specContent)) {
        errors.push("spec.md must reference grilling-context.md as its sole input");
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", checkSpec: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--check-spec") opts.checkSpec = true;
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.change) {
    console.error("Usage: validate-grilling.mjs --repo <dir> --change <id> [--check-spec] [--json]");
    process.exit(2);
  }
  const res = validateGrillingContext(opts.repo, opts.change, { checkSpec: opts.checkSpec });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log("grilling-context.md valid for " + opts.change);
  else for (const e of res.errors) console.error("GRILLING ERROR: " + e);
  process.exit(res.ok ? 0 : 1);
}
