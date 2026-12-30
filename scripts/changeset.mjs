#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function setChangeSetField(repoDir, changeId, slug, defaultSchema = "aihero") {
  const changeDir = path.join(path.resolve(repoDir), "openspec", "changes", changeId);
  if (!slug && !fs.existsSync(changeDir)) return null;
  fs.mkdirSync(changeDir, { recursive: true });
  const metaPath = path.join(changeDir, ".openspec.yaml");
  let raw = fs.existsSync(metaPath)
    ? fs.readFileSync(metaPath, "utf8")
    : "schema: " + defaultSchema + "\ncreated: " + todayIso() + "\n";

  if (slug) {
    if (/^x-change-set:/m.test(raw)) {
      raw = raw.replace(/^x-change-set:.*$/m, "x-change-set: " + slug);
    } else {
      raw = raw.trimEnd() + "\nx-change-set: " + slug + "\n";
    }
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
    "- **Status**: active",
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

function writeChangeSetFiles(csDir, data) {
  fs.mkdirSync(csDir, { recursive: true });
  fs.writeFileSync(path.join(csDir, "changeset.json"), JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(csDir, "README.md"), renderChangeSetReadme(data), "utf8");
}

export function createChangeSet({ repoDir, slug, title, changes, replaceChange = "", schema = "aihero" }) {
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

  const data = {
    slug,
    title: title || slug,
    created: todayIso(),
    changes: [...changes],
  };
  writeChangeSetFiles(csDir, data);

  for (const childId of changes) {
    setChangeSetField(root, childId, slug, schema);
  }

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

export function updateChangeSet({ repoDir, slug, add = [], remove = [], reorder = [], split = null, schema = "aihero" }) {
  const root = path.resolve(repoDir);
  const archivedDir = path.join(root, "openspec", "changesets", "archive", slug);
  const csDir = path.join(root, "openspec", "changesets", slug);

  if (fs.existsSync(archivedDir) && !fs.existsSync(csDir)) {
    return { ok: false, error: "Change set '" + slug + "' is already archived and cannot be edited" };
  }
  const jsonPath = path.join(csDir, "changeset.json");
  if (!fs.existsSync(jsonPath)) {
    return { ok: false, error: "Active change set not found: " + slug };
  }

  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  let members = [...(data.changes || [])];

  // 1. Add
  for (const id of add) {
    if (!members.includes(id)) members.push(id);
    setChangeSetField(root, id, slug, schema);
  }

  // 2. Remove
  for (const id of remove) {
    members = members.filter((m) => m !== id);
    setChangeSetField(root, id, null);
  }

  // 3. Split (replace target with replacements in-place)
  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    const idx = members.indexOf(split.target);
    if (idx === -1) {
      return { ok: false, error: "Cannot split '" + split.target + "': not a member of change set '" + slug + "'" };
    }
    members.splice(idx, 1, ...split.into);
    setChangeSetField(root, split.target, null);
    for (const newId of split.into) {
      setChangeSetField(root, newId, slug, schema);
    }
  }

  // 4. Reorder
  if (reorder.length > 0) {
    const sortedA = [...members].sort().join(",");
    const sortedB = [...reorder].sort().join(",");
    if (sortedA !== sortedB) {
      return { ok: false, error: "Reorder list must contain the exact same member changes: expected [" + members.join(", ") + "]" };
    }
    members = [...reorder];
  }

  data.changes = members;
  writeChangeSetFiles(csDir, data);
  return { ok: true, slug, changes: data.changes };
}

function isChangeArchived(root, changeId) {
  const activeDir = path.join(root, "openspec", "changes", changeId);
  if (fs.existsSync(activeDir)) return false;
  const archiveRoot = path.join(root, "openspec", "changes", "archive");
  if (!fs.existsSync(archiveRoot)) return false;
  for (const entry of fs.readdirSync(archiveRoot)) {
    if (entry === changeId || entry.endsWith("-" + changeId)) return true;
  }
  return false;
}

export function checkAutoArchive({ repoDir }) {
  const root = path.resolve(repoDir);
  const csRoot = path.join(root, "openspec", "changesets");
  if (!fs.existsSync(csRoot)) {
    return { ok: true, archived: [], stillActive: [] };
  }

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
      const dst = path.join(archiveParent, entry.name);
      fs.renameSync(csDir, dst);
      archived.push({ slug: entry.name, to: "openspec/changesets/archive/" + entry.name });
    } else {
      stillActive.push({ slug: entry.name, remaining });
    }
  }

  return { ok: true, archived, stillActive };
}

function parseArgs(argv) {
  const cmd = argv[0] || "";
  const opts = {
    cmd,
    repo: process.cwd(),
    slug: "",
    title: "",
    changes: [],
    replaceChange: "",
    add: [],
    remove: [],
    reorder: [],
    split: null,
    schema: "aihero",
    json: false,
  };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--slug" && argv[i + 1]) opts.slug = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (a === "--changes" && argv[i + 1]) opts.changes = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--replace-change" && argv[i + 1]) opts.replaceChange = argv[++i];
    else if (a === "--add" && argv[i + 1]) opts.add = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--remove" && argv[i + 1]) opts.remove = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--reorder" && argv[i + 1]) opts.reorder = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--split" && argv[i + 1]) {
      const [target, rest] = argv[++i].split(":");
      opts.split = { target, into: (rest || "").split(",").map((s) => s.trim()).filter(Boolean) };
    } else if (a === "--schema" && argv[i + 1]) opts.schema = argv[++i];
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  let res;
  if (opts.cmd === "create") {
    res = createChangeSet({
      repoDir: opts.repo,
      slug: opts.slug,
      title: opts.title,
      changes: opts.changes,
      replaceChange: opts.replaceChange,
      schema: opts.schema,
    });
  } else if (opts.cmd === "update") {
    res = updateChangeSet({
      repoDir: opts.repo,
      slug: opts.slug,
      add: opts.add,
      remove: opts.remove,
      reorder: opts.reorder,
      split: opts.split,
      schema: opts.schema,
    });
  } else if (opts.cmd === "check-archive") {
    res = checkAutoArchive({ repoDir: opts.repo });
  } else {
    console.error("Usage: changeset.mjs <create|update|check-archive> [options]");
    process.exit(2);
  }
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log(JSON.stringify(res));
  else console.error("CHANGESET ERROR: " + res.error);
  process.exit(res.ok ? 0 : 1);
}
