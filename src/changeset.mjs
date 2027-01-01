import { spawnOptions } from "./platform.mjs";
import fs from "node:fs";
import path from "node:path";
import { duplicateMetadataError } from "./metadata-error.mjs";
import { parseGlossaryDelta } from "./glossary-delta.mjs";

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

// A split original may be deleted immediately only when it holds nothing beyond
// .openspec.yaml and proposal.md. Anything else (grilling, ADRs, glossary delta,
// specs, design, tickets) must be moved into children first.
export function originalHasArtifactsToMove(dir) {
  if (!fs.existsSync(dir)) return false;
  return fs.readdirSync(dir).some((name) => name !== ".openspec.yaml" && name !== "proposal.md");
}

export function missingResponsibilities(childIds, childrenMeta) {
  const byId = new Map((Array.isArray(childrenMeta) ? childrenMeta : []).map((c) => [c && c.change, c]));
  return childIds.filter((id) => {
    const c = byId.get(id);
    return !c || typeof c.responsibility !== "string" || !c.responsibility.trim();
  });
}

function responsibilityError(missing) {
  return "Missing responsibility for split child" + (missing.length > 1 ? "ren" : "") + " " + missing.map((id) => "'" + id + "'").join(", ") + ". Pass --plan <json> whose \"children\" list gives a non-empty \"responsibility\" for every child of the split. Nothing was changed.";
}

// Merge plan children into stored children by change id. A stored child the plan
// omits keeps its metadata; a listed child keeps its stored value for omitted fields.
function mergeChildren(existing, planChildren) {
  const merged = new Map();
  for (const c of Array.isArray(existing) ? existing : []) {
    if (c && typeof c.change === "string") merged.set(c.change, { change: c.change, responsibility: c.responsibility || "", dependsOn: Array.isArray(c.dependsOn) ? [...c.dependsOn] : [] });
  }
  for (const c of Array.isArray(planChildren) ? planChildren : []) {
    const prev = merged.get(c.change) || { change: c.change, responsibility: "", dependsOn: [] };
    merged.set(c.change, {
      change: c.change,
      responsibility: c.responsibility !== undefined ? c.responsibility : prev.responsibility,
      dependsOn: c.dependsOn !== undefined ? (Array.isArray(c.dependsOn) ? [...c.dependsOn] : []) : prev.dependsOn,
    });
  }
  return [...merged.values()];
}


// Replace dependencies on a split change with all of its new children, unless the
// plan gave that dependent child its own dependsOn.
function remapSplitDependencies(children, target, into, planChildren) {
  const explicit = new Set((Array.isArray(planChildren) ? planChildren : []).filter((c) => c && c.dependsOn !== undefined).map((c) => c.change));
  return children.map((c) => {
    if (!Array.isArray(c.dependsOn) || !c.dependsOn.includes(target) || explicit.has(c.change) || into.includes(c.change)) return c;
    const next = [];
    for (const d of c.dependsOn) {
      if (d === target) { for (const n of into) if (!next.includes(n)) next.push(n); }
      else if (!next.includes(d)) next.push(d);
    }
    return { ...c, dependsOn: next };
  });
}

function planChildrenError(planChildren, members) {
  if (planChildren === undefined || !Array.isArray(planChildren)) return "";
  for (const c of planChildren) {
    if (!c || typeof c !== "object" || typeof c.change !== "string") continue;
    if (!members.includes(c.change)) return "Plan names unknown child '" + c.change + "', which is not created or kept by this update. Nothing was changed.";
  }
  return "";
}

function changeExists(root, id) {
  if (fs.existsSync(path.join(root, "openspec", "changes", id))) return true;
  const arch = path.join(root, "openspec", "changes", "archive");
  if (!fs.existsSync(arch)) return false;
  return fs.readdirSync(arch).some((n) => n === id || n.slice(11) === id && /^\d{4}-\d{2}-\d{2}-$/.test(n.slice(0, 11)));
}

// A recorded child that was itself split later and no longer exists is replaced by its current descendants.
function expandSplitDescendants(root, children) {
  const rows = [];
  for (const cs of listChangeSetData(root)) for (const row of normalizeSplitHistory(cs.data)) rows.push(row);
  const expand = (id, seen) => {
    if (seen.has(id) || changeExists(root, id)) return [id];
    seen.add(id);
    const row = [...rows].reverse().find((r) => r && r.change === id && Array.isArray(r.children) && r.children.length);
    if (!row) return [id];
    return row.children.flatMap((c) => expand(c, seen));
  };
  const out = [];
  for (const id of children || []) for (const d of expand(id, new Set())) if (!out.includes(d)) out.push(d);
  return out;
}

