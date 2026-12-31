import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(__dirname, "..");

export function getHomeDir(platform = process.platform, env = process.env) {
  if (platform === "win32") return env.USERPROFILE || env.HOME || os.homedir();
  return env.HOME || env.USERPROFILE || os.homedir();
}

export function getDataDir(platform = process.platform, env = process.env) {
  const home = getHomeDir(platform, env);
  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA || path.win32.join(home, "AppData", "Local");
    return path.join(localAppData, "openspec-aihero");
  }
  if (env.XDG_DATA_HOME) {
    return path.join(path.resolve(env.XDG_DATA_HOME), "openspec-aihero");
  }
  if (platform === "darwin") {
    return path.join(home, "Library", "Application Support", "openspec-aihero");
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
