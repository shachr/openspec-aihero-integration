import fs from "node:fs";
import path from "node:path";

export function toPosixPath(value) {
  return String(value).replace(/\\/g, "/");
}

export function resolveCommand(command, platform = process.platform) {
  if (platform !== "win32") return { command, prefixArgs: [] };
  const base = path.win32.basename(command).replace(/\.(cmd|exe|bat)$/i, "").toLowerCase();
  if (base !== "openspec" && base !== "npm") return { command, prefixArgs: [] };
  const candidates = [];
  if (path.win32.isAbsolute(command) || command.includes("\\") || command.includes("/")) {
    const dir = path.win32.dirname(command);
    candidates.push(path.win32.join(dir, "..", "@fission-ai", "openspec", "bin", "openspec.js"));
    candidates.push(path.win32.join(dir, "node_modules", "@fission-ai", "openspec", "bin", "openspec.js"));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return { command: process.execPath, prefixArgs: [candidate] };
  }
  const cmd = command.toLowerCase().endsWith(".cmd") ? command : command + ".cmd";
  return { command: cmd, prefixArgs: [], windowsCmd: true };
}

export function spawnOptions(extra = {}) {
  return { ...extra, shell: false };
}

export function workflowsFixCommand(platform = process.platform) {
  const json = '["propose","explore","apply","update","sync","archive","verify"]';
  if (platform === "win32") {
    return "openspec config set workflows '" + json + "'; openspec config set profile custom; openspec update";
  }
  return "openspec config set workflows '" + json + "' && openspec config set profile custom && openspec update";
}