// Keep parallel build steps on reorder: members that shared a step stay together,
// ordered as the reorder lists them; steps follow the earliest reorder position of their members.
function regroupBuildOrder(members, buildOrder) {
  const steps = Array.isArray(buildOrder) ? buildOrder.map((s) => (Array.isArray(s) ? s : [s])) : [];
  const groupOf = new Map();
  steps.forEach((step, i) => step.forEach((id) => { if (!groupOf.has(id)) groupOf.set(id, "s" + i); }));
  const groups = new Map();
  for (const id of members) {
    const g = groupOf.has(id) ? groupOf.get(id) : "n:" + id;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(id);
  }
  return [...groups.values()];
}

function membersAfterUpdate(members, { add = [], remove = [], split = null } = {}, includeSplit = true) {
  const next = [...members];
  for (const id of add) if (!next.includes(id)) next.push(id);
  const kept = next.filter((id) => !remove.includes(id));
  if (includeSplit && split && split.target && Array.isArray(split.into) && split.into.length >= 2 && kept.includes(split.target)) {
    kept.splice(kept.indexOf(split.target), 1, ...split.into);
  }
  return kept;
}

function childDependencies(children) {
  return new Map((Array.isArray(children) ? children : []).filter(Boolean).map((c) => [c.change, Array.isArray(c.dependsOn) ? c.dependsOn : []]));
}

// Return one dependency cycle among the new children, closed by repeating its first id, or null.
function findSplitCycle(into, children) {
  const deps = childDependencies(children);
  const done = new Set();
  const stack = [];
  const visit = (id) => {
    const at = stack.indexOf(id);
    if (at !== -1) return [...stack.slice(at), id];
    if (done.has(id)) return null;
    stack.push(id);
    for (const d of deps.get(id) || []) {
      if (!into.includes(d)) continue;
      const found = visit(d);
      if (found) return found;
    }
    stack.pop();
    done.add(id);
    return null;
  };
  for (const id of into) {
    const found = visit(id);
    if (found) return found;
  }
  return null;
}

// Refuse cycles, and orders that put a new child before a new child it depends on.
function splitOrderError(target, into, children, reorder = [], buildSteps = null, reorderedSteps = null) {
  const cycle = findSplitCycle(into, children);
  if (cycle) {
    if (cycle.length === 2 && cycle[0] === cycle[1]) {
      return "Cannot split '" + target + "': dependency cycle " + cycle.join(" -> ") + " ('" + cycle[0] + "' depends on itself). Edit the --plan file and remove '" + cycle[0] + "' from its own dependsOn. Nothing was changed.";
    }
    return "Cannot split '" + target + "': dependency cycle " + cycle.join(" -> ") + " (the new children depend on each other in a loop). Edit the --plan file and remove '" + cycle[1] + "' from the dependsOn of '" + cycle[0] + "', or remove another dependency in that cycle. Nothing was changed.";
  }
  const steps = buildSteps || reorderedSteps;
  if (steps) {
    const stepOf = new Map();
    steps.forEach((step, i) => step.forEach((id) => stepOf.set(id, i)));
    const deps = childDependencies(children);
    for (const id of into) {
      for (const d of deps.get(id) || []) {
        if (!into.includes(d) || !stepOf.has(id) || !stepOf.has(d)) continue;
        const is = stepOf.get(id), ds = stepOf.get(d);
        if (is < ds && buildSteps) {
          return "Cannot split '" + target + "': buildOrder puts '" + id + "' (step " + (is + 1) + ") before '" + d + "' (step " + (ds + 1) + "), but '" + id + "' depends on '" + d + "'. Reorder buildOrder in the --plan file to put '" + d + "' before '" + id + "', omit buildOrder to order the new children automatically, or remove '" + d + "' from the dependsOn of '" + id + "'. Nothing was changed.";
        }
        if (is === ds) {
          const same = "puts '" + id + "' and '" + d + "' in the same parallel step (step " + (is + 1) + "), but '" + id + "' depends on '" + d + "'. ";
          return "Cannot split '" + target + "': " + (buildSteps
            ? "buildOrder " + same + "Edit buildOrder in the --plan file to move '" + id + "' to a later step than '" + d + "', omit buildOrder to order the new children automatically, or remove '" + d + "' from the dependsOn of '" + id + "'."
            : "--reorder would " + same.replace(/^puts/, "put") + "Omit --reorder to order the new children automatically, give a buildOrder in the --plan file that puts '" + id + "' in a later step than '" + d + "', or remove '" + d + "' from the dependsOn of '" + id + "'.")
            + " Nothing was changed.";
        }
      }
    }
  }
  if (reorder.length) {
    const deps = childDependencies(children);
    for (const id of into) {
      for (const d of deps.get(id) || []) {
        if (!into.includes(d)) continue;
        const i = reorder.indexOf(id), j = reorder.indexOf(d);
        if (i !== -1 && j !== -1 && i < j) {
          return "Cannot split '" + target + "': --reorder puts '" + id + "' before '" + d + "', but '" + id + "' depends on '" + d + "'. Change --reorder to put '" + d + "' before '" + id + "', omit --reorder to order the new children automatically, or remove '" + d + "' from the dependsOn of '" + id + "' in the --plan file. Nothing was changed.";
        }
      }
    }
  }
  return "";
}

