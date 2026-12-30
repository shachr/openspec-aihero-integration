import fs from "node:fs";
import path from "node:path";

export function toPosixPath(value) {
  return String(value).replace(/\\/g, "/");
}

function openspecJsFrom(dir) {
  const candidates = [
    path.join(dir, "node_modules", "@fission-ai", "openspec", "bin", "openspec.js"),
    path.join(dir, "..", "@fission-ai", "openspec", "bin", "openspec.js"),
    path.join(dir, "..", "openspec", "bin", "openspec.js"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

export function resolveCommand(command, platform = process.platform, env = process.env) {
  if (platform !== "win32") return { command, prefixArgs: [] };
  const base = path.win32.basename(command).replace(/\.(cmd|exe|bat)$/i, "").toLowerCase();
  if (base !== "openspec" && base !== "npm") return { command, prefixArgs: [] };
  if (base === "npm") {
    const npmCli = path.win32.join(path.win32.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
    if (fs.existsSync(npmCli)) return { command: process.execPath, prefixArgs: [npmCli] };
    return { command, prefixArgs: [] };
  }
  if (command.toLowerCase().endsWith(".js") && fs.existsSync(command)) {
    return { command: process.execPath, prefixArgs: [command] };
  }
  const dirs = [];
  if (path.win32.isAbsolute(command) || command.includes("\\") || command.includes("/")) {
    dirs.push(path.win32.dirname(command));
  } else {
    for (const dir of String(env.PATH || env.Path || "").split(path.win32.delimiter)) {
      if (dir) dirs.push(dir);
    }
  }
  for (const dir of dirs) {
    const js = openspecJsFrom(dir);
    if (js) return { command: process.execPath, prefixArgs: [js] };
  }
  return { command, prefixArgs: [] };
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
