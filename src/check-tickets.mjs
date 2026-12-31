import { spawnOptions } from "./platform.mjs";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const TICKET_NAME = /^(\d+)-(.+)\.md$/;
const OPEN_BOX = /^\s*[-*] \[ \]/;
const DONE_BOX = /^\s*[-*] \[[xX]\]/;

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

export function parseTicket(file, raw) {
  const m = file.match(TICKET_NAME);
  const statusMatch = raw.match(/^\*\*Status:\*\*\s*(.+?)\s*$/m);
  const status = statusMatch ? statusMatch[1].trim().toLowerCase() : "";
  const lines = raw.split(/\r?\n/);
  const open = lines.filter((l) => OPEN_BOX.test(l)).length;
  const checked = lines.filter((l) => DONE_BOX.test(l)).length;
  const reasonMatch = raw.match(/^\*\*(?:Superseded reason|Reason):\*\*\s*(.+?)\s*$/m);
  let state;
  if (status === "superseded") state = "superseded";
  else if (status === "done" || (open + checked > 0 && open === 0)) state = "done";
  else if (status === "in-progress" || checked > 0) state = "in-progress";
  else state = "not-started";
  return {
    file,
    nn: m ? m[1] : "",
    slug: m ? m[2] : file,
    status,
    state,
    open,
    checked,
    boxes: open + checked,
    reason: reasonMatch ? reasonMatch[1].trim() : "",
    sha256: sha256(raw),
  };
}

export function readTickets(changeDir) {
  const dir = path.join(changeDir, "tickets");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && fs.statSync(path.join(dir, f)).isFile())
    .sort()
    .map((f) => parseTicket(f, fs.readFileSync(path.join(dir, f), "utf8")));
}


function git(root, args, options = {}) {
  return execFileSync("git", ["-C", root, ...args], spawnOptions({
    encoding: options.binary ? "buffer" : "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 20 * 1024 * 1024,
  }));
}

function ticketRel(changeId) {
  return "openspec/changes/" + changeId + "/tickets";
}

function repoPrefix(root) {
  try {
    if (git(root, ["rev-parse", "--is-inside-work-tree"]).trim() !== "true") return null;
    return git(root, ["rev-parse", "--show-prefix"]).replace(/\r?\n$/, "");
  } catch {
    return null;
  }
}

export function checkTicketGitState(repoDir, changeId) {
  const root = path.resolve(repoDir);
  if (repoPrefix(root) === null) {
    return { ok: false, error: "Cannot re-grill: " + root + " is not a git repository. Git holds the ticket state from before the update; initialize git and commit the tickets first." };
  }
  const rel = ticketRel(changeId);
  let raw;
  try {
    raw = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--ignored=matching", "--", rel]);
  } catch (err) {
    return { ok: false, error: "Cannot re-grill: unable to read git status for " + rel + "/: " + (err.stderr || err.message).toString().trim() };
  }
  const entries = raw.split("\0").filter(Boolean);
  const dirty = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const code = entry.slice(0, 2);
    const file = entry.slice(3);
    if (code[0] === "R" || code[0] === "C") i++;
    if (code === "!!") {
      // Ignored ticket files are not recorded in git either.
      const abs = path.resolve(git(root, ["rev-parse", "--show-toplevel"]).trim(), file);
      if (file.endsWith(".md") || (file.endsWith("/") && fs.existsSync(abs) && fs.readdirSync(abs).some((f) => f.endsWith(".md")))) dirty.push(file + " (ignored by git)");
      continue;
    }
    dirty.push(file);
  }
  if (dirty.length) {
    return { ok: false, error: "Cannot re-grill: " + rel + "/ has uncommitted changes: " + dirty.join(", ") + ". Commit or revert those ticket changes first so git records the state before the update." };
  }
  return { ok: true };
}

