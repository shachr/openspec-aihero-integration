import fs from "node:fs";
import path from "node:path";

function walkSpecs(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSpecs(full, files);
    else if (entry.isFile() && entry.name === "spec.md") files.push(full);
  }
  return files;
}

function purposeBody(markdown) {
  const lines = markdown.split(/\r?\n/);
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^##[ \t]+Purpose[ \t]*$/.test(lines[i])) {
      start = i + 1;
      break;
    }
  }
  if (start < 0) return null;
  const body = [];
  for (let i = start; i < lines.length; i++) {
    if (/^##[ \t]+/.test(lines[i])) break;
    body.push(lines[i]);
  }
  return body.join("\n").trim();
}

export function checkPurposeLength({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const specsDir = path.join(root, "openspec", "changes", changeId, "specs");
  const errors = [];
  for (const file of walkSpecs(specsDir)) {
    const rel = path.relative(specsDir, file);
    const capability = path.dirname(rel);
    if (capability === ".") continue;
    const main = path.join(root, "openspec", "specs", capability, "spec.md");
    if (fs.existsSync(main)) continue;
    const body = purposeBody(fs.readFileSync(file, "utf8"));
    const length = body === null ? 0 : body.length;
    if (length < 50) {
      const shown = path.relative(root, file).split(path.sep).join("/");
      errors.push(shown + " is a new capability spec whose ## Purpose is " + length + " characters. Expand the Purpose to at least 50 characters.");
    }
  }
  return { ok: errors.length === 0, errors };
}
