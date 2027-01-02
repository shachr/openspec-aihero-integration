import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { PACKAGE_ROOT, getSkillTargets } from "./paths.mjs";
import { getCliVersion, readManifest, sha256File } from "./installer.mjs";
import { PINNED_UPSTREAM_COMMIT } from "./upstream-pin.mjs";
import { resolveCommand, spawnOptions } from "./platform.mjs";
import { checkTrackerConfig, checkAgentPointers } from "./doctor-repo.mjs";
import { checkOpenSpecWorkflows } from "./verify-workflow.mjs";

export function compareSemver(a, b) {
  const pa = a.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

function findOpenspecVersion(repoDir, explicitBin) {
  const candidates = [
    explicitBin,
    path.join(repoDir, "node_modules", ".bin", "openspec"),
    path.join(PACKAGE_ROOT, "node_modules", ".bin", "openspec"),
    "openspec",
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      const resolved = resolveCommand(bin);
      const out = execFileSync(resolved.command, [...resolved.prefixArgs, "--version"], spawnOptions({ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })).trim();
      const m = out.match(/(\d+\.\d+\.\d+)/);
      if (m) return { bin, version: m[1] };
    } catch {
      // try next candidate
    }
  }
  return null;
}


function sha256Text(text) {
  return crypto.createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
}

function extractInstruction(schemaText, artifact) {
  const re = new RegExp("^  - id: " + artifact + "\\n(?:.*\\n)*?    instruction: \\|\\n", "m");
  const m = schemaText.match(re);
  if (!m) return null;
  const lines = [];
  for (const line of schemaText.slice(m.index + m[0].length).split("\n")) {
    if (line === "") { lines.push(""); continue; }
    if (!line.startsWith("      ")) break;
    lines.push(line.slice(6));
  }
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n") + "\n";
}

function isOpenspecPackage(dir) {
  const pkgPath = path.join(dir, "package.json");
  if (!fs.existsSync(pkgPath)) return false;
  try {
    return JSON.parse(fs.readFileSync(pkgPath, "utf8")).name === "@fission-ai/openspec";
  } catch {
    return false;
  }
}