// Level each new child at the earliest step after the new children it depends on.
// Returns null when no new child depends on another.
function orderSplitChildren(into, children) {
  const all = childDependencies(children);
  const deps = new Map(into.map((id) => [id, (all.get(id) || []).filter((d) => into.includes(d))]));
  if (![...deps.values()].some((list) => list.length)) return null;
  const placed = new Set();
  const levels = [];
  while (placed.size < into.length) {
    const ready = into.filter((id) => !placed.has(id) && deps.get(id).every((d) => placed.has(d)));
    if (!ready.length) return null;
    levels.push(ready);
    for (const id of ready) placed.add(id);
  }
  return levels;
}

// Replace the target's build step. Other members of that step join the first new step.
function splitSteps(buildOrder, target, into, children) {
  if (!Array.isArray(buildOrder)) return buildOrder;
  const ordered = orderSplitChildren(into, children);
  const out = [];
  for (const step of buildOrder) {
    const list = Array.isArray(step) ? step : [step];
    if (!list.includes(target)) {
      out.push(list);
    } else if (!ordered) {
      out.push(list.flatMap((id) => (id === target ? [...into] : [id])));
    } else {
      out.push(list.flatMap((id) => (id === target ? [...ordered[0]] : [id])));
      for (const level of ordered.slice(1)) out.push([...level]);
    }
  }
  return out;
}

function normalizeChildren(changes, existingChildren = []) {
  const byId = new Map((existingChildren || []).map((c) => [c.change, c]));
  return changes.map((id) => {
    const prev = byId.get(id);
    return {
      change: id,
      responsibility: prev?.responsibility || "",
      dependsOn: Array.isArray(prev?.dependsOn) ? prev.dependsOn.filter((d) => changes.includes(d)) : [],
    };
  });
}

function normalizeBuildOrder(changes, buildOrder) {
  if (!Array.isArray(buildOrder) || !buildOrder.length) {
    return changes.map((id) => [id]);
  }
  const seen = new Set();
  const steps = [];
  for (const step of buildOrder) {
    const list = (Array.isArray(step) ? step : [step]).filter((id) => changes.includes(id) && !seen.has(id));
    if (list.length) {
      for (const id of list) seen.add(id);
      steps.push(list);
    }
  }
  for (const id of changes) {
    if (!seen.has(id)) steps.push([id]);
  }
  return steps;
}

function normalizeSplitHistory(data) {
  if (Array.isArray(data.splitHistory)) return data.splitHistory;
  if (Array.isArray(data.origins)) {
    return data.origins.map((o) => ({
      date: o.date || data.created || todayIso(),
      change: o.change,
      commit: o.commit,
      children: o.children || o.into || [],
    }));
  }
  return [];
}

