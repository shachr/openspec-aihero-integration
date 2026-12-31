import fs from "node:fs";
import path from "node:path";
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

  const ok = checks.every((c) => c.passed);
  return { ok, cliVersion, checks };
}
