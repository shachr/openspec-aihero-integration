import { spawnOptions } from "./platform.mjs";
import fs from "node:fs";
import path from "node:path";
import { duplicateMetadataError } from "./metadata-error.mjs";

import { spawnSync } from "node:child_process";

function git(root, args) {
  const r = spawnSync("git", ["-C", root, ...args], spawnOptions({ encoding: "utf8" }));
  if (r.error) return { ok: false, stdout: "", stderr: r.error.message };
  return { ok: r.status === 0, stdout: (r.stdout || "").trim(), stderr: (r.stderr || "").trim() };
}

function commitPaths(root, message, paths) {
  const add = git(root, ["add", "-A", "--", ...paths]);
  if (!add.ok) return { ok: false, error: add.stderr || "git add failed" };
  const commit = git(root, ["commit", "--allow-empty", "-m", message, "--", ...paths]);
  if (!commit.ok) return { ok: false, error: commit.stderr || commit.stdout || "git commit failed" };
  const sha = git(root, ["rev-parse", "HEAD"]);
  if (!sha.ok) return { ok: false, error: sha.stderr || "git rev-parse failed" };
  return { ok: true, sha: sha.stdout };
}



function gitCanCommit(root) {
  const inside = git(root, ["rev-parse", "--is-inside-work-tree"]);
  if (!inside.ok || inside.stdout !== "true") return { ok: false, error: "git is unavailable or " + root + " is not a git repository." };
  for (const which of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) {
    const ident = git(root, ["var", which]);
    if (!ident.ok) return { ok: false, error: "git cannot commit because " + which + " is unavailable. " + (ident.stderr || ident.stdout) };
  }
  return { ok: true };
}

function snapshotPath(abs, snap) {
  if (!fs.existsSync(abs)) {
    snap.set(abs, null);
    return;
  }
  const st = fs.lstatSync(abs);
  if (st.isDirectory()) {
    snap.set(abs, "dir");
    for (const entry of fs.readdirSync(abs)) snapshotPath(path.join(abs, entry), snap);
  } else {
    snap.set(abs, fs.readFileSync(abs));
  }
}

function beginGitTransaction(root, paths) {
  const head = git(root, ["rev-parse", "HEAD"]);
  const snap = new Map();
  for (const rel of paths) snapshotPath(path.join(root, rel), snap);
  return { head: head.ok ? head.stdout : "", snap, paths };
}

