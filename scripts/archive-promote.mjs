#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function getNextAdrNumber(adrRootDir) {
  if (!fs.existsSync(adrRootDir)) return 1;
  let max = 0;
  for (const entry of fs.readdirSync(adrRootDir)) {
    const m = entry.match(/^(\d{4})-/);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return max + 1;
}

function isRejectedOrDeferred(markdown) {
  return /^\s*(?:[-*]\s*)?(?:\*\*)?status(?:\*\*)?\s*:\s*(rejected|deferred|superseded|abandoned)\b/im.test(markdown);
}

export function parseGlossaryTerms(markdown) {
  const terms = new Map();
  // Format 1: ### Term\nBody...
  const headingMatches = [...markdown.matchAll(/^###\s+(.+?)\s*$/gm)];
  for (let i = 0; i < headingMatches.length; i++) {
    const term = headingMatches[i][1].trim();
    const start = headingMatches[i].index + headingMatches[i][0].length;
    const end = i + 1 < headingMatches.length ? headingMatches[i + 1].index : markdown.length;
    const def = markdown.slice(start, end).replace(/<!--[\s\S]*?-->/g, "").trim();
    if (term && def) terms.set(term, def);
  }
  // Format 2: - **Term**: Definition
  const bulletMatches = [...markdown.matchAll(/^[-*]\s+\*\*(.+?)\*\*\s*:\s*(.+)$/gm)];
  for (const m of bulletMatches) {
    const term = m[1].trim();
    const def = m[2].trim();
    if (term && def && !terms.has(term)) terms.set(term, def);
  }
  return terms;
}

function renderGlossary(termsMap) {
  const sorted = [...termsMap.entries()].sort(([a], [b]) => a.localeCompare(b, "en", { sensitivity: "base" }));
  const lines = ["# Glossary", ""];
  for (const [term, def] of sorted) {
    lines.push("### " + term, "", def, "");
  }
  return lines.join("\n");
}

export function promoteOnArchive(repoDir, changeId) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(changeDir)) {
    return { ok: false, error: "Change directory not found: " + changeDir, promotedAdrs: [], skippedAdrs: [], mergedTerms: [] };
  }

  const promotedAdrs = [];
  const skippedAdrs = [];
  const mergedTerms = [];

  // 1. Promote accepted unnumbered ADRs from openspec/changes/<id>/adrs/*.md -> docs/adr/NNNN-<slug>.md
  const changeAdrsDir = path.join(changeDir, "adrs");
  const rootAdrsDir = path.join(root, "docs", "adr");
  if (fs.existsSync(changeAdrsDir)) {
    const files = fs.readdirSync(changeAdrsDir).filter((f) => f.endsWith(".md")).sort();
    let nextNum = getNextAdrNumber(rootAdrsDir);
    for (const file of files) {
      const srcPath = path.join(changeAdrsDir, file);
      const raw = fs.readFileSync(srcPath, "utf8");
      if (isRejectedOrDeferred(raw)) {
        skippedAdrs.push(file);
        continue;
      }
      fs.mkdirSync(rootAdrsDir, { recursive: true });
      const slug = file.replace(/^\d{3,4}-/, "");
      const padded = String(nextNum).padStart(4, "0");
      const dstName = padded + "-" + slug;
      const dstPath = path.join(rootAdrsDir, dstName);
      nextNum++;

      let promotedContent = raw;
      if (!/^\s*(?:[-*]\s*)?(?:\*\*)?status(?:\*\*)?\s*:/im.test(promotedContent)) {
        promotedContent = promotedContent.trimEnd() + "\n\nStatus: Accepted\n";
      }
      fs.writeFileSync(dstPath, promotedContent, "utf8");
      fs.unlinkSync(srcPath);
      promotedAdrs.push({ from: "adrs/" + file, to: "docs/adr/" + dstName });
    }
  }

  // 2. Merge openspec/changes/<id>/glossary-delta.md into root GLOSSARY.md
  const deltaPath = path.join(changeDir, "glossary-delta.md");
  if (fs.existsSync(deltaPath)) {
    const deltaRaw = fs.readFileSync(deltaPath, "utf8");
    const deltaTerms = parseGlossaryTerms(deltaRaw);
    if (deltaTerms.size > 0) {
      const rootGlossaryPath = path.join(root, "GLOSSARY.md");
      const existingTerms = fs.existsSync(rootGlossaryPath)
        ? parseGlossaryTerms(fs.readFileSync(rootGlossaryPath, "utf8"))
        : new Map();
      for (const [term, def] of deltaTerms.entries()) {
        existingTerms.set(term, def);
        mergedTerms.push(term);
      }
      fs.writeFileSync(rootGlossaryPath, renderGlossary(existingTerms), "utf8");
    }
  }

  return { ok: true, promotedAdrs, skippedAdrs, mergedTerms };
}

function parseArgs(argv) {
  const opts = { repo: process.cwd(), change: "", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.change) {
    console.error("Usage: archive-promote.mjs --repo <dir> --change <id> [--json]");
    process.exit(2);
  }
  const res = promoteOnArchive(opts.repo, opts.change);
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) {
    console.log(
      "Archive promotion complete: " +
        res.promotedAdrs.length +
        " ADR(s) promoted, " +
        res.skippedAdrs.length +
        " skipped, " +
        res.mergedTerms.length +
        " glossary term(s) merged."
    );
  } else {
    console.error("ARCHIVE PROMOTE ERROR: " + res.error);
  }
  process.exit(res.ok ? 0 : 1);
}
