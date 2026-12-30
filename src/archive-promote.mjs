import fs from "node:fs";
import path from "node:path";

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
  const headingMatches = [...markdown.matchAll(/^###\s+(.+?)\s*$/gm)];
  for (let i = 0; i < headingMatches.length; i++) {
    const term = headingMatches[i][1].trim();
    const start = headingMatches[i].index + headingMatches[i][0].length;
    const end = i + 1 < headingMatches.length ? headingMatches[i + 1].index : markdown.length;
    const def = markdown.slice(start, end).replace(/<!--[\s\S]*?-->/g, "").trim();
    if (term && def) terms.set(term, def);
  }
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
  for (const [term, def] of sorted) lines.push("### " + term, "", def, "");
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
      const dstName = String(nextNum).padStart(4, "0") + "-" + slug;
      nextNum++;
      let promotedContent = raw;
      if (!/^\s*(?:[-*]\s*)?(?:\*\*)?status(?:\*\*)?\s*:/im.test(promotedContent)) {
        promotedContent = promotedContent.trimEnd() + "\n\nStatus: Accepted\n";
      }
      fs.writeFileSync(path.join(rootAdrsDir, dstName), promotedContent, "utf8");
      fs.unlinkSync(srcPath);
      promotedAdrs.push({ from: "adrs/" + file, to: "docs/adr/" + dstName });
    }
  }

  const deltaPath = path.join(changeDir, "glossary-delta.md");
  if (fs.existsSync(deltaPath)) {
    const deltaTerms = parseGlossaryTerms(fs.readFileSync(deltaPath, "utf8"));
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