function packageRootOf(file) {
  let current;
  try {
    current = path.dirname(fs.realpathSync(file));
  } catch {
    return null;
  }
  for (let i = 0; i < 8; i++) {
    if (isOpenspecPackage(current)) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

function findOnPath(name) {
  const exts = process.platform === "win32" ? ["", ".cmd", ".exe", ".bat", ".ps1"] : [""];
  for (const dir of String(process.env.PATH || process.env.Path || "").split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const candidate = path.join(dir, name + ext);
      try {
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // keep looking
      }
    }
  }
  return null;
}

function packageRootFromShim(shim) {
  // npm's Windows shims are text files that name the target script.
  let text = "";
  try { text = fs.readFileSync(shim, "utf8"); } catch { return null; }
  if (text.includes("\0")) return null;
  const m = text.match(/([^"'\s]*@fission-ai[\\/]openspec[\\/]bin[\\/]openspec\.js)/i);
  if (!m) return null;
  const target = path.resolve(path.dirname(shim), m[1].replace(/%~dp0%?[\\/]?/i, "").replace(/\$basedir[\\/]?/i, ""));
  return fs.existsSync(target) ? packageRootOf(target) : null;
}

// Resolve the OpenSpec package the way a user's shell does: the openspec on PATH
// (or an explicit --openspec-bin), then its package root; fall back to the global npm root.
export function findInstalledOpenspecPackage(explicitBin = "") {
  const bin = explicitBin || findOnPath("openspec");
  if (bin) {
    const root = packageRootOf(bin) || packageRootFromShim(bin);
    if (root) return { root, via: explicitBin ? "--openspec-bin" : "PATH" };
  }
  try {
    const resolved = resolveCommand("npm");
    const globalRoot = execFileSync(resolved.command, [...resolved.prefixArgs, "root", "-g"], spawnOptions({ encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).trim();
    const candidate = path.join(globalRoot, "@fission-ai", "openspec");
    if (globalRoot && isOpenspecPackage(candidate)) return { root: candidate, via: "npm root -g" };
  } catch {
    // npm unavailable
  }
  return null;
}

function checkVanillaDrift(explicitBin = "") {
  const manifestPath = path.join(PACKAGE_ROOT, "schemas", "vanilla-source.json");
  if (!fs.existsSync(manifestPath)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const found = findInstalledOpenspecPackage(explicitBin);
  if (!found) {
    return {
      name: "vanilla-drift",
      passed: true,
      warning: true,
      detail: "OpenSpec package not found: no openspec on PATH resolved to @fission-ai/openspec and the global npm root has no @fission-ai/openspec; could not check vanilla drift",
      fix: "Install @fission-ai/openspec (npm i -g @fission-ai/openspec) so it is on PATH, then rerun doctor",
    };
  }
  const vanillaDir = found.root;
  const drifted = [];
  const pkgPath = path.join(vanillaDir, "package.json");
  const installedVersion = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, "utf8")).version : "unknown";
  for (const [rel, expectedHash] of Object.entries(manifest.files || {})) {
    const abs = path.join(vanillaDir, rel);
    if (!fs.existsSync(abs)) {
      drifted.push("missing " + rel);
      continue;
    }
    const actual = sha256Text(fs.readFileSync(abs, "utf8"));
    if (actual !== expectedHash) drifted.push(rel);
  }
  const schemaPath = path.join(vanillaDir, "schemas", "spec-driven", "schema.yaml");
  if (fs.existsSync(schemaPath)) {
    const schemaText = fs.readFileSync(schemaPath, "utf8").replace(/\r\n/g, "\n");
    for (const [artifact, expectedHash] of Object.entries(manifest.instructions || {})) {
      const text = extractInstruction(schemaText, artifact);
      if (text === null || sha256Text(text) !== expectedHash) drifted.push("instruction:" + artifact);
    }
  }
  if (drifted.length > 0) {
    return {
      name: "vanilla-drift",
      passed: true,
      warning: true,
      detail: `Installed OpenSpec v${installedVersion} vanilla text differs from schemas/vanilla-source.json (recorded v${manifest.openspecVersion}): ${drifted.join(", ")}`,
      fix: "Review the upstream OpenSpec changes, update our verbatim vanilla copies, and refresh schemas/vanilla-source.json",
    };
  }
  return {
    name: "vanilla-drift",
    passed: true,
    detail: `Installed OpenSpec v${installedVersion} vanilla files match schemas/vanilla-source.json`,
  };
}

export function runDoctor({ repoDir = process.cwd(), openspecBin = "", global = false } = {}) {
  const checks = [];
  const cliVersion = getCliVersion();
  checks.push({
    name: "cli-version",
    passed: true,
    detail: `openspec-aihero v${cliVersion}`,
  });

  // 1. OpenSpec >= 2.5.0
  const osInfo = findOpenspecVersion(path.resolve(repoDir), openspecBin);
  if (!osInfo) {
    checks.push({
      name: "openspec-cli",
      passed: false,
      detail: "OpenSpec CLI not found",
      fix: "Install @fission-ai/openspec >= 2.5.0 (npm i -g @fission-ai/openspec or npm i -D @fission-ai/openspec)",
    });
  } else if (compareSemver(osInfo.version, "2.5.0") < 0) {
    checks.push({
      name: "openspec-cli",
      passed: false,
      detail: `OpenSpec v${osInfo.version} is below minimum 2.5.0 (${osInfo.bin})`,
      fix: "Upgrade @fission-ai/openspec to >= 2.5.0",
    });
  } else {
    checks.push({
      name: "openspec-cli",
      passed: true,
      detail: `OpenSpec v${osInfo.version} (${osInfo.bin})`,
    });
  }

  // 2. Global AI Hero skills installed & byte-identical to pinned upstream MANIFEST.json
  const vendorManifest = JSON.parse(
    fs.readFileSync(path.join(PACKAGE_ROOT, "vendor", "mattpocock-skills", "MANIFEST.json"), "utf8")
  );
  if (vendorManifest.commit !== PINNED_UPSTREAM_COMMIT) {
    checks.push({
      name: "upstream-pin",
      passed: false,
      detail: "Vendor manifest commit " + vendorManifest.commit + " differs from pinned commit " + PINNED_UPSTREAM_COMMIT,
      fix: "Reinstall openspec-aihero, or run 'npm run vendor:bump -- <sha>' in the integration repository",
    });
  }
  const manifest = readManifest();
  const targets = getSkillTargets();
  const driftIssues = [];
  let checkedCount = 0;

  for (const target of targets) {
    for (const [relPath, info] of Object.entries(vendorManifest.files)) {
      const installedPath = path.join(target.dir, relPath);
      if (!fs.existsSync(installedPath)) {
        driftIssues.push(`Missing ${target.tool} skill file: ${relPath}`);
      } else {
        checkedCount++;
        const actualHash = sha256File(installedPath);
        if (actualHash !== info.sha256) {
          driftIssues.push(
            `Skill drift in ${target.tool}/${relPath}: expected ${info.sha256.slice(0, 12)} (upstream ${vendorManifest.commit.slice(0, 7)}), got ${actualHash.slice(0, 12)}`
          );
        }
      }
    }
  }

  if (driftIssues.length > 0) {
    checks.push({
      name: "global-skills-integrity",
      passed: false,
      detail: driftIssues.slice(0, 5).join("; ") + (driftIssues.length > 5 ? ` (+${driftIssues.length - 5} more)` : ""),
      fix: manifest
        ? (driftIssues.some((issue) => issue.startsWith("Skill drift"))
          ? "Back up any local edits to the changed skill files, then run 'openspec-aihero update' to restore pinned upstream skills"
          : "Run 'openspec-aihero update' to restore missing pinned upstream skills")
        : "Run 'openspec-aihero install' to install pinned AI Hero skills globally",
    });
  } else {
    checks.push({
      name: "global-skills-integrity",
      passed: true,
      detail: `${checkedCount} installed AI Hero skill files are byte-identical to mattpocock/skills@${vendorManifest.commit.slice(0, 7)}`,
    });
  }

  // 3. Repo check (when inside a repo with openspec/config.yaml)
  const cfgPath = path.join(path.resolve(repoDir), "openspec", "config.yaml");
  if (!global && fs.existsSync(cfgPath)) {
    const raw = fs.readFileSync(cfgPath, "utf8");
    const hasPresets = /^presets:/m.test(raw) && /aihero/.test(raw);
    if (!hasPresets) {
      checks.push({
        name: "repo-preset-link",
        passed: false,
        detail: `${cfgPath} does not link the 'aihero' preset; run 'openspec-aihero setup' first`,
        fix: "Run 'openspec-aihero setup' first: openspec-aihero setup --target . --sha <40-char-commit-sha> (or --path <dir>) to link the aihero preset in openspec/config.yaml",
      });
    } else {
      checks.push({
        name: "repo-preset-link",
        passed: true,
        detail: "Repo links the 'aihero' preset in openspec/config.yaml",
      });

      // Check minimum CLI version comment/metadata if present in config or preset
      const minMatch = raw.match(/min-cli-version:\s*([0-9]+\.[0-9]+\.[0-9]+)/i);
      const minRequired = minMatch ? minMatch[1] : "0.1.0";
      if (compareSemver(cliVersion, minRequired) < 0) {
        checks.push({
          name: "min-cli-version",
          passed: false,
          detail: `Installed CLI v${cliVersion} is below repo requirement v${minRequired}`,
          fix: `Upgrade openspec-aihero CLI to >= v${minRequired} via npm i -g github:shachr/openspec-aihero-integration#<tag>`,
        });
      } else {
        checks.push({
          name: "min-cli-version",
          passed: true,
          detail: `CLI v${cliVersion} satisfies required >= v${minRequired}`,
        });
      }
    }
  }

  const resolvedRepo = path.resolve(repoDir);
  if (!global && fs.existsSync(path.join(resolvedRepo, "openspec"))) {
    checks.push(checkTrackerConfig(resolvedRepo));
    checks.push(checkAgentPointers(resolvedRepo));
  }

  if (global) {
    checks.push(...checkOpenSpecWorkflows(resolvedRepo, { global: true, openspecBin }));
  } else if (fs.existsSync(path.join(resolvedRepo, "openspec")) || fs.existsSync(path.join(resolvedRepo, ".git"))) {
    checks.push(...checkOpenSpecWorkflows(resolvedRepo, { openspecBin }));
  }

  const vanillaCheck = checkVanillaDrift(openspecBin);
  if (vanillaCheck) checks.push(vanillaCheck);

  const ok = checks.every((c) => c.passed);
  return { ok, cliVersion, checks };
}
