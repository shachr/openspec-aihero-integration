import fs from "node:fs";
import path from "node:path";
import { mergeGlossaryDelta, checkGlossaryDelta } from "./glossary-delta.mjs";
import { checkPurposeLength } from "./check-purpose.mjs";
import { duplicateMetadataError } from "./metadata-error.mjs";
import { retroReminder } from "./retro-reminder.mjs";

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

export function promoteOnArchive(repoDir, changeId) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(changeDir)) {
    return { ok: false, error: "Change directory not found: " + changeDir, promotedAdrs: [], skippedAdrs: [], mergedTerms: [] };
  }

  const duplicate = duplicateMetadataError(changeDir);
  if (duplicate) {
    return { ok: false, error: duplicate, promotedAdrs: [], skippedAdrs: [], mergedTerms: [] };
  }

  const purpose = checkPurposeLength({ repoDir: root, changeId });
  if (!purpose.ok) {
    return { ok: false, error: "Purpose length check failed: " + purpose.errors.join("; "), promotedAdrs: [], skippedAdrs: [], mergedTerms: [] };
  }

  const glossaryCheck = checkGlossaryDelta({ repoDir: root, changeId });
  if (!glossaryCheck.ok) {
    return { ok: false, error: "Glossary delta check failed: " + glossaryCheck.errors.join("; "), promotedAdrs: [], skippedAdrs: [], mergedTerms: [] };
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

  const merged = mergeGlossaryDelta({ repoDir: root, changeId });
  if (!merged.ok) {
    return { ok: false, error: "Glossary delta merge failed: " + merged.errors.join("; "), promotedAdrs, skippedAdrs, mergedTerms: [] };
  }
  mergedTerms.push(...merged.mergedTerms);

  const reminder = retroReminder({ repoDir: root, changeId });
  return { ok: true, promotedAdrs, skippedAdrs, mergedTerms, ...(reminder ? { reminder } : {}) };
}
