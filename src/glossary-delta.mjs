import fs from "node:fs";
import path from "node:path";

const SECTIONS = {
  "added terms": "added",
  "modified terms": "modified",
  "removed terms": "removed",
  "renamed terms": "renamed",
};

const TERM_LINE = /^\*\*(.+?)\*\*:[ \t]*$/;
const HEADING = /^(#{1,6})[ \t]+(.*?)[ \t]*$/;
const LEGACY_GROUP = /^Group:/;
const FROM_LINE = /^(?:[-*][ \t]+)?FROM:[ \t]*(.+?)[ \t]*$/;
const TO_LINE = /^(?:[-*][ \t]+)?TO:[ \t]*(.+?)[ \t]*$/;

function splitLines(text) {
  const lines = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\n") {
      lines.push({ start, end: i + 1, text: text.slice(start, i).replace(/\r$/, "") });
      start = i + 1;
    }
  }
  if (start < text.length) lines.push({ start, end: text.length, text: text.slice(start).replace(/\r$/, "") });
  return lines;
}

function eolOf(text) {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

function cleanName(raw) {
  let name = raw.trim();
  const bold = name.match(/^\*\*(.+?)\*\*:?$/);
  if (bold) name = bold[1].trim();
  const quoted = name.match(/^`(.+?)`$/);
  if (quoted) name = quoted[1].trim();
  return name;
}

function commentMask(lines) {
  const mask = [];
  let inComment = false;
  for (const line of lines) {
    const t = line.text;
    const starts = inComment;
    if (!inComment && t.includes("<!--")) inComment = true;
    if (inComment && t.includes("-->")) inComment = false;
    mask.push(starts || t.includes("<!--"));
  }
  return mask;
}

function blockEnd(lines, mask, from) {
  for (let i = from + 1; i < lines.length; i++) {
    if (mask[i]) continue;
    if (TERM_LINE.test(lines[i].text) || HEADING.test(lines[i].text)) return lines[i].start;
  }
  return lines.length ? lines[lines.length - 1].end : 0;
}

function trimBlock(text) {
  return text.replace(/[ \t\r\n]+$/, "");
}

export function parseGlossaryDelta(markdown) {
  const lines = splitLines(markdown);
  const mask = commentMask(lines);
  const ops = [];
  const errors = [];
  let section = null;
  let pendingGroup = null;
  let pendingFrom = null;

  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const text = lines[i].text;
    const heading = text.match(HEADING);
    if (heading) {
      pendingGroup = null;
      if (heading[1].length === 2) {
        const key = heading[2].toLowerCase();
        section = SECTIONS[key] || null;
        if (!section) errors.push("Unknown glossary delta section: " + text.trim());
      } else if (heading[1].length === 1) {
        section = null;
        pendingGroup = null;
      } else if (heading[1].length === 3 && section === "added") {
        pendingGroup = heading[2].trim() || null;
      }
      continue;
    }
    if (!section) continue;

    if (section === "renamed") {
      const from = text.match(FROM_LINE);
      const to = text.match(TO_LINE);
      if (from) {
        if (pendingFrom !== null) errors.push("RENAMED Terms has FROM: " + pendingFrom + " without a TO: line");
        pendingFrom = cleanName(from[1]);
      } else if (to) {
        if (pendingFrom === null) errors.push("RENAMED Terms has TO: " + cleanName(to[1]) + " without a preceding FROM: line");
        else {
          ops.push({ kind: "renamed", from: pendingFrom, to: cleanName(to[1]) });
          pendingFrom = null;
        }
      }
      continue;
    }

    if (LEGACY_GROUP.test(text.trim())) {
      errors.push("Group: lines are not supported. Put an ADDED term under a ### <Subheading> in ## ADDED Terms: " + text.trim());
      continue;
    }

    const term = text.match(TERM_LINE);
    if (term) {
      const name = term[1].trim();
      const end = blockEnd(lines, mask, i);
      const block = trimBlock(markdown.slice(lines[i].start, end));
      if (section === "added") ops.push({ kind: "added", term: name, block, group: pendingGroup });
      else if (section === "modified") ops.push({ kind: "modified", term: name, block });
      else ops.push({ kind: "removed", term: name });
    }
  }
  if (pendingFrom !== null) errors.push("RENAMED Terms has FROM: " + pendingFrom + " without a TO: line");
  if (ops.length === 0 && markdown.trim() !== "" && errors.length === 0) {
    errors.push("glossary-delta.md has content but no glossary operations. Use ## ADDED Terms, ## MODIFIED Terms, ## REMOVED Terms, or ## RENAMED Terms with AI Hero term blocks, or remove the file.");
  }
  for (const op of ops) {
    if (op.kind === "renamed" && (!op.from || !op.to)) errors.push("RENAMED Terms has an empty FROM: or TO: name");
  }
  return { ops, errors };
}

