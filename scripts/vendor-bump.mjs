#!/usr/bin/env node
// Maintainer script: re-vendor unchanged AI Hero skills from mattpocock/skills.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  return "Usage: npm run vendor:bump -- <mattpocock/skills full commit sha> [--source <git-url-or-path>]\n" +
    "       npm run vendor:bump -- --check [--source <git-url-or-path>]   (verify current vendored files against the pinned upstream commit)";
}

function sha256(buf) {
  const raw = Buffer.from(buf);
  const text = raw.toString("utf8");
  const normalized = Buffer.from(text, "utf8").equals(raw) ? Buffer.from(text.replace(/\r\n/g, "\n"), "utf8") : raw;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function git(cwd, args, binary = false) {
  return execFileSync("git", ["-C", cwd, ...args], {
    encoding: binary ? "buffer" : "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
}

function listFiles(dir, base = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    const rel = path.relative(base, full).split(path.sep).join("/");
    if (e.isDirectory()) out.push(...listFiles(full, base));
    else out.push(rel);
  }
  return out.sort();
}

function differences(vendorDir, expected) {
  const diffs = [];
  const actual = new Set(listFiles(vendorDir).filter((f) => f !== "MANIFEST.json"));
  for (const [rel, info] of expected) {
    if (!actual.has(rel)) { diffs.push("Missing vendored file: " + rel); continue; }
    const full = path.join(vendorDir, rel);
    if (!fs.lstatSync(full).isFile() || !fs.readFileSync(full).equals(info.content)) {
      diffs.push("Vendored file differs from upstream: " + rel);
    }
    actual.delete(rel);
  }
  for (const rel of actual) diffs.push("Extra vendored file not in upstream: " + rel);
  return diffs;
}

function skillMap(manifest) {
  const map = new Map();
  for (const [rel, info] of Object.entries(manifest.files)) {
    const [skill, ...rest] = rel.split("/");
    const suffix = "/" + rest.join("/");
    if (!info.upstreamPath.endsWith(suffix)) throw new Error("Cannot determine upstream directory for " + rel);
    const dir = info.upstreamPath.slice(0, -suffix.length);
    if (map.has(skill) && map.get(skill) !== dir) throw new Error("Inconsistent upstream directory for skill " + skill);
    map.set(skill, dir);
  }
  return map;
}

function fetchCommit(tmp, source, sha) {
  git(tmp, ["init", "--quiet", "--bare"]);
  let url = source;
  if (fs.existsSync(source)) url = path.resolve(source);
  try {
    git(tmp, ["fetch", "--quiet", "--depth=1", "--no-tags", url, sha]);
  } catch {
    // Some sources do not allow fetching a commit directly; fetch all refs instead.
    git(tmp, ["fetch", "--quiet", "--no-tags", url, "+refs/heads/*:refs/remotes/upstream/*"]);
  }
  const resolved = git(tmp, ["rev-parse", "--verify", sha + "^{commit}"]).trim();
  if (resolved !== sha) throw new Error("Resolved commit " + resolved + " does not match requested " + sha);
}

function readUpstream(tmp, sha, oldManifest) {
  const tree = new Map();
  for (const entry of git(tmp, ["ls-tree", "-r", "-z", "--full-tree", sha]).split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t");
    const [mode, type, object] = entry.slice(0, tab).split(" ");
    tree.set(entry.slice(tab + 1), { mode, type, object });
  }
  const expected = new Map();
  const skills = [...skillMap(oldManifest)];
  for (let [skill, dir] of skills) {
    if (!tree.has(dir + "/SKILL.md")) {
      const candidates = [...tree.keys()].filter((p) => p === "skills/" + skill + "/SKILL.md" || new RegExp("^skills/[^/]+/" + skill + "/SKILL\\.md$").test(p));
      if (candidates.length !== 1) throw new Error("Upstream skill " + skill + " not found at " + dir + " in " + sha + (candidates.length ? "; ambiguous candidates: " + candidates.join(", ") : ""));
      console.error("Upstream skill " + skill + " moved: " + dir + " -> " + path.posix.dirname(candidates[0]));
      dir = path.posix.dirname(candidates[0]);
    }
    const entries = [...tree.entries()].filter(([p]) => p.startsWith(dir + "/")).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [upstreamPath, info] of entries) {
      if (info.type !== "blob" || (info.mode !== "100644" && info.mode !== "100755")) {
        throw new Error("Unsupported upstream entry (expected a regular file): " + upstreamPath);
      }
      const rel = skill + "/" + upstreamPath.slice(dir.length + 1);
      expected.set(rel, { upstreamPath, content: git(tmp, ["cat-file", "blob", info.object], true) });
    }
  }
  return expected;
}

function pinSource(sha) {
  return "// Generated by npm run vendor:bump. Do not edit by hand.\nexport const PINNED_UPSTREAM_COMMIT = \"" + sha + "\";\n";
}

export function runVendorBump(argv, root = DEFAULT_ROOT) {
  let sha = "";
  let source = "";
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") check = true;
    else if (a === "--source" && argv[i + 1]) source = argv[++i];
    else if (!a.startsWith("-") && !sha) sha = a;
    else throw new Error("Unknown or incomplete argument: " + a + "\n" + usage());
  }

  const vendorDir = path.join(root, "vendor", "mattpocock-skills");
  const manifestPath = path.join(vendorDir, "MANIFEST.json");
  const old = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (check) {
    if (sha) throw new Error("--check verifies the currently pinned commit; do not pass a sha.\n" + usage());
    sha = old.commit;
  }
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("A full 40-character lowercase commit sha is required.\n" + usage());

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-vendor-"));
  const staged = path.join(root, "vendor", ".mattpocock-skills-staged-" + process.pid);
  const backup = path.join(root, "vendor", ".mattpocock-skills-backup-" + process.pid);
  try {
    fetchCommit(tmp, source || old.repo, sha);
    const expected = readUpstream(tmp, sha, old);
    const files = {};
    for (const [rel, info] of expected) {
      files[rel] = { upstreamPath: info.upstreamPath, sha256: sha256(info.content), bytes: info.content.length };
    }
    const manifest = { repo: old.repo, commit: sha, files };
    const pinPath = path.join(root, "src", "upstream-pin.mjs");

  if (!check) {
    // Refuse to overwrite a local modification of the currently vendored stock skills.
    const changed = [];
    for (const [rel, info] of Object.entries(old.files)) {
      const full = path.join(vendorDir, rel);
      if (!fs.existsSync(full) || !fs.lstatSync(full).isFile() || sha256(fs.readFileSync(full)) !== info.sha256) {
        changed.push('Vendored file differs from upstream: ' + rel);
      }
    }
    for (const rel of listFiles(vendorDir).filter((f) => f !== 'MANIFEST.json' && !(f in old.files))) {
      changed.push('Extra vendored file not in upstream: ' + rel);
    }
    if (changed.length) throw new Error(changed.join(String.fromCharCode(10)) + String.fromCharCode(10) + 'Restore the committed vendored files before bumping.');
  }

  if (check) {
      const diffs = differences(vendorDir, expected);
      if (JSON.stringify(old) !== JSON.stringify(manifest)) diffs.push("vendor/mattpocock-skills/MANIFEST.json differs from the manifest generated from upstream");
      if (!fs.existsSync(pinPath) || fs.readFileSync(pinPath, "utf8") !== pinSource(sha)) diffs.push("src/upstream-pin.mjs does not match the pinned upstream commit");
      if (diffs.length) throw new Error(diffs.join("\n"));
      console.log("Verified " + expected.size + " vendored files byte-for-byte against mattpocock/skills@" + sha);
      return;
    }

    fs.mkdirSync(staged, { recursive: true });
    for (const [rel, info] of expected) {
      const dst = path.join(staged, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, info.content);
    }
    fs.writeFileSync(path.join(staged, "MANIFEST.json"), JSON.stringify(manifest, null, 2) + "\n");
    const stagedDiffs = differences(staged, expected);
    if (stagedDiffs.length) throw new Error(stagedDiffs.join("\n"));

    const readmePath = path.join(root, "README.md");
    const oldPin = fs.existsSync(pinPath) ? fs.readFileSync(pinPath) : null;
    const oldReadme = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, "utf8") : null;
    fs.renameSync(vendorDir, backup);
    try {
      fs.renameSync(staged, vendorDir);
      fs.writeFileSync(pinPath, pinSource(sha));
      if (oldReadme !== null) {
        fs.writeFileSync(readmePath, rewriteReadme(oldReadme, old.commit, sha));
      }
      const diffs = differences(vendorDir, expected);
      if (diffs.length) throw new Error(diffs.join("\n"));
    } catch (err) {
      fs.rmSync(vendorDir, { recursive: true, force: true });
      fs.renameSync(backup, vendorDir);
      if (oldPin) fs.writeFileSync(pinPath, oldPin); else fs.rmSync(pinPath, { force: true });
      if (oldReadme !== null) fs.writeFileSync(readmePath, oldReadme);
      throw err;
    }
    fs.rmSync(backup, { recursive: true, force: true });
    console.log("Vendored " + expected.size + " files from mattpocock/skills@" + sha + " (previously " + old.commit + ").");
    console.log("Review the changes with git status and git diff, then run npm test and openspec validate --all --strict.");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(staged, { recursive: true, force: true });
  }
}

function rewriteReadme(text, oldSha, newSha) {
  if (oldSha === newSha) return text;
  // Replace both full and abbreviated references in one pass.
  return text.replace(new RegExp(oldSha + "|(?<=mattpocock/skills@)" + oldSha.slice(0, 7) + "(?![0-9a-f])", "g"), (m) => (m === oldSha ? newSha : newSha.slice(0, 7)));
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const argv = process.argv.slice(2);
    if (argv.includes("--help") || argv.includes("-h")) console.log(usage());
    else runVendorBump(argv);
  } catch (err) {
    console.error("VENDOR BUMP FAILED: " + (err.stderr ? String(err.stderr).trim() + "\n" : "") + err.message);
    process.exit(1);
  }
}
