import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(__dirname, "..");

export function getHomeDir() {
  return process.env.HOME || process.env.USERPROFILE || os.homedir();
}

export function getDataDir() {
  if (process.env.XDG_DATA_HOME) {
    return path.join(path.resolve(process.env.XDG_DATA_HOME), "openspec-aihero");
  }
  const home = getHomeDir();
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "openspec-aihero");
  }
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    return path.join(localAppData, "openspec-aihero");
  }
  return path.join(home, ".local", "share", "openspec-aihero");
}

export function getManifestPath() {
  return path.join(getDataDir(), "manifest.json");
}

export function getSkillTargets() {
  const home = getHomeDir();
  return [
    { tool: "claude", dir: process.env.OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR || path.join(home, ".claude", "skills") },
    { tool: "cursor", dir: process.env.OPENSPEC_AIHERO_CURSOR_SKILLS_DIR || path.join(home, ".cursor", "skills") },
  ];
}
