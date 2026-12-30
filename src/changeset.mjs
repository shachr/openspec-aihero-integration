import fs from "node:fs";
import path from "node:path";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function setChangeSetField(repoDir, changeId, slug, defaultPreset = "aihero") {
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  if (!slug && !fs.existsSync(changeDir)) return null;
  fs.mkdirSync(changeDir, { recursive: true });
  const metaPath = path.join(changeDir, ".openspec.yaml");
  let raw = fs.existsSync(metaPath)
    ? fs.readFileSync(metaPath, "utf8")
    : "preset: " + defaultPreset + "\ncreated: " + todayIso() + "\n";

  if (slug) {
    if (/^x-change-set:/m.test(raw)) raw = raw.replace(/^x-change-set:.*$/m, "x-change-set: " + slug);
    else raw = raw.trimEnd() + "\nx-change-set: " + slug + "\n";
  } else {
    raw = raw.replace(/^x-change-set:.*\n?/gm, "");
  }
  fs.writeFileSync(metaPath, raw, "utf8");
  return metaPath;
}

export function renderChangeSetReadme(data) {
  const lines = [
    "# Change Set: " + (data.title || data.slug),
    "",
    "- **Slug**: `" + data.slug + "`",
    "- **Created**: " + data.created,
    "",
    "## Changes (Build Order)",
    "",
    "| Order | Change ID | Metadata Link |",
    "|-------|-----------|---------------|",
  ];
  data.changes.forEach((id, idx) => {
    lines.push("| " + (idx + 1) + " | `" + id + "` | `x-change-set: " + data.slug + "` |");
  });
  lines.push("");
  return lines.join("\n");
}

export function writeChangeSetFiles(csDir, data) {
  fs.mkdirSync(csDir, { recursive: true });
  const { slug, title, created, changes } = data;
  fs.writeFileSync(path.join(csDir, "changeset.json"), JSON.stringify({ slug, title, created, changes }, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(csDir, "README.md"), renderChangeSetReadme(data), "utf8");
}

export function createChangeSet({ repoDir, slug, title, changes, replaceChange = "", preset = "aihero" }) {
  const root = path.resolve(repoDir);
  if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    return { ok: false, error: "Invalid change-set slug (must be kebab-case): " + slug };
  }
  if (!Array.isArray(changes) || changes.length < 2) {
    return { ok: false, error: "A change set requires at least 2 child changes" };
  }
  const csDir = path.join(root, "openspec", "changesets", slug);
  const archivedDir = path.join(root, "openspec", "changesets", "archive", slug);
  if (fs.existsSync(csDir) || fs.existsSync(archivedDir)) {
    return { ok: false, error: "Change set already exists: " + slug };
  }

  const data = { slug, title: title || slug, created: todayIso(), changes: [...changes] };
  writeChangeSetFiles(csDir, data);
  for (const childId of changes) setChangeSetField(root, childId, slug, preset);

  let removedOriginal = false;
  if (replaceChange) {
    const origDir = path.join(root, "openspec", "changes", replaceChange);
    if (fs.existsSync(origDir)) {
      fs.rmSync(origDir, { recursive: true, force: true });
      removedOriginal = true;
    }
  }
  return { ok: true, slug, changesetDir: csDir, changes: data.changes, removedOriginal };
}

function isChangeArchived(root, changeId) {
  if (fs.existsSync(path.join(root, "openspec", "changes", changeId))) return false;
  const archiveRoot = path.join(root, "openspec", "changes", "archive");
  if (!fs.existsSync(archiveRoot)) return false;
  return fs.readdirSync(archiveRoot).some((entry) => entry === changeId || entry.endsWith("-" + changeId));
}

export function checkAutoArchive({ repoDir }) {
  const root = path.resolve(repoDir);
  const csRoot = path.join(root, "openspec", "changesets");
  if (!fs.existsSync(csRoot)) return { ok: true, archived: [], stillActive: [] };

  const archived = [];
  const stillActive = [];
  for (const entry of fs.readdirSync(csRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "archive") continue;
    const csDir = path.join(csRoot, entry.name);
    const jsonPath = path.join(csDir, "changeset.json");
    if (!fs.existsSync(jsonPath)) continue;
    const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const members = data.changes || [];
    const remaining = members.filter((id) => !isChangeArchived(root, id));
    if (members.length > 0 && remaining.length === 0) {
      const archiveParent = path.join(csRoot, "archive");
      fs.mkdirSync(archiveParent, { recursive: true });
      fs.renameSync(csDir, path.join(archiveParent, entry.name));
      archived.push({ slug: entry.name, to: "openspec/changesets/archive/" + entry.name });
    } else {
      stillActive.push({ slug: entry.name, remaining });
    }
  }
  return { ok: true, archived, stillActive };
}
