import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PACKAGE_ROOT, getManifestPath, getSkillTargets } from "./paths.mjs";

export function getCliVersion() {
  const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8"));
  return pkg.version;
}

export function normalizeNewlines(buf) {
  const raw = Buffer.from(buf);
  const text = raw.toString("utf8");
  if (!Buffer.from(text, "utf8").equals(raw)) return raw;
  return Buffer.from(text.replace(/\r\n/g, "\n"), "utf8");
}

export function sha256File(filePath) {
  return crypto.createHash("sha256").update(normalizeNewlines(fs.readFileSync(filePath))).digest("hex");
}

function walkFiles(dir, base = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, base));
    else if (entry.isFile()) out.push({ full, rel: path.relative(base, full).replace(/\\/g, "/") });
  }
  return out;
}

export function collectBundledSkills() {
  const skills = [];
  // 1. Pinned unchanged upstream AI Hero skills
  const vendorDir = path.join(PACKAGE_ROOT, "vendor", "mattpocock-skills");
  if (fs.existsSync(vendorDir)) {
    for (const entry of fs.readdirSync(vendorDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      skills.push({ name: entry.name, source: "vendor", srcDir: path.join(vendorDir, entry.name) });
    }
  }
  // 2. Integration's own skills (e.g. openspec-aihero-setup once present)
  const ownSkillsDir = path.join(PACKAGE_ROOT, "skills");
  if (fs.existsSync(ownSkillsDir)) {
    for (const entry of fs.readdirSync(ownSkillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      skills.push({ name: entry.name, source: "integration", srcDir: path.join(ownSkillsDir, entry.name) });
    }
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

export function readManifest() {
  const p = getManifestPath();
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function writeManifest(manifest) {
  const p = getManifestPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return p;
}

export function runInstall({ force = false } = {}) {
  const existing = readManifest();
  const ownedSet = new Set(Object.keys(existing?.files || {}));
  const skills = collectBundledSkills();
  const targets = getSkillTargets();
  const conflicts = [];

  // Check for clobbering unowned same-named skills before writing anything
  if (!force) {
    for (const target of targets) {
      for (const skill of skills) {
        const dstSkillDir = path.join(target.dir, skill.name);
        if (!fs.existsSync(dstSkillDir)) continue;
        const existingFiles = walkFiles(dstSkillDir);
        const hasUnowned = existingFiles.some((f) => !ownedSet.has(path.resolve(f.full)));
        if (hasUnowned) {
          conflicts.push(`${target.tool}: ${dstSkillDir} already exists and was not installed by openspec-aihero`);
        }
      }
    }
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      errors: [
        "Refusing to clobber existing unowned skill(s). Back up or move the listed skills, then run openspec-aihero install again:",
        ...conflicts,
      ],
    };
  }

  const installedFiles = {};
  const installedSkills = [];

  for (const target of targets) {
    fs.mkdirSync(target.dir, { recursive: true });
    for (const skill of skills) {
      const srcFiles = walkFiles(skill.srcDir);
      for (const f of srcFiles) {
        const dst = path.resolve(path.join(target.dir, skill.name, f.rel));
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(f.full, dst);
        installedFiles[dst] = {
          skill: skill.name,
          source: skill.source,
          tool: target.tool,
          sha256: sha256File(dst),
        };
      }
      installedSkills.push(`${target.tool}:${skill.name}`);
    }
  }

  const vendorManifest = JSON.parse(
    fs.readFileSync(path.join(PACKAGE_ROOT, "vendor", "mattpocock-skills", "MANIFEST.json"), "utf8")
  );
  const manifest = {
    version: getCliVersion(),
    upstreamCommit: vendorManifest.commit,
    installedAt: new Date().toISOString(),
    files: installedFiles,
  };
  const manifestPath = writeManifest(manifest);

  return {
    ok: true,
    version: manifest.version,
    manifestPath,
    skillsCount: skills.length,
    filesCount: Object.keys(installedFiles).length,
    installedSkills,
  };
}

export function runUpdate() {
  const existing = readManifest();
  if (!existing) {
    return {
      ok: false,
      errors: ["No openspec-aihero installation manifest found. Run 'openspec-aihero install' first."],
    };
  }

  const ownedFiles = existing.files || {};
  const skills = collectBundledSkills();
  const targets = getSkillTargets();
  const nextFiles = {};
  const added = [];
  const updated = [];
  const unchanged = [];
  const skippedUnowned = [];
  const removed = [];

  for (const target of targets) {
    fs.mkdirSync(target.dir, { recursive: true });
    for (const skill of skills) {
      const srcFiles = walkFiles(skill.srcDir);
      for (const f of srcFiles) {
        const dst = path.resolve(path.join(target.dir, skill.name, f.rel));
        const srcHash = sha256File(f.full);
        const isOwned = Boolean(ownedFiles[dst]);
        if (fs.existsSync(dst) && !isOwned) {
          skippedUnowned.push(dst);
          continue;
        }
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        if (!fs.existsSync(dst)) {
          fs.copyFileSync(f.full, dst);
          added.push(dst);
        } else {
          const curHash = sha256File(dst);
          if (curHash !== srcHash) {
            fs.copyFileSync(f.full, dst);
            updated.push(dst);
          } else {
            unchanged.push(dst);
          }
        }
        nextFiles[dst] = {
          skill: skill.name,
          source: skill.source,
          tool: target.tool,
          sha256: srcHash,
        };
      }
    }
  }

  // Remove previously owned files that are no longer in the bundle
  for (const oldPath of Object.keys(ownedFiles)) {
    if (!nextFiles[oldPath]) {
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
        pruneEmptyParents(path.dirname(oldPath), targets.map((t) => path.resolve(t.dir)));
      }
      removed.push(oldPath);
    }
  }

  const vendorManifest = JSON.parse(
    fs.readFileSync(path.join(PACKAGE_ROOT, "vendor", "mattpocock-skills", "MANIFEST.json"), "utf8")
  );
  const manifest = {
    version: getCliVersion(),
    upstreamCommit: vendorManifest.commit,
    installedAt: existing.installedAt,
    updatedAt: new Date().toISOString(),
    files: nextFiles,
  };
  const manifestPath = writeManifest(manifest);

  return {
    ok: true,
    previousVersion: existing.version,
    version: manifest.version,
    manifestPath,
    added,
    updated,
    unchanged,
    removed,
    skippedUnowned,
  };
}

function pruneEmptyParents(dir, stopDirs) {
  let cur = path.resolve(dir);
  const stops = new Set(stopDirs.map((d) => path.resolve(d)));
  while (!stops.has(cur) && cur !== path.dirname(cur)) {
    if (!fs.existsSync(cur)) break;
    if (fs.readdirSync(cur).length > 0) break;
    fs.rmdirSync(cur);
    cur = path.dirname(cur);
  }
}

export function runUninstall() {
  const existing = readManifest();
  if (!existing) {
    return {
      ok: true,
      removedCount: 0,
      message: "Nothing to uninstall (no manifest found).",
    };
  }

  const targets = getSkillTargets().map((t) => path.resolve(t.dir));
  const removed = [];
  for (const filePath of Object.keys(existing.files || {})) {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      removed.push(filePath);
      pruneEmptyParents(path.dirname(filePath), targets);
    }
  }

  const manifestPath = getManifestPath();
  if (fs.existsSync(manifestPath)) {
    fs.unlinkSync(manifestPath);
  }

  return {
    ok: true,
    removedCount: removed.length,
    removed,
    manifestPath,
  };
}
