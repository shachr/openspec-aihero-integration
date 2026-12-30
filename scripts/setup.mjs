#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");

export const REQUIRED_AIHERO_SKILLS = [
  "grill-with-docs",
  "grilling",
  "to-spec",
  "to-tickets",
  "implement-spec",
  "code-review",
  "tdd",
  "domain-modeling",
];

function parseArgs(argv) {
  const opts = {
    target: process.cwd(),
    link: false,
    force: false,
    installSkills: false,
    skillsDirs: [],
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--target" && argv[i + 1]) opts.target = path.resolve(argv[++i]);
    else if (a === "--skills-dir" && argv[i + 1]) opts.skillsDirs.push(path.resolve(argv[++i]));
    else if (a === "--link") opts.link = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--install-skills") opts.installSkills = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--help" || a === "-h") {
      console.log("Usage: setup.mjs [--target <dir>] [--skills-dir <dir>] [--link] [--force] [--json]");
      process.exit(0);
    }
  }
  return opts;
}

function findInstalledSkills(target, extraDirs) {
  const home = os.homedir();
  const candidates = [
    ...extraDirs,
    path.join(target, ".claude", "skills"),
    path.join(target, ".cursor", "skills"),
    path.join(target, ".agents", "skills"),
    path.join(home, ".claude", "skills"),
    path.join(home, ".cursor", "skills"),
    path.join(home, ".agents", "skills"),
  ];
  const found = new Map();
  for (const dir of candidates) {
    if (!fs.existsSync(dir)) continue;
    for (const skill of REQUIRED_AIHERO_SKILLS) {
      if (found.has(skill)) continue;
      const direct = path.join(dir, skill, "SKILL.md");
      const eng = path.join(dir, "engineering", skill, "SKILL.md");
      if (fs.existsSync(direct)) found.set(skill, direct);
      else if (fs.existsSync(eng)) found.set(skill, eng);
    }
  }
  return found;
}

