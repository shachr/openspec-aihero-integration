import fs from "node:fs";
import path from "node:path";
import { getCliVersion, runInstall, runUpdate, runUninstall } from "./installer.mjs";
import { runDoctor } from "./doctor.mjs";
import { runSetup, DEFAULT_PRESET_REPO, DEFAULT_PRESETS } from "./setup.mjs";
import { auditChangeLayout } from "./check-layout.mjs";
import { validateGrillingContext } from "./validate-grilling.mjs";
import { checkSpecCoverage } from "./check-spec-coverage.mjs";
import { classifyAndSwitch, promoteToAihero, checkGoldenPathFit } from "./classify-schema.mjs";

function printHelp() {
  console.log(`openspec-aihero v${getCliVersion()}

Usage: openspec-aihero <command> [options]

Global commands:
  install [--force] [--json]
  update [--json]
  uninstall [--json]
  doctor [--repo <dir>] [--global] [--json]

Repo & change commands:
  setup|link [--target <dir>] (--sha <40-hex> | --path <dir>) [--force] [--json]
  check-layout [--repo <dir>] --change <id> [--json]
  check-spec-coverage [--repo <dir>] --change <id> [--json]
  validate-grilling [--repo <dir>] --change <id> [--check-spec] [--json]
  classify-schema [--repo <dir>] --change <id> [--switch <name>] [--json]
  classify-schema --promote <id> [--repo <dir>] [--json]
  classify-schema --check-fit --change <id> [--repo <dir>] [--json]
`);
}

function parseFlags(argv) {
  const opts = {
    force: false,
    json: false,
    skipDoctor: false,
    blockRootDocs: false,
    checkSpec: false,
    repo: process.cwd(),
    target: process.cwd(),
    repoUrl: DEFAULT_PRESET_REPO,
    sha: "",
    presetPath: "",
    presets: DEFAULT_PRESETS,
    openspecBin: "",
    change: "",
    switchTo: "",
    promote: "",
    checkFit: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") opts.force = true;
    else if (a === "--json") opts.json = true; else if (a === "--global") opts.global = true;
    else if (a === "--skip-doctor") opts.skipDoctor = true;
    else if (a === "--check-spec") opts.checkSpec = true;
    else if (a === "--repo" && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === "--target" && argv[i + 1]) opts.target = path.resolve(argv[++i]);
    else if (a === "--repo-url" && argv[i + 1]) opts.repoUrl = argv[++i];
    else if (a === "--sha" && argv[i + 1]) opts.sha = argv[++i];
    else if (a === "--path" && argv[i + 1]) opts.presetPath = path.resolve(argv[++i]);
    else if (a === "--use" && argv[i + 1]) opts.presets = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--openspec-bin" && argv[i + 1]) opts.openspecBin = path.resolve(argv[++i]);
    else if (a === "--change" && argv[i + 1]) opts.change = argv[++i];
    else if (a === "--switch" && argv[i + 1]) opts.switchTo = argv[++i];
    else if (a === "--promote" && argv[i + 1]) opts.promote = argv[++i];
    else if (a === "--check-fit") opts.checkFit = true;
  }
  return opts;
}

export function main(args) {
  const cmd = args[0];
  if (!cmd || cmd === "-h" || cmd === "--help") { printHelp(); process.exit(0); }
  if (cmd === "-v" || cmd === "--version") { console.log(getCliVersion()); process.exit(0); }
  if (args.some((a) => a === "--no-hooks" || a === "--hook" || a === "--block-root-docs")) {
    console.error("The PreToolUse layout hook was removed; check-layout is a repository audit. Unknown option: " + args.find((a) => a === "--no-hooks" || a === "--hook" || a === "--block-root-docs"));
    process.exit(2);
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
    else if (res.ok) console.log(`Updated (${res.previousVersion} -> ${res.version}): ${res.added.length} added, ${res.updated.length} updated, ${res.unchanged.length} unchanged, ${res.removed.length} removed.`);
    else for (const e of res.errors) console.error("ERROR: " + e);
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
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else for (const c of res.checks) {
      console.log(`[${c.warning ? "WARN" : c.passed ? "PASS" : "FAIL"}] ${c.name}: ${c.detail}`);
      if ((!c.passed || c.warning) && c.fix) console.log(`       Fix: ${c.fix}`);
    }
    process.exit(res.ok ? 0 : 1);
  }
  if (cmd === "setup" || cmd === "link") {
    const res = runSetup({
      target: opts.target, repoUrl: opts.repoUrl, sha: opts.sha, presetPath: opts.presetPath,
      presets: opts.presets, force: opts.force, skipDoctor: opts.skipDoctor, openspecBin: opts.openspecBin,
    });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) {
      console.log("OpenSpec + AI Hero repo setup complete:");
      for (const a of res.actions) console.log("  - " + a);
    } else {
      for (const a of res.actions || []) console.log("  - " + a);
      for (const e of res.errors) console.error("ERROR: " + e);
    }
    process.exit(res.ok ? 0 : 1);
  }
  if (cmd === "check-layout") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = auditChangeLayout(opts.repo, opts.change);
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log("Layout OK for " + opts.change);
    else for (const e of res.errors) console.error("LAYOUT ERROR: " + e);
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "check-spec-coverage") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = checkSpecCoverage({ repoDir: opts.repo, changeId: opts.change });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.skipped) console.log(res.detail);
    else if (res.ok) console.log("Spec coverage OK for " + opts.change);
    else for (const e of res.errors) console.error("COVERAGE ERROR: " + e);
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "validate-grilling") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = validateGrillingContext(opts.repo, opts.change, { checkSpec: opts.checkSpec });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log("grilling-context.md valid for " + opts.change);
    else for (const e of res.errors) console.error("GRILLING ERROR: " + e);
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "classify-schema" && opts.promote) {
    const res = promoteToAihero(opts.repo, opts.promote);
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(res.message);
    else console.error("PROMOTE ERROR: " + res.error);
    process.exit(res.ok ? 0 : 1);
  }
  if (cmd === "classify-schema" && opts.checkFit) {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = checkGoldenPathFit(opts.repo, opts.change);
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(res.message);
    else {
      console.error("FIT ERROR: " + (res.error || res.message));
      for (const sig of res.signals || []) console.error("  - " + sig);
    }
    process.exit(res.ok ? 0 : 1);
  }
  if (cmd === "classify-schema") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = classifyAndSwitch(opts.repo, opts.change, { forceSchema: opts.switchTo });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(res.message);
    else console.error("CLASSIFY ERROR: " + res.error);
    process.exit(res.ok ? 0 : 1);
  }

  console.error("Unknown command: " + cmd);
  process.exit(2);
}
