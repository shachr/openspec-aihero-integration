import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PACKAGE_ROOT } from "./paths.mjs";
import { resolveCommand, spawnOptions } from "./platform.mjs";

export const SETUP_WORKFLOWS = ["propose", "explore", "apply", "update", "sync", "archive", "verify"];
const CORE_WORKFLOWS = ["propose", "explore", "apply", "update", "sync", "archive"];

function findOpenspec(root, explicit) {
  if (explicit) return explicit;
  for (const dir of [root, PACKAGE_ROOT]) {
    const candidate = path.join(dir, "node_modules", ".bin", "openspec");
    if (fs.existsSync(candidate)) return candidate;
  }
  return "openspec";
}

function safeSetupError(message) {
  return message.replace(/,?\s*or reset it with .*?config reset --all.*?(\.(?=\s|$)|$)/gim, ".");
}

export function enableMissingWorkflows({ repoDir, openspecBin = "" } = {}) {
  const root = path.resolve(repoDir);
  const bin = findOpenspec(root, openspecBin);
  const os = (args) => {
    const resolved = resolveCommand(bin);
    const r = spawnSync(resolved.command, [...resolved.prefixArgs, ...args], spawnOptions({ cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: process.env }));
    if (r.error) return { ok: false, stdout: "", stderr: r.error.message };
    return { ok: r.status === 0, stdout: r.stdout || "", stderr: r.stderr || "" };
  };
  const listed = os(["config", "list", "--json"]);
  if (!listed.ok) return { ok: false, changed: [], messages: [], error: "Could not read OpenSpec workflow settings: " + (listed.stderr + listed.stdout).trim() };
  let config;
  try { config = JSON.parse(listed.stdout); } catch { return { ok: false, changed: [], messages: [], error: "Could not parse OpenSpec workflow settings." }; }
  if (!config || typeof config !== "object" || Array.isArray(config) ||
      (config.workflows !== undefined && (!Array.isArray(config.workflows) || !config.workflows.every((w) => typeof w === "string")))) {
    return { ok: false, changed: [], messages: [], error: "Could not read OpenSpec workflow settings: workflows must be a list of names. Edit the OpenSpec configuration and rerun openspec-aihero setup." };
  }
  const profile = config.profile || "core";
  const current = Array.isArray(config.workflows) ? config.workflows.map(String) : profile === "custom" ? [] : [...CORE_WORKFLOWS];
  const missing = SETUP_WORKFLOWS.filter((w) => !current.includes(w));
  const next = [...current, ...missing];
  const messages = [];
  if (!missing.length && profile === "custom") {
    return { ok: true, changed: [], messages: ["OpenSpec workflows unchanged: " + current.join(", ") + " (profile custom)"] };
  }
  if (missing.length) {
    const set = os(["config", "set", "workflows", JSON.stringify(next)]);
    if (!set.ok) return { ok: false, changed: [], messages, error: "Could not set OpenSpec workflows: " + safeSetupError((set.stderr + set.stdout).trim()) };
    messages.push("Added missing OpenSpec workflows: " + missing.join(", "));
  }
  const kept = current.filter((w) => !SETUP_WORKFLOWS.includes(w));
  messages.push("Kept existing OpenSpec workflows: " + current.join(", ") + (kept.length ? " (including user workflows " + kept.join(", ") + ")" : ""));
  if (profile !== "custom") {
    const set = os(["config", "set", "profile", "custom"]);
    if (!set.ok) return { ok: false, changed: missing, messages, error: "Could not set OpenSpec profile: " + safeSetupError((set.stderr + set.stdout).trim()) };
    messages.push("Set OpenSpec profile: " + profile + " -> custom");
  }
  const updated = os(["update"]);
  if (!updated.ok) return { ok: false, changed: missing, messages, error: "openspec update failed: " + (updated.stderr + updated.stdout).trim() };
  messages.push("Ran openspec update; workflows are now: " + next.join(", "));
  return { ok: true, changed: missing, messages };
}
