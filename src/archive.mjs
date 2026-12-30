import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PACKAGE_ROOT } from "./paths.mjs";
import { promoteOnArchive } from "./archive-promote.mjs";
import { auditChangeLayout } from "./check-layout.mjs";

function findOpenspec(root, explicit) {
  if (explicit) return explicit;
  for (const dir of [root, PACKAGE_ROOT]) {
    const candidate = path.join(dir, "node_modules", ".bin", "openspec");
    if (fs.existsSync(candidate)) return candidate;
  }
  return "openspec";
}

const actions = {
  "archive-promote": (root, change) => {
    const result = promoteOnArchive(root, change);
    if (!result.ok) return { ok: false, error: result.error, result };
    return { ok: true, result, message: "Promoted " + result.promotedAdrs.length + " ADR(s), skipped " + result.skippedAdrs.length + ", merged " + result.mergedTerms.length + " term(s)." };
  },
};

export function registerArchiveAction(id, action) {
  actions[id] = action;
}

function lifecycleActions(lifecycle, preset, hook) {
  const groups = [lifecycle.hooks || []];
  for (const p of lifecycle.presets || []) {
    if (p.name === preset) groups.push(p.hooks || []);
  }
  const result = [];
  for (const group of groups) {
    for (const h of group) {
      if (h.hook !== hook) continue;
      for (const a of h.actions || []) {
        if (a.mode === "auto" && !result.some((x) => x.id === a.id)) result.push(a);
      }
    }
  }
  return result;
}

function confirmTerminal(change) {
  fs.writeSync(2, "Archive change '" + change + "' and run its archive lifecycle actions? [y/N] ");
  let answer = "";
  const buf = Buffer.alloc(1);
  while (fs.readSync(0, buf, 0, 1, null) === 1) {
    const ch = buf.toString();
    if (ch === "\n") break;
    answer += ch;
  }
  return /^(y|yes)$/i.test(answer.trim());
}

export function runArchive({ repo = process.cwd(), change = "", yes = false, openspecBin = "" } = {}) {
  const root = path.resolve(repo);
  const steps = [];
  let stage = "preflight";
  const fail = (error, extra = {}) => ({ ok: false, change, failedStep: stage, error, steps, ...extra });
  try {
    if (!change || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(change) || change === "archive") {
      return fail("A valid change id is required: openspec-aihero archive --change <id> [--yes]");
    }
    const changeDir = path.join(root, "openspec", "changes", change);
    if (!fs.existsSync(changeDir)) return fail("Change directory not found: " + changeDir);

    const bin = findOpenspec(root, openspecBin);
    const os = (args) => {
      const r = spawnSync(bin, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env });
      if (r.error) return { ok: false, stdout: "", stderr: r.error.message };
      return { ok: r.status === 0, stdout: r.stdout || "", stderr: r.stderr || "" };
    };
    const json = (args) => {
      const r = os(args);
      if (!r.ok) throw new Error((r.stderr + r.stdout).trim() || "openspec " + args.join(" ") + " failed");
      return JSON.parse(r.stdout);
    };

    const apply = json(["instructions", "apply", "--change", change, "--json"]);
    const lifecycle = json(["lifecycle", "actions", "--json"]);
    const preset = apply.preset || apply.schemaName;
    const before = lifecycleActions(lifecycle, preset, "change.archive.before");
    const completed = lifecycleActions(lifecycle, preset, "change.archive.completed");
    for (const a of [...before, ...completed]) {
      if (!actions[a.id]) return fail("Unsupported archive lifecycle action: " + a.id);
    }

    const layout = auditChangeLayout(root, change);
    if (!layout.ok) return fail("Layout check failed for '" + change + "'; nothing was changed. " + layout.errors.join(" "));

    const remaining = apply.progress?.remaining || 0;
    if (remaining > 0 && !yes) {
      return fail("Change '" + change + "' has " + remaining + " incomplete task(s); nothing was changed.");
    }
    const validation = os(["validate", change, "--type", "change"]);
    if (!validation.ok) return fail((validation.stderr + validation.stdout).trim() || "Change validation failed.");

    let confirmed = yes;
    if (!confirmed) {
      const specDir = path.join(changeDir, "specs");
      const hasSpecs = fs.existsSync(specDir) && fs.readdirSync(specDir).length > 0;
      if (process.stdin.isTTY && process.stderr.isTTY) {
        if (!confirmTerminal(change)) return fail("Archive cancelled; nothing was changed.");
        confirmed = true;
      } else if (hasSpecs) {
        return fail("Archiving this change updates main specs. Rerun with --yes to confirm; nothing was changed.");
      }
    }

    const execute = (list, hook) => {
      for (const a of list) {
        stage = hook + ":" + a.id;
        const r = actions[a.id](root, change);
        steps.push({ step: stage, ok: r.ok, result: r.result, message: r.message || "" });
        if (!r.ok) return r.error || "Lifecycle action failed: " + a.id;
      }
      return null;
    };

    const beforeError = execute(before, "change.archive.before");
    if (beforeError) return fail(beforeError);

    stage = "openspec archive";
    const archived = os(["archive", change, ...(confirmed ? ["--yes"] : [])]);
    let archiveOk = archived.ok && !fs.existsSync(changeDir);
    steps.push({ step: stage, ok: archiveOk, message: archived.stdout.trim() });
    if (!archiveOk) {
      return fail((archived.stderr + archived.stdout).trim() || "OpenSpec did not archive the change.");
    }

    const completedError = execute(completed, "change.archive.completed");
    if (completedError) return fail(completedError, { archived: true });
    return { ok: true, change, archived: true, steps };
  } catch (err) {
    return fail(err.message);
  }
}