function glossaryTerms(text) {
  const lines = splitLines(text);
  const mask = commentMask(lines);
  const terms = [];
  let inLanguage = false;
  let language = null;
  for (let i = 0; i < lines.length; i++) {
    if (mask[i]) continue;
    const heading = lines[i].text.match(HEADING);
    if (heading && heading[1].length <= 2) {
      inLanguage = heading[1].length === 2 && heading[2].toLowerCase() === "language";
      if (inLanguage && !language) language = { headingIndex: i };
      continue;
    }
    const term = lines[i].text.match(TERM_LINE);
    if (term && inLanguage) {
      terms.push({ name: term[1].trim(), line: i, start: lines[i].start, end: blockEnd(lines, mask, i) });
    }
  }
  return { lines, mask, terms, language };
}

function contextName(root) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    if (typeof pkg.name === "string" && pkg.name.trim()) return pkg.name.trim();
  } catch {}
  return path.basename(root);
}

export function newGlossary(root) {
  const name = contextName(root);
  return "# " + name + "\n\nDomain terms for " + name + ".\n\n## Language\n";
}

function trailingNewlines(text) {
  const m = text.match(/(\r?\n[ \t]*)*$/);
  return m ? m[0] : "";
}

function insertAt(text, offset, chunk, eol) {
  const before = text.slice(0, offset);
  const after = text.slice(offset);
  let prefix = "";
  if (before.length && !before.endsWith("\n")) prefix = eol;
  const body = before + prefix;
  const gap = body.endsWith(eol + eol) || body.length === 0 ? "" : eol;
  return body + gap + chunk + eol + (after ? eol + after.replace(/^(\r?\n)+/, "") : "");
}

function sectionEnd(text, lines, mask, fromLine) {
  for (let i = fromLine + 1; i < lines.length; i++) {
    if (mask[i]) continue;
    const h = lines[i].text.match(HEADING);
    if (h && h[1].length <= 2) return lines[i].start;
  }
  return text.length;
}

function subheadingEnd(text, lines, mask, fromLine) {
  for (let i = fromLine + 1; i < lines.length; i++) {
    if (mask[i]) continue;
    const h = lines[i].text.match(HEADING);
    if (h && h[1].length <= 3) return lines[i].start;
  }
  return text.length;
}

function findSubheading(lines, mask, languageIndex, name) {
  for (let i = languageIndex + 1; i < lines.length; i++) {
    if (mask[i]) continue;
    const h = lines[i].text.match(HEADING);
    if (!h) continue;
    if (h[1].length <= 2) return -1;
    if (h[1].length === 3 && h[2] === name) return i;
  }
  return -1;
}

function applyOps(text, ops, eol) {
  for (const op of ops) {
    const g = glossaryTerms(text);
    const find = (name) => g.terms.find((t) => t.name === name);
    if (op.kind === "added") {
      const chunk = op.block;
      if (op.group) {
        const idx = findSubheading(g.lines, g.mask, g.language.headingIndex, op.group);
        if (idx >= 0) {
          text = insertAt(text, subheadingEnd(text, g.lines, g.mask, idx), chunk, eol);
        } else {
          const end = sectionEnd(text, g.lines, g.mask, g.language.headingIndex);
          text = insertAt(text, end, "### " + op.group + eol + eol + chunk, eol);
        }
      } else {
        let firstSub = -1;
        for (let i = g.language.headingIndex + 1; i < g.lines.length; i++) {
          if (g.mask[i]) continue;
          const h = g.lines[i].text.match(HEADING);
          if (!h) continue;
          if (h[1].length <= 2) break;
          if (h[1].length === 3) { firstSub = i; break; }
        }
        const end = firstSub >= 0 ? g.lines[firstSub].start : sectionEnd(text, g.lines, g.mask, g.language.headingIndex);
        text = insertAt(text, end, chunk, eol);
      }
    } else if (op.kind === "modified") {
      const t = find(op.term);
      const original = text.slice(t.start, t.end);
      const tail = trailingNewlines(original);
      text = text.slice(0, t.start) + op.block + (tail || "") + text.slice(t.end);
    } else if (op.kind === "removed") {
      const t = find(op.term);
      text = text.slice(0, t.start) + text.slice(t.end);
    } else if (op.kind === "renamed") {
      const t = find(op.from);
      const lineEnd = text.indexOf("\n", t.start);
      const headerEnd = lineEnd === -1 ? text.length : lineEnd;
      const header = text.slice(t.start, headerEnd);
      const cr = header.endsWith("\r") ? "\r" : "";
      text = text.slice(0, t.start) + "**" + op.to + "**:" + cr + text.slice(headerEnd);
    }
  }
  return text;
}

