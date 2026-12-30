#!/usr/bin/env node
import path from "node:path";
import { getCliVersion, runInstall, runUpdate, runUninstall } from "../src/installer.mjs";
import { runDoctor } from "../src/doctor.mjs";
import { runSetup, DEFAULT_PRESET_REPO, DEFAULT_PRESETS } from "../src/setup.mjs";

function printHelp() {
  console.log(`openspec-aihero v${getCliVersion()}

Usage: openspec-aihero <command> [options]

Global commands:
  install [--force] [--json]       Install pinned AI Hero + setup skills globally
  update [--json]                  Update owned global skills to this CLI version
  uninstall [--json]               Remove only manifest-owned global skills
  doctor [--repo <dir>] [--global] [--json]
                                   Verify CLI, OpenSpec >= 2.5.0, skill integrity, and repo preset link

Repo commands:
  setup|link [--target <dir>] (--sha <40-hex> | --path <dir>) [--repo-url <url>] [--force] [--json]
                                   Link the aihero preset in openspec/config.yaml, enforce local tracker, run doctor

Options:
  -v, --version                    Print CLI version
  -h, --help                       Show help
`);
}

function parseFlags(argv) {
  const opts = {
    force: false,
    json: false,
    skipDoctor: false,
    repo: process.cwd(),
    target: process.cwd(),
    repoUrl: DEFAULT_PRESET_REPO,
    sha: "",
    presetPath: "",
    presets: DEFAULT_PRESETS,
    openspecBin: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") opts.force = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--global") opts.global = true;
    else if (a === "--skip-doctor") opts.skipDoctor = true;
    else if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--target" && argv[i + 1]) opts.target = path.resolve(argv[++i]);
    else if (a === "--repo-url" && argv[i + 1]) opts.repoUrl = argv[++i];
    else if (a === "--sha" && argv[i + 1]) opts.sha = argv[++i];
    else if (a === "--path" && argv[i + 1]) opts.presetPath = path.resolve(argv[++i]);
    else if (a === "--use" && argv[i + 1]) opts.presets = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--openspec-bin" && argv[i + 1]) opts.openspecBin = path.resolve(argv[++i]);
  }
  return opts;
}

const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === "-h" || cmd === "--help") {
  printHelp();
  process.exit(0);
}
if (cmd === "-v" || cmd === "--version") {
  console.log(getCliVersion());
  process.exit(0);
}

const opts = parseFlags(args.slice(1));

if (cmd === "install") {
  const res = runInstall({ force: opts.force });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) console.log(`Installed ${res.skillsCount} skills (${res.filesCount} files) — manifest: ${res.manifestPath}`);
  else for (const e of res.errors) console.error("ERROR: " + e);
  process.exit(res.ok ? 0 : 1);
}

if (cmd === "update") {
  const res = runUpdate();
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) {
    console.log(`Updated openspec-aihero skills (${res.previousVersion} -> ${res.version}): ${res.added.length} added, ${res.updated.length} updated, ${res.unchanged.length} unchanged, ${res.removed.length} removed.`);
  } else {
    for (const a of res.actions) console.log("  - " + a);
    for (const e of res.errors) console.error("ERROR: " + e);
  }
  process.exit(res.ok ? 0 : 1);
}

if (cmd === "uninstall") {
  const res = runUninstall();
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else console.log(`Uninstalled ${res.removedCount} manifest-owned file(s).`);
  process.exit(res.ok ? 0 : 1);
}

if (cmd === "doctor") {
  const res = runDoctor({ repoDir: opts.repo, openspecBin: opts.openspecBin, global: Boolean(opts.global) });
  if (opts.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    for (const c of res.checks) {
      console.log(`[${c.passed ? "PASS" : "FAIL"}] ${c.name}: ${c.detail}`);
      if (!c.passed && c.fix) console.log(`       Fix: ${c.fix}`);
    }
  }
  process.exit(res.ok ? 0 : 1);
}

if (cmd === "setup" || cmd === "link") {
  const res = runSetup({
    target: opts.target,
    repoUrl: opts.repoUrl,
    sha: opts.sha,
    presetPath: opts.presetPath,
    presets: opts.presets,
    force: opts.force,
    skipDoctor: opts.skipDoctor,
    openspecBin: opts.openspecBin,
  });
  if (opts.json) console.log(JSON.stringify(res, null, 2));
  else if (res.ok) {
    console.log("OpenSpec + AI Hero repo setup complete:");
    for (const a of res.actions) console.log("  - " + a);
  } else {
    for (const a of res.actions) console.log("  - " + a);
    for (const e of res.errors) console.error("ERROR: " + e);
  }
  process.exit(res.ok ? 0 : 1);
}

console.error("Unknown command: " + cmd);
printHelp();
process.exit(2);
