import fs from "node:fs";
import path from "node:path";

export function auditChangeLayout(repoDir, changeId) {
  const errors = [];
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);

  if (!fs.existsSync(changeDir)) {
    return { ok: false, errors: ["Change directory does not exist: " + changeDir] };
  }
  if (fs.existsSync(path.join(root, ".scratch"))) {
    errors.push("Forbidden .scratch/ directory exists at repo root; all AI Hero outputs must live under openspec/changes/" + changeId + "/");
  }
  for (const leaked of ["grilling-context.md", "glossary-delta.md"]) {
    if (fs.existsSync(path.join(root, leaked))) {
      errors.push("Forbidden root artifact " + leaked + "; must live under openspec/changes/" + changeId + "/" + leaked);
    }
  }
  if (fs.existsSync(path.join(changeDir, "specs", "design.md"))) {
    errors.push("Path clash: openspec/changes/" + changeId + "/specs/design.md exists; AI Hero spec must be at openspec/changes/" + changeId + "/design.md");
  }
  if (fs.existsSync(path.join(changeDir, "spec.md"))) {
    errors.push("Stray spec.md: openspec/changes/" + changeId + "/spec.md exists; AI Hero spec must be at openspec/changes/" + changeId + "/design.md");
  }
  auditTicketLocations(changeDir, changeId, errors);
  const adrsDir = path.join(changeDir, "adrs");
  if (fs.existsSync(adrsDir)) {
    for (const entry of fs.readdirSync(adrsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".md") && /^\d{3,4}-/.test(entry.name)) {
        errors.push("ADR inside change folder must be unnumbered, found: adrs/" + entry.name);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}


// Tickets belong in openspec/changes/<id>/tickets/. Flag an issues/ directory (the
// AI Hero local-tracker default) or numbered ticket files anywhere else in the change folder.
function auditTicketLocations(changeDir, changeId, errors) {
  const skip = new Set(["tickets", "adrs", "specs", "archive"]);
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + "/" + entry.name : entry.name;
      if (entry.isDirectory()) {
        if (!rel && skip.has(entry.name)) continue;
        if (entry.name === "issues") {
          errors.push("Tickets outside tickets/: openspec/changes/" + changeId + "/" + r + "/ exists; tickets must live under openspec/changes/" + changeId + "/tickets/");
          continue;
        }
        walk(path.join(dir, entry.name), r);
      } else if (entry.isFile() && /^\d{1,3}[-_].+\.md$/.test(entry.name)) {
        errors.push("Tickets outside tickets/: openspec/changes/" + changeId + "/" + r + " looks like a ticket; tickets must live under openspec/changes/" + changeId + "/tickets/");
      }
    }
  };
  walk(changeDir, "");
}