export function renderChangeSetReadme(data) {
  const children = normalizeChildren(data.changes || [], data.children);
  const buildOrder = normalizeBuildOrder(data.changes || [], data.buildOrder);
  const splitHistory = normalizeSplitHistory(data);

  const lines = [
    "# Change Set: " + (data.title || data.slug),
    "",
    "- **Slug**: `" + data.slug + "`",
    "- **Created**: " + data.created,
    "",
    "## Purpose",
    "",
    data.purpose || "_Not specified._",
    "",
    "## Out of scope",
    "",
    data.outOfScope || "_Not specified._",
    "",
    "## Children",
    "",
    "| Change | Responsibility | Depends on |",
    "|--------|----------------|------------|",
  ];
  for (const c of children) {
    const deps = c.dependsOn && c.dependsOn.length ? c.dependsOn.map((d) => "`" + d + "`").join(", ") : "None";
    lines.push("| `" + c.change + "` | " + (c.responsibility || "—") + " | " + deps + " |");
  }
  lines.push("");
  lines.push("## Build order");
  lines.push("");
  buildOrder.forEach((step, idx) => {
    const rendered = step.map((id) => "`" + id + "`").join(", ");
    lines.push((idx + 1) + ". " + rendered + (step.length > 1 ? " (parallel)" : ""));
  });
  lines.push("");
  if (splitHistory.length) {
    lines.push("## Split history");
    lines.push("");
    lines.push("| Date | Split change | Commit before split | Children |");
    lines.push("|------|--------------|---------------------|----------|");
    for (const row of splitHistory) {
      const produced = (row.children || []).map((id) => "`" + id + "`").join(", ");
      lines.push("| " + (row.date || data.created) + " | `" + row.change + "` | `" + row.commit + "` | " + produced + " |");
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function writeChangeSetFiles(csDir, data) {
  fs.mkdirSync(csDir, { recursive: true });
  const changes = [...(data.changes || [])];
  const children = normalizeChildren(changes, data.children);
  const buildOrder = normalizeBuildOrder(changes, data.buildOrder);
  const splitHistory = normalizeSplitHistory(data);
  const stored = {
    slug: data.slug,
    title: data.title,
    created: data.created,
    purpose: data.purpose || "",
    outOfScope: data.outOfScope || "",
    changes,
    children,
    buildOrder,
  };
  if (splitHistory.length) stored.splitHistory = splitHistory;
  fs.writeFileSync(path.join(csDir, "changeset.json"), JSON.stringify(stored, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(csDir, "README.md"), renderChangeSetReadme(stored), "utf8");
}

export function createChangeSet({
  repoDir,
  slug,
  title,
  changes,
  replaceChange = "",
  preset = "aihero",
  purpose = "",
  outOfScope = "",
  children = [],
  buildOrder = [],
}) {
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
    const missingResp = missingResponsibilities(changes, children);
    if (missingResp.length) return { ok: false, error: responsibilityError(missingResp) };
    const existingSet = changeSetOf(root, replaceChange);
    if (existingSet) {
      return {
        ok: false,
        error: "Change '" + replaceChange + "' already belongs to change set '" + existingSet + "'. Nested change sets are not allowed; use 'openspec-aihero changeset update --slug " + existingSet + " --split " + replaceChange + ":" + changes.join(",") + "' to add siblings flatly.",
      };
    }
  }

  const csDir = path.join(root, "openspec", "changesets", slug);
  const archivedDir = path.join(root, "openspec", "changesets", "archive", slug);
  if (fs.existsSync(csDir) || fs.existsSync(archivedDir)) {
    return { ok: false, error: "Change set already exists: " + slug };
  }

  const normalizedChildren = normalizeChildren(changes, children);
  if (replaceChange) {
    const explicitSteps = Array.isArray(buildOrder) && buildOrder.length ? normalizeBuildOrder(changes, buildOrder) : null;
    const orderErr = splitOrderError(replaceChange, changes, normalizedChildren, [], explicitSteps);
    if (orderErr) return { ok: false, error: orderErr };
  }
  const automaticOrder = replaceChange && (!Array.isArray(buildOrder) || !buildOrder.length)
    ? orderSplitChildren(changes, normalizedChildren) : null;
  const data = {
    slug,
    title: title || slug,
    created: todayIso(),
    purpose,
    outOfScope,
    changes: [...changes],
    children: normalizedChildren,
    buildOrder: automaticOrder || normalizeBuildOrder(changes, buildOrder),
    splitHistory: [],
  };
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
  let retainedOriginal = false;
  let originCommit = "";
  let replaceCommit = "";
  if (preserve) {
    const keepOriginal = originalHasArtifactsToMove(origDir);
    const preserved = commitPaths(root, "changeset(" + slug + "): preserve origin " + replaceChange, [origRel]);
    if (!preserved.ok) {
      restoreGitTransaction(root, tx);
      return { ok: false, error: "Cannot preserve replaced change '" + replaceChange + "': " + preserved.error + " Created files were removed and the source was restored." };
    }
    if (keepOriginal) {
      retainedOriginal = true;
    } else {
      fs.rmSync(origDir, { recursive: true, force: true });
      removedOriginal = true;
    }
    data.splitHistory = [{
      date: todayIso(),
      change: replaceChange,
      commit: preserved.sha,
      children: [...changes],
    }];
    writeChangeSetFiles(csDir, data);
    const touched = [origRel, "openspec/changesets/" + slug, ...changes.map((id) => "openspec/changes/" + id)];
    const recorded = commitPaths(root, "changeset(" + slug + "): replace " + replaceChange + " with " + changes.join(", "), retainedOriginal ? touched.filter((x) => x !== origRel) : touched);
    if (!recorded.ok) {
      restoreGitTransaction(root, tx);
      return { ok: false, error: "The replacement commit failed: " + recorded.error + " Created files were removed and the source was restored." };
    }
    originCommit = preserved.sha;
    replaceCommit = recorded.sha;
  }
  return {
    ok: true, slug, changesetDir: csDir, changes: data.changes, removedOriginal,
    ...(replaceChange ? { buildOrder: data.buildOrder } : {}),
    ...(retainedOriginal ? {
      retainedOriginal: replaceChange,
      nextStep: "Original '" + replaceChange + "' has artifacts beyond .openspec.yaml and proposal.md and was kept. Move its grilling decisions, ADRs, and glossary terms into the children, run 'openspec-aihero changeset check-split --original " + replaceChange + " --children " + changes.join(",") + "', then delete it with 'openspec-aihero changeset finalize-split --original " + replaceChange + "'.",
    } : {}),
    ...(originCommit ? { originCommit, replaceCommit } : {}),
  };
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

function earlierMembers(set, changeId) {
  const members = set.changes || [];
  if (Array.isArray(set.buildOrder) && set.buildOrder.length) {
    const steps = normalizeBuildOrder(members, set.buildOrder);
    const stepIdx = steps.findIndex((s) => s.includes(changeId));
    if (stepIdx > 0) return steps.slice(0, stepIdx).flat();
    return [];
  }
  const index = members.indexOf(changeId);
  return index > 0 ? members.slice(0, index) : [];
}

export function checkChangeSetOrder({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  if (!changeId) return { ok: false, error: "A change id is required" };
  const slug = changeSetOf(root, changeId);
  if (!slug) return { ok: true, skipped: true, change: changeId, message: "Change '" + changeId + "' is not in a change set; order check skipped." };
  const set = findSet(root, slug);
  if (!set) return { ok: false, error: "Change set '" + slug + "' linked from '" + changeId + "' was not found." };
  const blockers = earlierMembers(set, changeId).filter((id) => !memberDone(root, id));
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
  const earlierOpen = earlierMembers(set, changeId).filter((id) => !isChangeArchived(root, id));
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
  const earlierOpen = earlierMembers(set, changeId).filter((id) => !isChangeArchived(root, id));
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

export function updateChangeSet({
  repoDir,
  slug,
  add = [],
  remove = [],
  reorder = [],
  split = null,
  preset = "aihero",
  purpose = undefined,
  outOfScope = undefined,
  children = undefined,
  buildOrder = undefined,
}) {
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

  if (split && split.target && Array.isArray(split.into)) {
    const into = split.into;
    const bad = into.filter((id) => typeof id !== "string" || id === "" || /[\/\\:\s]/.test(id));
    const repeated = into.filter((id, i) => id !== "" && into.indexOf(id) !== i);
    if (into.includes(split.target) && !repeated.includes(split.target)) repeated.push(split.target);
    if (bad.length || repeated.length) {
      const named = [...bad.map((id) => "'" + id + "'"), ...repeated.map((id) => "'" + id + "' (repeated)")];
      return { ok: false, error: "Cannot split '" + split.target + "': invalid or repeated change id " + named.join(", ") + ". Change ids must not be empty, contain a separator such as '/', or repeat. Nothing was changed." };
    }
  }

  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    if (!membersAfterUpdate(members, { add, remove }, false).includes(split.target)) {
      const history = [...normalizeSplitHistory(data)].reverse().find((row) => row && row.change === split.target);
      const previous = history && Array.isArray(history.children) && history.children.length
        ? " It was already split into " + history.children.map((id) => "'" + id + "'").join(", ") + "."
        : "";
      return { ok: false, error: "Cannot split '" + split.target + "': not a member of '" + slug + "'." + previous + " Choose a current change from openspec/changesets/" + slug + "/README.md to split, or do nothing if this split already ran. Nothing was changed." };
    }
  }

  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    const missingResp = missingResponsibilities(split.into, children !== undefined ? children : data.children);
    if (missingResp.length) return { ok: false, error: responsibilityError(missingResp) };
  }


  {
    const planErr = planChildrenError(children, membersAfterUpdate(members, { add, remove, split }));
    if (planErr) return { ok: false, error: planErr };
  }

  if (split && split.target && Array.isArray(split.into) && members.includes(split.target)) {
    const clash = split.into.filter((id) => id !== split.target && members.includes(id) && !remove.includes(id));
    if (clash.length) return { ok: false, error: "Cannot split '" + split.target + "': new child " + clash.map((id) => "'" + id + "'").join(", ") + " is already a member of '" + slug + "'. Nothing was changed." };
  }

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

  if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
    const mergedForOrder = children !== undefined ? mergeChildren(data.children, children) : (data.children || []);
    const explicitSteps = Array.isArray(buildOrder) ? normalizeBuildOrder(planned, buildOrder) : null;
    const normalizedForOrder = normalizeChildren(planned, mergedForOrder);
    const reorderedSteps = buildOrder === undefined && reorder.length
      ? regroupBuildOrder(planned, splitSteps(data.buildOrder, split.target, split.into, normalizedForOrder)) : null;
    const orderErr = splitOrderError(split.target, split.into, normalizedForOrder, buildOrder === undefined ? reorder : [], explicitSteps, reorderedSteps);
    if (orderErr) return { ok: false, error: orderErr };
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
  if (purpose !== undefined) data.purpose = purpose;
  if (outOfScope !== undefined) data.outOfScope = outOfScope;
  {
    let merged = children !== undefined ? mergeChildren(data.children, children) : (data.children || []);
    if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) {
      merged = remapSplitDependencies(merged.map((c) => ({ ...c, dependsOn: Array.isArray(c.dependsOn) ? [...c.dependsOn] : [] })), split.target, split.into, children);
    }
    data.children = normalizeChildren(members, merged);
  }
  if (buildOrder !== undefined) {
    data.buildOrder = normalizeBuildOrder(members, buildOrder);
  } else if (reorder.length > 0) {
    let steps = data.buildOrder;
    if (split && split.target && Array.isArray(split.into) && split.into.length >= 2) steps = splitSteps(steps, split.target, split.into, data.children);
    data.buildOrder = regroupBuildOrder(members, steps);
  } else if (split && split.target && Array.isArray(data.buildOrder)) {
    data.buildOrder = normalizeBuildOrder(members, splitSteps(data.buildOrder, split.target, split.into, data.children));
  } else {
    data.buildOrder = normalizeBuildOrder(members, data.buildOrder);
  }

  writeChangeSetFiles(csDir, data);
  const result = { ok: true, slug, changes: data.changes, ...(split && split.target ? { buildOrder: data.buildOrder } : {}) };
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
      const keepSource = originalHasArtifactsToMove(source);
      if (!keepSource) fs.rmSync(source, { recursive: true, force: true });
      const history = normalizeSplitHistory(data);
      history.push({
        date: todayIso(),
        change: split.target,
        commit: preserved.sha,
        children: [...split.into],
      });
      data.splitHistory = history;
      delete data.origins;
      writeChangeSetFiles(csDir, data);
      const touched = [
        rel,
        "openspec/changesets/" + slug,
        ...split.into.map((id) => "openspec/changes/" + id),
      ];
      const recorded = commitPaths(root, "changeset(" + slug + "): split " + split.target + " into " + split.into.join(", "), keepSource ? touched.filter((x) => x !== rel) : touched);
      if (!recorded.ok) {
        if (splitTx) restoreGitTransaction(root, splitTx);
        return { ok: false, error: "The split commit failed: " + recorded.error + " Created files were removed and the source was restored." };
      }
      if (keepSource) {
        result.retainedSplitSource = split.target;
        result.nextStep = "Original '" + split.target + "' has artifacts beyond .openspec.yaml and proposal.md and was kept. Move its grilling decisions, ADRs, and glossary terms into the children, run 'openspec-aihero changeset check-split --original " + split.target + " --children " + split.into.join(",") + "', then delete it with 'openspec-aihero changeset finalize-split --original " + split.target + "'.";
      } else {
        result.removedSplitSource = split.target;
      }
      result.originCommit = preserved.sha;
      result.splitCommit = recorded.sha;
    }
  }
  return result;
}

function glossaryTermKeys(markdown) {
  const parsed = parseGlossaryDelta(markdown);
  const keys = [];
  for (const op of parsed.ops) {
    const key = op.kind === "renamed" ? op.from + " -> " + op.to : op.term;
    if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}

function readOriginalSnapshot(root, original, commit) {
  const relBase = "openspec/changes/" + original;
  if (commit) {
    const tree = git(root, ["ls-tree", "-r", "--name-only", commit, "--", relBase]);
    if (!tree.ok || !tree.stdout) return null;
    const files = tree.stdout.split(/\r?\n/).filter(Boolean);
    const adrs = [];
    let glossary = "";
    let grilling = "";
    for (const f of files) {
      const sub = f.slice(relBase.length + 1);
      if (sub.startsWith("adrs/") && sub.endsWith(".md") && !sub.slice(5).includes("/")) {
        adrs.push(sub.slice(5));
      } else if (sub === "glossary-delta.md") {
        const show = git(root, ["show", commit + ":" + f]);
        if (show.ok) glossary = show.stdout;
      } else if (sub === "grilling-context.md") {
        const show = git(root, ["show", commit + ":" + f]);
        if (show.ok) grilling = show.stdout;
      }
    }
    return { adrs: adrs.sort(), glossary, grilling };
  }
  const origDir = path.join(root, relBase);
  if (!fs.existsSync(origDir)) return null;
  const adrsDir = path.join(origDir, "adrs");
  const adrs = fs.existsSync(adrsDir) && fs.statSync(adrsDir).isDirectory()
    ? fs.readdirSync(adrsDir).filter((f) => f.endsWith(".md")).sort()
    : [];
  const gPath = path.join(origDir, "glossary-delta.md");
  const glossary = fs.existsSync(gPath) ? fs.readFileSync(gPath, "utf8") : "";
  const grPath = path.join(origDir, "grilling-context.md");
  const grilling = fs.existsSync(grPath) ? fs.readFileSync(grPath, "utf8") : "";
  return { adrs, glossary, grilling };
}

export function checkSplitAllocation({ repoDir, original, children = [], commit = "" }) {
  const root = path.resolve(repoDir);
  const errors = [];
  if (!original) return { ok: false, errors: ["Missing --original <id>"] };
  if (!Array.isArray(children) || children.length < 2) {
    return { ok: false, errors: ["Provide at least 2 child changes via --children a,b"] };
  }

  let resolvedCommit = commit;
  let commitSource = commit ? "--commit" : "";
  if (!resolvedCommit && !fs.existsSync(path.join(root, "openspec", "changes", original))) {
    const recorded = findSplitHistoryEntry(root, original);
    if (recorded) {
      resolvedCommit = recorded.commit;
      commitSource = "split history of change set '" + recorded.slug + "'";
    }
  }
  const snap = readOriginalSnapshot(root, original, resolvedCommit);
  if (!snap) {
    return { ok: false, errors: ["Original change not found: " + (resolvedCommit ? resolvedCommit + ":" : "") + "openspec/changes/" + original + (resolvedCommit ? "" : " (it is not in the working tree and no Split history entry records its pre-split commit; pass --commit <sha>)")] };
  }

  children = expandSplitDescendants(root, children);
  const childAdrs = new Map();
  const childTerms = new Map();
  let childrenWithGrilling = 0;

  for (const child of children) {
    const cDir = path.join(root, "openspec", "changes", child);
    if (!fs.existsSync(cDir)) {
      errors.push("Child change directory does not exist: openspec/changes/" + child);
      continue;
    }
    const adrsDir = path.join(cDir, "adrs");
    if (fs.existsSync(adrsDir) && fs.statSync(adrsDir).isDirectory()) {
      for (const f of fs.readdirSync(adrsDir).filter((x) => x.endsWith(".md"))) {
        if (!childAdrs.has(f)) childAdrs.set(f, []);
        childAdrs.get(f).push(child);
      }
    }
    const gPath = path.join(cDir, "glossary-delta.md");
    if (fs.existsSync(gPath)) {
      for (const term of glossaryTermKeys(fs.readFileSync(gPath, "utf8"))) {
        if (!childTerms.has(term)) childTerms.set(term, []);
        childTerms.get(term).push(child);
      }
    }
    const grPath = path.join(cDir, "grilling-context.md");
    if (fs.existsSync(grPath)) {
      const text = fs.readFileSync(grPath, "utf8").replace(/<!--[\s\S]*?-->/g, "").trim();
      if (text.length > 0) childrenWithGrilling++;
    }
  }

  for (const adr of snap.adrs) {
    const owners = childAdrs.get(adr) || [];
    if (owners.length === 0) errors.push("Unassigned ADR from original: adrs/" + adr);
    else if (owners.length > 1) errors.push("ADR assigned to multiple children (" + owners.join(", ") + "): adrs/" + adr);
  }

  const origTerms = snap.glossary.trim() ? glossaryTermKeys(snap.glossary) : [];
  for (const term of origTerms) {
    const owners = childTerms.get(term) || [];
    if (owners.length === 0) errors.push("Unassigned glossary term from original: " + term);
    else if (owners.length > 1) errors.push("Glossary term assigned to multiple children (" + owners.join(", ") + "): " + term);
  }

  const origGrillingText = snap.grilling.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (origGrillingText.length > 0 && childrenWithGrilling === 0) {
    errors.push("Original change had grilling-context.md, but no child has settled grilling decisions in grilling-context.md");
  }

  return {
    ok: errors.length === 0,
    original,
    children,
    checked: { adrs: snap.adrs.length, glossaryTerms: origTerms.length, grillingPresent: origGrillingText.length > 0 },
    ...(resolvedCommit ? { commit: resolvedCommit, commitSource } : {}),
    errors,
  };
}

function listChangeSetData(root) {
  const out = [];
  for (const base of [path.join(root, "openspec", "changesets"), path.join(root, "openspec", "changesets", "archive")]) {
    if (!fs.existsSync(base)) continue;
    for (const slug of fs.readdirSync(base).sort()) {
      const jsonPath = path.join(base, slug, "changeset.json");
      if (!fs.existsSync(jsonPath) || !fs.statSync(jsonPath).isFile()) continue;
      try { out.push({ slug, dir: path.join(base, slug), data: JSON.parse(fs.readFileSync(jsonPath, "utf8")) }); } catch { /* skip unreadable */ }
    }
  }
  return out;
}

export function findSplitHistoryEntry(root, original) {
  let found = null;
  for (const cs of listChangeSetData(root)) {
    for (const row of normalizeSplitHistory(cs.data)) {
      if (row && row.change === original && row.commit) found = { slug: cs.slug, commit: row.commit, children: row.children || [] };
    }
  }
  return found;
}

// Step 6 of the split workflow: delete a retained original only after check-split passes.
export function finalizeSplit({ repoDir, original, children = [] }) {
  const root = path.resolve(repoDir);
  if (!original) return { ok: false, error: "Missing --original <id>" };
  const entry = findSplitHistoryEntry(root, original);
  const kids = expandSplitDescendants(root, Array.isArray(children) && children.length ? children : (entry ? entry.children : []));
  const origDir = path.join(root, "openspec", "changes", original);
  if (!fs.existsSync(origDir)) {
    return { ok: true, original, removedOriginal: false, message: "Original '" + original + "' is already gone; nothing to delete." };
  }
  if (!entry) {
    return { ok: false, error: "No Split history entry records original '" + original + "'. Create the change set with 'changeset create --replace-change' or 'changeset update --split' first. Nothing was changed." };
  }
  const check = checkSplitAllocation({ repoDir: root, original, children: kids });
  if (!check.ok) {
    return { ok: false, error: "check-split failed for '" + original + "'; the original was kept: " + (check.errors || []).join("; "), check };
  }
  const ready = gitCanCommit(root);
  if (!ready.ok) return { ok: false, error: "Cannot finalize split of '" + original + "': " + ready.error + " Nothing was changed." };
  const rel = "openspec/changes/" + original;
  const tx = beginGitTransaction(root, [rel]);
  fs.rmSync(origDir, { recursive: true, force: true });
  const recorded = commitPaths(root, "changeset(" + entry.slug + "): finalize split of " + original, [rel]);
  if (!recorded.ok) {
    restoreGitTransaction(root, tx);
    return { ok: false, error: "The finalize commit failed: " + recorded.error + " The original was restored." };
  }
  return { ok: true, original, children: kids, removedOriginal: true, finalizeCommit: recorded.sha, check };
}
