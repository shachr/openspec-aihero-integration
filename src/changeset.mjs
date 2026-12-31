import fs from "node:fs";
import path from "node:path";
import { duplicateMetadataError } from "./metadata-error.mjs";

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
  if (replaceChange) {
    const changesRoot = path.join(root, "openspec", "changes");
    const original = path.join(changesRoot, replaceChange);
    const direct = path.basename(replaceChange) === replaceChange && replaceChange !== "." && replaceChange !== ".." && replaceChange !== "archive";
    if (!direct || !fs.existsSync(original) || !fs.statSync(original).isDirectory()) {
      return { ok: false, error: "Cannot replace change '" + replaceChange + "': no active change exists at openspec/changes/" + replaceChange + ". Nothing was changed." };
    }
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

function readMeta(dir) {
  const meta = path.join(dir, ".openspec.yaml");
  return fs.existsSync(meta) ? fs.readFileSync(meta, "utf8") : "";
}

function archivedChangeDir(root, changeId) {
  const archiveRoot = path.join(root, "openspec", "changes", "archive");
  if (!fs.existsSync(archiveRoot)) return null;
  const name = fs.readdirSync(archiveRoot).find((entry) => entry === changeId || entry.endsWith("-" + changeId));
  return name ? path.join(archiveRoot, name) : null;
}

function changeSetOf(root, changeId) {
  const active = path.join(root, "openspec", "changes", changeId);
  const dir = fs.existsSync(active) ? active : archivedChangeDir(root, changeId);
  if (!dir) return null;
  const m = readMeta(dir).match(/^x-change-set:\s*["']?([^"'\n]+)["']?/m);
  return m ? m[1].trim() : null;
}

function findSet(root, slug) {
  for (const base of [path.join(root, "openspec", "changesets", slug), path.join(root, "openspec", "changesets", "archive", slug)]) {
    const json = path.join(base, "changeset.json");
    if (fs.existsSync(json)) return JSON.parse(fs.readFileSync(json, "utf8"));
  }
  return null;
}

function trackedFiles(dir) {
  const tickets = path.join(dir, "tickets");
  if (fs.existsSync(tickets)) {
    const files = fs.readdirSync(tickets).filter((f) => f.endsWith(".md")).map((f) => path.join(tickets, f));
    if (files.length) return files;
  }
  const tasks = path.join(dir, "tasks.md");
  return fs.existsSync(tasks) ? [tasks] : [];
}

function memberDone(root, changeId) {
  if (isChangeArchived(root, changeId)) return true;
  const dir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(dir)) return false;
  const files = trackedFiles(dir);
  if (!files.length) return false;
  let boxes = 0;
  for (const f of files) {
    for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*[-*]\s+\[([ xX])\]/);
      if (!m) continue;
      boxes++;
      if (m[1] === " ") return false;
    }
  }
  return boxes > 0;
}

export function checkChangeSetOrder({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  if (!changeId) return { ok: false, error: "A change id is required" };
  const slug = changeSetOf(root, changeId);
  if (!slug) return { ok: true, skipped: true, change: changeId, message: "Change '" + changeId + "' is not in a change set; order check skipped." };
  const set = findSet(root, slug);
  if (!set) return { ok: false, error: "Change set '" + slug + "' linked from '" + changeId + "' was not found." };
  const members = set.changes || [];
  const index = members.indexOf(changeId);
  const blockers = index > 0 ? members.slice(0, index).filter((id) => !memberDone(root, id)) : [];
  if (blockers.length) {
    return { ok: false, change: changeId, slug, blockers, error: "Change '" + changeId + "' is blocked by earlier change-set member '" + blockers[0] + "' in '" + slug + "', which is not done. Finish " + blockers.join(", ") + " first." };
  }
  return { ok: true, change: changeId, slug, blockers: [], message: "Change '" + changeId + "' is not blocked by earlier members of change set '" + slug + "'." };
}

export function changeSetProgress({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const slug = changeSetOf(root, changeId);
  if (!slug) return null;
  const set = findSet(root, slug);
  if (!set) return null;
  const members = set.changes || [];
  const archived = members.filter((id) => isChangeArchived(root, id));
  const index = members.indexOf(changeId);
  const earlierOpen = index > 0 ? members.slice(0, index).filter((id) => !isChangeArchived(root, id)) : [];
  const result = checkAutoArchive({ repoDir: root });
  const setArchived = result.archived.some((c) => c.slug === slug) || (!fs.existsSync(path.join(root, "openspec", "changesets", slug)) && fs.existsSync(path.join(root, "openspec", "changesets", "archive", slug)));
  const next = members.find((id) => !isChangeArchived(root, id)) || null;
  return {
    slug,
    archived: archived.length,
    total: members.length,
    next,
    setArchived,
    outOfOrder: earlierOpen,
    message: archived.length + " of " + members.length + " archived" + (next ? "; next: " + next : "; change set '" + slug + "' archived"),
    warning: "",
  };
}

export function checkArchiveOrder({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  if (!changeId) return { ok: false, error: "A change id is required" };
  const duplicate = duplicateMetadataError(path.join(root, "openspec", "changes", changeId));
  if (duplicate) return { ok: false, error: duplicate };
  const slug = changeSetOf(root, changeId);
  if (!slug) return { ok: true, skipped: true, change: changeId, outOfOrder: [], message: "Change '" + changeId + "' is not in a change set; archive order check skipped." };
  const set = findSet(root, slug);
  if (!set) return { ok: false, error: "Change set '" + slug + "' linked from '" + changeId + "' was not found." };
  const members = set.changes || [];
  const index = members.indexOf(changeId);
  const earlierOpen = index > 0 ? members.slice(0, index).filter((id) => !isChangeArchived(root, id)) : [];
  if (earlierOpen.length) {
    return {
      ok: true,
      change: changeId,
      slug,
      outOfOrder: earlierOpen,
      warning: "Change '" + changeId + "' is being archived before earlier change-set member '" + earlierOpen[0] + "' in '" + slug + "'.",
      message: "Change '" + changeId + "' is being archived before earlier change-set member '" + earlierOpen[0] + "' in '" + slug + "'. Confirm with the user before archiving.",
    };
  }
  return { ok: true, change: changeId, slug, outOfOrder: [], message: "Change '" + changeId + "' is in order in change set '" + slug + "'." };
}

export function formatCheckArchive({ repoDir, result }) {
  const root = path.resolve(repoDir);
  const lines = [];
  for (const item of result.archived || []) lines.push("Change set " + item.slug + " was archived.");
  for (const item of result.stillActive || []) {
    const jsonPath = path.join(root, "openspec", "changesets", item.slug, "changeset.json");
    const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const members = data.changes || [];
    const archived = members.filter((id) => isChangeArchived(root, id)).length;
    const next = members.find((id) => !isChangeArchived(root, id));
    lines.push(archived + " of " + members.length + " archived in " + item.slug + (next ? "; next: " + next : ""));
  }
  return lines;
}
