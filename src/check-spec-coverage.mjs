import fs from "node:fs";
import path from "node:path";

function workflowOf(changeDir) {
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return "aihero";
  const raw = fs.readFileSync(metaPath, "utf8");
  const m = raw.match(/^(?:preset|schema):\s*([^\s#]+)/m);
  return m ? m[1] : "aihero";
}

function walkSpecs(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSpecs(full, files);
    else if (entry.isFile() && entry.name === "spec.md") files.push(full);
  }
  return files;
}

function requirementNames(content) {
  const names = [];
  let section = "";
  for (const line of content.split("\n")) {
    const header = line.match(/^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements\s*$/i);
    if (header) {
      section = header[1].toUpperCase();
      continue;
    }
    if (/^##\s+/.test(line)) {
      section = "";
      continue;
    }
    if (section === "ADDED" || section === "MODIFIED") {
      const req = line.match(/^###\s*Requirement:\s*(.+?)\s*$/);
      if (req) names.push(req[1].trim());
    } else if (section === "RENAMED") {
      const to = line.match(/^\s*[-*+]?\s*TO:\s*`?###\s*Requirement:\s*(.+?)`?\s*$/);
      if (to) names.push(to[1].trim());
    }
  }
  return names;
}

function listedNames(section) {
  const names = [];
  for (const raw of section.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const req = line.match(/^(?:[-*+]\s+)?(?:`)?###\s*Requirement:\s*(.+?)(?:`)?\s*$/);
    if (req) {
      names.push(req[1].trim());
      continue;
    }
    const bullet = line.match(/^(?:[-*+]\s+)(.+)$/);
    if (bullet) names.push(bullet[1].replace(/^`|`$/g, "").trim());
  }
  return names;
}

export function checkSpecCoverage({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(changeDir)) {
    return { ok: false, skipped: false, errors: ["Change directory does not exist: " + changeDir], missing: [], unknown: [] };
  }
  const workflow = workflowOf(changeDir);
  if (workflow !== "aihero") {
    return { ok: true, skipped: true, workflow, errors: [], missing: [], unknown: [], detail: "Spec coverage applies only to aihero changes; skipped " + workflow };
  }
  const expected = [];
  for (const file of walkSpecs(path.join(changeDir, "specs"))) {
    for (const name of requirementNames(fs.readFileSync(file, "utf8"))) {
      if (!expected.includes(name)) expected.push(name);
    }
  }
  const designPath = path.join(changeDir, "design.md");
  if (!fs.existsSync(designPath)) {
    return { ok: false, skipped: false, workflow, errors: ["Missing design.md at " + designPath], missing: expected, unknown: [] };
  }
  const design = fs.readFileSync(designPath, "utf8").replace(/\s+$/, "");
  const marker = "\n## OpenSpec coverage";
  const idx = design.lastIndexOf(marker);
  const starts = design.startsWith("## OpenSpec coverage");
  if (idx < 0 && !starts) {
    return { ok: false, skipped: false, workflow, errors: ["design.md must end with an ## OpenSpec coverage section"], missing: expected, unknown: [] };
  }
  const sectionStart = starts && idx < 0 ? 0 : idx + 1;
  const section = design.slice(sectionStart);
  const afterHeader = section.split("\n").slice(1).join("\n");
  if (/^##\s+/m.test(afterHeader)) {
    return { ok: false, skipped: false, workflow, errors: ["## OpenSpec coverage must be the final section of design.md"], missing: expected, unknown: [] };
  }
  const listed = listedNames(afterHeader);
  const missing = expected.filter((name) => !listed.includes(name));
  const unknown = listed.filter((name) => !expected.includes(name));
  const errors = [];
  if (missing.length) errors.push("Missing from ## OpenSpec coverage: " + missing.join("; "));
  if (unknown.length) errors.push("Unknown requirement in ## OpenSpec coverage: " + unknown.join("; "));
  return {
    ok: errors.length === 0,
    skipped: false,
    workflow,
    errors,
    missing,
    unknown,
    detail: errors.length ? errors.join(" ") : "design.md covers every delta-spec requirement",
  };
}