function copyDirRecursive(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

export function runSetup(opts) {
  const errors = [];
  const actions = [];
  const target = path.resolve(opts.target);

  if (!fs.existsSync(target)) {
    return { ok: false, errors: ["Target directory does not exist: " + target], actions };
  }

  // 0. Optionally install unchanged vendored AI Hero skills for Claude Code & Cursor
  if (opts.installSkills) {
    const vendorDir = path.join(PACKAGE_ROOT, "vendor", "mattpocock-skills");
    if (fs.existsSync(vendorDir)) {
      for (const toolDir of [path.join(target, ".claude", "skills"), path.join(target, ".cursor", "skills")]) {
        fs.mkdirSync(toolDir, { recursive: true });
        for (const skill of REQUIRED_AIHERO_SKILLS) {
          const src = path.join(vendorDir, skill);
          if (fs.existsSync(src)) {
            copyDirRecursive(src, path.join(toolDir, skill));
          }
        }
      }
      actions.push("Installed unchanged vendored AI Hero skills into .claude/skills and .cursor/skills");
    }
  }

  // 1. Verify required AI Hero skills
  const foundSkills = findInstalledSkills(target, opts.skillsDirs || []);
  const missingSkills = REQUIRED_AIHERO_SKILLS.filter((s) => !foundSkills.has(s));
  if (missingSkills.length > 0) {
    errors.push(
      "Missing required AI Hero skills: " + missingSkills.join(", ") + ". " +
      "Install from https://github.com/mattpocock/skills (skills/engineering/) into .claude/skills, .cursor/skills, or ~/.agents/skills, or pass --skills-dir <path>."
    );
  } else {
    actions.push("Verified " + REQUIRED_AIHERO_SKILLS.length + " AI Hero skills");
  }

  // 2. Check existing docs/agents/issue-tracker.md for incompatible override
  const trackerPath = path.join(target, "docs", "agents", "issue-tracker.md");
  const trackerTemplate = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "issue-tracker.md"), "utf8");
  if (fs.existsSync(trackerPath) && !opts.force) {
    const existing = fs.readFileSync(trackerPath, "utf8");
    const pointsToChanges = existing.includes("openspec/changes/");
    const usesGh = /\bgh issue create\b/i.test(existing) && !/do not run\b.*\bgh issue create/i.test(existing);
    const usesScratch = /\.scratch\//.test(existing) && !/never write to.*\.scratch\//i.test(existing);
    if (!pointsToChanges || usesGh || usesScratch) {
      errors.push(
        "Required setting overridden: " + trackerPath + " does not enforce the local markdown tracker under openspec/changes/<id>/. Re-run with --force to overwrite."
      );
    }
  }

  // 3. Check existing openspec/config.yaml for incompatible schema override
  const configPath = path.join(target, "openspec", "config.yaml");
  const configTemplate = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "config.yaml"), "utf8");
  if (fs.existsSync(configPath) && !opts.force) {
    const existingCfg = fs.readFileSync(configPath, "utf8");
    const m = existingCfg.match(/^schema:\s*([^\s#]+)/m);
    if (m && m[1] !== "aihero" && m[1] !== "spec-driven") {
      errors.push(
        "Required setting overridden: " + configPath + " sets schema: " + m[1] + " instead of aihero. Re-run with --force to overwrite."
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, actions };
  }

  // 4. Write docs/agents/issue-tracker.md and docs/agents/domain.md
  fs.mkdirSync(path.dirname(trackerPath), { recursive: true });
  fs.writeFileSync(trackerPath, trackerTemplate, "utf8");
  actions.push("Wrote " + path.relative(target, trackerPath));

  const domainPath = path.join(target, "docs", "agents", "domain.md");
  const domainTemplate = fs.readFileSync(path.join(PACKAGE_ROOT, "templates", "domain.md"), "utf8");
  fs.writeFileSync(domainPath, domainTemplate, "utf8");
  actions.push("Wrote " + path.relative(target, domainPath));

  // 5. Copy or symlink shared OpenSpec schemas
  const srcSchemasDir = path.join(PACKAGE_ROOT, "schemas");
  const dstSchemasDir = path.join(target, "openspec", "schemas");
  fs.mkdirSync(dstSchemasDir, { recursive: true });
  if (fs.existsSync(srcSchemasDir)) {
    for (const entry of fs.readdirSync(srcSchemasDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const src = path.join(srcSchemasDir, entry.name);
      const dst = path.join(dstSchemasDir, entry.name);
      if (fs.existsSync(dst) || fs.lstatSync(dst, { throwIfNoEntry: false })) {
        fs.rmSync(dst, { recursive: true, force: true });
      }
      if (opts.link) {
        fs.symlinkSync(src, dst, "dir");
        actions.push("Linked schema " + entry.name + " -> " + dst);
      } else {
        copyDirRecursive(src, dst);
        actions.push("Copied schema " + entry.name + " -> " + dst);
      }
    }
  }

  // 6. Write openspec/config.yaml
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, configTemplate, "utf8");
  actions.push("Wrote " + path.relative(target, configPath));

  // 7. Copy helper scripts into target if target != PACKAGE_ROOT
  if (target !== PACKAGE_ROOT) {
    const dstScriptsDir = path.join(target, "scripts", "openspec-aihero");
    fs.mkdirSync(dstScriptsDir, { recursive: true });
    for (const entry of fs.readdirSync(path.join(PACKAGE_ROOT, "scripts"), { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".mjs")) {
        fs.copyFileSync(
          path.join(PACKAGE_ROOT, "scripts", entry.name),
          path.join(dstScriptsDir, entry.name)
        );
      }
    }
    actions.push("Installed integration scripts into scripts/openspec-aihero/");
  }

  return { ok: true, errors: [], actions };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const result = runSetup(opts);
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log("OpenSpec + AI Hero setup complete:");
    for (const a of result.actions) console.log("  - " + a);
  } else {
    console.error("OpenSpec + AI Hero setup failed:");
    for (const e of result.errors) console.error("  ERROR: " + e);
  }
  process.exit(result.ok ? 0 : 1);
}