function readBaseTickets(root, changeId, base) {
  const prefix = repoPrefix(root);
  if (prefix === null) throw new Error(root + " is not a git repository; check-tickets needs git to compare against " + base + ".");
  if (!base || base.startsWith("-")) throw new Error("Invalid git ref: " + base);

  let commit = "";
  try {
    commit = git(root, ["rev-parse", "--verify", "--quiet", "--end-of-options", base + "^{commit}"]).trim();
  } catch {
    commit = "";
  }
  if (!commit) {
    if (base === "HEAD") {
      // A new repository with no commits has no committed tickets yet.
      try {
        git(root, ["symbolic-ref", "--quiet", "HEAD"]);
        return [];
      } catch { /* fall through */ }
    }
    throw new Error("Git ref not found: " + base);
  }

  const top = git(root, ["rev-parse", "--show-toplevel"]).trim();
  const dir = prefix + ticketRel(changeId) + "/";
  const tree = git(top, ["ls-tree", "-z", commit, "--", dir]);
  const tickets = [];
  for (const entry of tree.split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t");
    const [, type, object] = entry.slice(0, tab).split(" ");
    const full = entry.slice(tab + 1);
    const file = full.slice(dir.length);
    if (type !== "blob" || file.includes("/") || !file.endsWith(".md")) continue;
    tickets.push(parseTicket(file, git(top, ["cat-file", "blob", object])));
  }
  return tickets.sort((a, b) => a.file.localeCompare(b.file));
}
export function checkTickets({ repoDir, changeId, base = "HEAD" }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  const errors = [];
  const notes = [];
  if (!fs.existsSync(changeDir)) return { ok: false, errors: ["Change directory not found: " + changeDir], notes, base };

  const current = readTickets(changeDir);
  const byFile = new Map(current.map((t) => [t.file, t]));

  // Intrinsic rules, checked independently of the base revision.
  const nnSeen = new Map();
  for (const t of current) {
    if (!t.nn) {
      errors.push("Ticket file is not named NN-<slug>.md: tickets/" + t.file);
      continue;
    }
    if (nnSeen.has(t.nn)) errors.push("Numbering reused: tickets/" + t.file + " and tickets/" + nnSeen.get(t.nn) + " share number " + t.nn);
    else nnSeen.set(t.nn, t.file);
    if (t.state === "superseded") {
      if (t.open > 0) errors.push("Superseded ticket tickets/" + t.file + " still has " + t.open + " open checkbox(es); convert '- [ ]' to plain '- ' bullets");
      if (!t.reason) errors.push("Superseded ticket tickets/" + t.file + " has no one-line reason ('**Reason:** ...')");
    }
  }

  let previous = [];
  try {
    previous = readBaseTickets(root, changeId, base);
  } catch (err) {
    errors.push(err.message);
  }

  {
    const baseFiles = new Set(previous.map((t) => t.file));
    const baseByNn = new Map(previous.map((t) => [t.nn, t]));
    const maxBase = previous.reduce((m, t) => Math.max(m, parseInt(t.nn, 10) || 0), 0);

    for (const s of previous) {
      const cur = byFile.get(s.file);
      if (!cur) {
        const renamed = current.find((t) => t.slug === s.slug && t.file !== s.file);
        const what = s.state === "done" ? "Done ticket" : "Ticket";
        if (renamed) errors.push(what + " tickets/" + s.file + " was renumbered to tickets/" + renamed.file);
        else if (s.state === "done") errors.push("Done ticket tickets/" + s.file + " was deleted; done tickets are frozen");
        else errors.push("Ticket tickets/" + s.file + " was deleted; obsolete tickets must be kept with Status: superseded");
        continue;
      }
      if (s.state === "done" && cur.sha256 !== s.sha256) {
        errors.push("Done ticket tickets/" + s.file + " was edited; done tickets are frozen (add a rework ticket that references it instead)");
      }
      if (s.state === "in-progress" && cur.sha256 !== s.sha256) {
        notes.push("In-progress ticket tickets/" + s.file + " changed since " + base + "; confirm the user approved the change");
      }
    }

    for (const t of current) {
      if (baseFiles.has(t.file) || !t.nn) continue;
      const prev = baseByNn.get(t.nn);
      if (prev) errors.push("Numbering reused: new ticket tickets/" + t.file + " reuses number " + t.nn + " of tickets/" + prev.file);
      else if ((parseInt(t.nn, 10) || 0) <= maxBase) errors.push("New ticket tickets/" + t.file + " must be numbered after the highest existing number " + String(maxBase).padStart(2, "0"));
    }
  }

  return { ok: errors.length === 0, errors, notes, base, tickets: current.map(({ sha256, ...rest }) => rest) };
}
