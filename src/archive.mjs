import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { resolveCommand, spawnOptions } from "./platform.mjs";
import { PACKAGE_ROOT } from "./paths.mjs";
import { promoteOnArchive } from "./archive-promote.mjs";
import { auditChangeLayout } from "./check-layout.mjs";
import { checkSpecCoverage } from "./check-spec-coverage.mjs";
import { checkGlossaryDelta } from "./glossary-delta.mjs";
import { checkPurposeLength } from "./check-purpose.mjs";
import { explainMetadataError } from "./metadata-error.mjs";
import { retroReminder } from "./retro-reminder.mjs";
import { checkAutoArchive, changeSetProgress, checkArchiveOrder } from "./changeset.mjs";


function snapshotTree(dir, snap) {
  if (!fs.existsSync(dir)) {
    snap.set(dir, null);
    return;
  }
  snap.set(dir, "dir");
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) snapshotTree(full, snap);
    else snap.set(full, fs.readFileSync(full));
  }
}

function snapshotPromotion(root, changeDir) {
  const snap = new Map();
  snapshotTree(path.join(changeDir, "adrs"), snap);
  snapshotTree(path.join(root, "docs", "adr"), snap);
  const glossary = path.join(root, "GLOSSARY.md");
  if (fs.existsSync(glossary) && fs.statSync(glossary).isDirectory()) snapshotTree(glossary, snap);
  else snap.set(glossary, fs.existsSync(glossary) ? fs.readFileSync(glossary) : null);
  return snap;
}

function restorePromotion(snap) {
  const dirs = [...snap.keys()].filter((p) => snap.get(p) === "dir" || (snap.get(p) === null && fs.existsSync(p) && fs.statSync(p).isDirectory())).sort((a, b) => b.length - a.length);
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (!snap.has(full)) fs.rmSync(full, { recursive: true, force: true });
    }
  }
  for (const [p, value] of snap) {
    if (value === null) {
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
    } else if (value === "dir") {
      fs.mkdirSync(p, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, value);
    }
  }
}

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
    return { ok: true, result, message: "Promoted " + result.promotedAdrs.length + " ADR(s), skipped " + result.skippedAdrs.length + ", merged " + result.mergedTerms.length + " term(s)." + (result.reminder ? " " + result.reminder : "") };
  },
};

const changeSetArchiveAction = (root) => {
  const result = checkAutoArchive({ repoDir: root });
  if (!result.ok) return { ok: false, error: result.error || "Change-set archive check failed.", result };
  return {
    ok: true,
    result,
    message: result.archived.length
      ? "Archived change set(s): " + result.archived.map((c) => c.slug).join(", ")
      : "",
  };
};