function restoreGitTransaction(root, tx) {
  if (tx.head) {
    const now = git(root, ["rev-parse", "HEAD"]);
    if (now.ok && now.stdout !== tx.head) git(root, ["reset", "--mixed", tx.head]);
  }
  const parents = tx.paths.map((rel) => path.join(root, rel));
  for (const parent of parents) {
    if (!fs.existsSync(parent)) continue;
    const st = fs.lstatSync(parent);
    if (st.isDirectory() && tx.snap.get(parent) === null) fs.rmSync(parent, { recursive: true, force: true });
  }
  for (const [abs, value] of tx.snap) {
    if (value === null) {
      if (fs.existsSync(abs)) fs.rmSync(abs, { recursive: true, force: true });
    } else if (value === "dir") {
      fs.mkdirSync(abs, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, value);
    }
  }
  if (tx.paths.length) git(root, ["reset", "-q", "--", ...tx.paths]);
}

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
  if (data.origins && data.origins.length) {
    lines.push("## Origins");
    lines.push("");
    for (const o of data.origins) {
      lines.push("- " + o.path + " at commit " + o.commit + " (into " + o.into.join(", ") + "). Historical origin; not an active artifact. Read it with git show " + o.commit + ":" + o.path + "/proposal.md.");
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function writeChangeSetFiles(csDir, data) {
  fs.mkdirSync(csDir, { recursive: true });
  const { slug, title, created, changes, origins } = data;
  const stored = { slug, title, created, changes };
  if (origins && origins.length) stored.origins = origins;
  fs.writeFileSync(path.join(csDir, "changeset.json"), JSON.stringify(stored, null, 2) + "\n", "utf8");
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
  const origRel = replaceChange ? "openspec/changes/" + replaceChange : "";
  const origDir = replaceChange ? path.join(root, "openspec", "changes", replaceChange) : "";
  const preserve = Boolean(replaceChange && fs.existsSync(origDir));
  let tx = null;
  if (preserve) {
    const ready = gitCanCommit(root);
    if (!ready.ok) {
      return { ok: false, error: "Cannot replace '" + replaceChange + "': " + ready.error + " Nothing was changed." };
    }
    tx = beginGitTransaction(root, [origRel, "openspec/changesets/" + slug, "openspec/changesets", ...changes.map((id) => "openspec/changes/" + id)]);
  }
  writeChangeSetFiles(csDir, data);
  for (const childId of changes) setChangeSetField(root, childId, slug, preset);

  let removedOriginal = false;
  let originCommit = "";
  let replaceCommit = "";
  if (preserve) {
    const preserved = commitPaths(root, "changeset(" + slug + "): preserve origin " + replaceChange, [origRel]);
    if (!preserved.ok) {
      restoreGitTransaction(root, tx);
      return { ok: false, error: "Cannot preserve replaced change '" + replaceChange + "': " + preserved.error + " Created files were removed and the source was restored." };
    }
    fs.rmSync(origDir, { recursive: true, force: true });
    removedOriginal = true;
    data.origins = [{
      change: replaceChange,
      path: origRel,
      commit: preserved.sha,
      into: [...changes],
      note: "Historical origin of the replacement; not an active artifact.",
    }];
    writeChangeSetFiles(csDir, data);
    const touched = [origRel, "openspec/changesets/" + slug, ...changes.map((id) => "openspec/changes/" + id)];
    const recorded = commitPaths(root, "changeset(" + slug + "): replace " + replaceChange + " with " + changes.join(", "), touched);
    if (!recorded.ok) {
      restoreGitTransaction(root, tx);
      return { ok: false, error: "The replacement commit failed: " + recorded.error + " Created files were removed and the source was restored." };
    }
    originCommit = preserved.sha;
    replaceCommit = recorded.sha;
  }
  return { ok: true, slug, changesetDir: csDir, changes: data.changes, removedOriginal, ...(originCommit ? { originCommit, replaceCommit } : {}) };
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

export function updateChangeSet({ repoDir, slug, add = [], remove = [], reorder = [], split = null, preset = "aihero" }) {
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

  let splitTx = null;
  if (split && split.target && fs.existsSync(path.join(root, "openspec", "changes", split.target))) {
    const ready = gitCanCommit(root);
    if (!ready.ok) {
      return { ok: false, error: "Cannot split '" + split.target + "': " + ready.error + " Nothing was changed." };
    }
    const involved = new Set([split.target, ...(split.into || []), ...add, ...remove]);
    splitTx = beginGitTransaction(root, ["openspec/changesets/" + slug, ...[...involved].map((id) => "openspec/changes/" + id)]);
  }
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  let members = [...(data.changes || [])];

  let planned = [...members];
  for (const id of add) {
    if (!planned.includes(id)) planned.push(id);
  }
  for (const id of remove) planned = planned.filter((m) => m !== id);
  if (split && split.target) {
    if (!Array.isArray(split.into) || split.into.length < 2) {
      return { ok: false, error: "Cannot split '" + split.target + "': provide at least two replacement change ids. Nothing was changed." };
    }
    const idx = planned.indexOf(split.target);
    if (idx === -1) return { ok: false, error: "Cannot split '" + split.target + "': not a member of '" + slug + "'. Nothing was changed." };
    planned.splice(idx, 1, ...split.into);
  }
  if (reorder.length > 0) {
    if ([...planned].sort().join(",") !== [...reorder].sort().join(",")) {
      return { ok: false, error: "Reorder list must contain the exact same member changes: [" + planned.join(", ") + "]. Nothing was changed." };
    }
    planned = [...reorder];
  }

  for (const id of add) {
    if (!members.includes(id)) members.push(id);
    setChangeSetField(root, id, slug, preset);
  }
  for (const id of remove) {
    members = members.filter((m) => m !== id);
    setChangeSetField(root, id, null);
  }
  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    const idx = members.indexOf(split.target);
    if (idx === -1) return { ok: false, error: "Cannot split '" + split.target + "': not a member of '" + slug + "'" };
    members.splice(idx, 1, ...split.into);
    for (const newId of split.into) setChangeSetField(root, newId, slug, preset);
  }
  if (reorder.length > 0) {
    if ([...members].sort().join(",") !== [...reorder].sort().join(",")) {
      return { ok: false, error: "Reorder list must contain the exact same member changes: [" + members.join(", ") + "]" };
    }
    members = [...reorder];
  }

  data.changes = members;
  writeChangeSetFiles(csDir, data);
  const result = { ok: true, slug, changes: data.changes };
  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    const rel = "openspec/changes/" + split.target;
    const source = path.join(root, "openspec", "changes", split.target);
    let stat = null;
    try { stat = fs.lstatSync(source); } catch (err) { if (err.code !== "ENOENT") throw err; }
    if (stat) {
      const inside = git(root, ["rev-parse", "--is-inside-work-tree"]);
      if (!inside.ok || inside.stdout !== "true") {
        return { ok: false, error: "Cannot split '" + split.target + "': git is unavailable or " + root + " is not a git repository. Split records the source in git history." };
      }
      const preserved = commitPaths(root, "changeset(" + slug + "): preserve origin " + split.target, [rel]);
      if (!preserved.ok) {
        if (splitTx) restoreGitTransaction(root, splitTx);
        return { ok: false, error: "Cannot preserve split origin for '" + split.target + "': " + preserved.error + " Created files were removed and the source was restored." };
      }
      fs.rmSync(source, { recursive: true, force: true });
      data.origins = [...(data.origins || []), {
        change: split.target,
        path: rel,
        commit: preserved.sha,
        into: split.into,
        note: "Historical origin of the split; not an active artifact.",
      }];
      writeChangeSetFiles(csDir, data);
      const touched = [
        rel,
        "openspec/changesets/" + slug,
        ...split.into.map((id) => "openspec/changes/" + id),
      ];
      const recorded = commitPaths(root, "changeset(" + slug + "): split " + split.target + " into " + split.into.join(", "), touched);
      if (!recorded.ok) {
        if (splitTx) restoreGitTransaction(root, splitTx);
        return { ok: false, error: "The split commit failed: " + recorded.error + " Created files were removed and the source was restored." };
      }
      result.removedSplitSource = split.target;
      result.originCommit = preserved.sha;
      result.splitCommit = recorded.sha;
    }
  }
  return result;
}