export function planGlossaryMerge({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const deltaPath = path.join(root, "openspec", "changes", changeId, "glossary-delta.md");
  if (!fs.existsSync(deltaPath)) return { ok: true, skipped: true, created: false, text: null, ops: [] };
  const delta = fs.readFileSync(deltaPath, "utf8");
  const parsed = parseGlossaryDelta(delta);
  const errors = [...parsed.errors];
  if (fs.existsSync(path.join(root, "GLOSSARY-MAP.md"))) {
    errors.push("GLOSSARY-MAP.md exists: multi-context glossaries not supported yet");
  }
  const glossaryPath = path.join(root, "GLOSSARY.md");
  let exists = fs.existsSync(glossaryPath);
  if (exists && fs.statSync(glossaryPath).isDirectory()) {
    errors.push("GLOSSARY.md is a directory: " + glossaryPath);
    exists = false;
  }
  const original = exists ? fs.readFileSync(glossaryPath, "utf8") : null;
  let text = exists ? original : newGlossary(root);
  const eol = eolOf(text);
  const g = glossaryTerms(text);
  if (!g.language) errors.push("GLOSSARY.md has no ## Language section: " + glossaryPath);
  if (errors.length) return { ok: false, errors, created: false, text: null, ops: parsed.ops };

  const names = new Set(g.terms.map((t) => t.name));
  const touched = new Set();
  for (const op of parsed.ops) {
    const key = op.kind === "renamed" ? op.from : op.term;
    if (touched.has(key) || (op.kind === "renamed" && touched.has(op.to))) {
      errors.push("glossary-delta.md changes the same term more than once: " + key);
    }
    touched.add(key);
    if (op.kind === "added") {
      if (names.has(op.term)) errors.push("ADDED term already exists in GLOSSARY.md: " + op.term);
      names.add(op.term);
    } else if (op.kind === "modified" || op.kind === "removed") {
      if (!names.has(op.term)) errors.push(op.kind.toUpperCase() + " term is missing from GLOSSARY.md: " + op.term);
      if (op.kind === "removed") names.delete(op.term);
    } else {
      if (!names.has(op.from)) errors.push("RENAMED term is missing from GLOSSARY.md: " + op.from);
      if (names.has(op.to)) errors.push("RENAMED target already exists in GLOSSARY.md: " + op.to);
      names.delete(op.from);
      names.add(op.to);
    }
  }
  if (errors.length) return { ok: false, errors, created: false, text: null, ops: parsed.ops };
  text = applyOps(text, parsed.ops, eol);
  return { ok: true, skipped: false, created: !exists, text, ops: parsed.ops, path: glossaryPath };
}

export function checkGlossaryDelta({ repoDir, changeId }) {
  const plan = planGlossaryMerge({ repoDir, changeId });
  return { ok: plan.ok, skipped: Boolean(plan.skipped), errors: plan.errors || [] };
}

export function mergeGlossaryDelta({ repoDir, changeId }) {
  const plan = planGlossaryMerge({ repoDir, changeId });
  if (!plan.ok) return { ok: false, errors: plan.errors, mergedTerms: [] };
  if (plan.skipped) return { ok: true, mergedTerms: [] };
  fs.writeFileSync(plan.path, plan.text, "utf8");
  return { ok: true, created: plan.created, mergedTerms: plan.ops.map((op) => (op.kind === "renamed" ? op.from + " -> " + op.to : op.term)) };
}