actions["changeset-auto-archive"] = changeSetArchiveAction;
actions["changeset-check-archive"] = changeSetArchiveAction;
actions["changeset-check-archive-order"] = (root, change) => {
  const result = checkArchiveOrder({ repoDir: root, changeId: change });
  if (!result.ok) return { ok: false, error: result.error, result };
  return { ok: true, result, message: result.warning || result.message || "" };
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
  while (true) {
    let n = 0;
    try {
      n = fs.readSync(0, buf, 0, 1, null);
    } catch (err) {
      if (err.code === "EAGAIN") {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
        continue;
      }
      throw err;
    }
    if (n !== 1) break;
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
  let promotionSnapshot = null;
  const fail = (error, extra = {}) => ({ ok: false, change, failedStep: stage, error, steps, ...extra });
  try {
    if (!change || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(change) || change === "archive") {
      return fail("A valid change id is required: openspec-aihero archive --change <id> [--yes]");
    }
    const changeDir = path.join(root, "openspec", "changes", change);
    if (!fs.existsSync(changeDir)) return fail("Change directory not found: " + changeDir);

    const bin = findOpenspec(root, openspecBin);
    const os = (args) => {
      const resolved = resolveCommand(bin);
      const r = spawnSync(resolved.command, [...resolved.prefixArgs, ...args], spawnOptions({ cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env }));
      if (r.error) return { ok: false, stdout: "", stderr: r.error.message };
      const stdout = r.stdout || "";
      const stderr = r.stderr || "";
      if (r.status !== 0) {
        const message = (stderr + stdout).trim();
        const explained = explainMetadataError(changeDir, message);
        if (explained !== message) return { ok: false, stdout: "", stderr: explained };
      }
      return { ok: r.status === 0, stdout, stderr };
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

    const coverage = checkSpecCoverage({ repoDir: root, changeId: change });
    if (!coverage.ok) return fail("Spec coverage check failed for '" + change + "'; nothing was changed. " + coverage.errors.join(" "));

    const glossary = checkGlossaryDelta({ repoDir: root, changeId: change });
    if (!glossary.ok) return fail("Glossary delta check failed for '" + change + "'; nothing was changed. " + glossary.errors.join(" "));

    const purpose = checkPurposeLength({ repoDir: root, changeId: change });
    if (!purpose.ok) return fail("Purpose length check failed for '" + change + "'; nothing was changed. " + purpose.errors.join(" "));

    const retro = retroReminder({ repoDir: root, changeId: change });
    if (retro) steps.push({ step: "preflight", ok: true, warning: true, message: retro });

    const order = checkArchiveOrder({ repoDir: root, changeId: change });
    if (!order.ok) return fail(order.error || "Change-set archive order check failed.");
    let orderConfirmed = false;
    if (order.outOfOrder && order.outOfOrder.length && !yes) {
      const warning = "Warning: " + order.warning;
      if (process.stdin.isTTY && process.stderr.isTTY) {
        process.stderr.write(warning + "\n");
        if (!confirmTerminal(change)) return fail(warning + " Archive cancelled; nothing was changed.");
        orderConfirmed = true;
      } else {
        return fail(warning + " Rerun with --yes to confirm; nothing was changed.");
      }
    }

    const remaining = apply.progress?.remaining || 0;
    if (remaining > 0 && !yes) {
      return fail("Change '" + change + "' has " + remaining + " incomplete task(s); nothing was changed.");
    }
    const validation = os(["validate", change, "--type", "change"]);
    if (!validation.ok) return fail((validation.stderr + validation.stdout).trim() || "Change validation failed.");

    let confirmed = yes || orderConfirmed;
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

    promotionSnapshot = snapshotPromotion(root, changeDir);
    const beforeError = execute(before, "change.archive.before");
    if (beforeError) {
      restorePromotion(promotionSnapshot);
      return fail(beforeError);
    }

    stage = "openspec archive";
    const archived = os(["archive", change, ...(confirmed ? ["--yes"] : [])]);
    let archiveOk = archived.ok && !fs.existsSync(changeDir);
    steps.push({ step: stage, ok: archiveOk, message: archived.stdout.trim() });
    if (!archiveOk) {
      restorePromotion(promotionSnapshot);
      return fail(((archived.stderr + archived.stdout).trim() || "OpenSpec did not archive the change.") + "\nPromoted ADRs and glossary changes were restored.");
    }

    promotionSnapshot = null;
    const completedError = execute(completed, "change.archive.completed");
    if (completedError) return fail(completedError, { archived: true });
    stage = "change-set progress";
    const progress = changeSetProgress({ repoDir: root, changeId: change });
    if (progress) {
      steps.push({ step: stage, ok: true, message: "Change set '" + progress.slug + "': " + progress.message });
    }
    return { ok: true, change, archived: true, steps, ...(progress ? { changeSet: progress } : {}) };
  } catch (err) {
    if (promotionSnapshot) {
      try {
        restorePromotion(promotionSnapshot);
      } catch (restoreErr) {
        return fail(err.message + " Restoration failed: " + restoreErr.message);
      }
      return fail(err.message + "\nPromoted ADRs and glossary changes were restored.");
    }
    return fail(err.message);
  }
}
