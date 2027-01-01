import fs from "node:fs";
import path from "node:path";
import { getCliVersion, runInstall, runUpdate, runUninstall } from "./installer.mjs";
import { runDoctor } from "./doctor.mjs";
import { runSetup, DEFAULT_PRESET_REPO, DEFAULT_PRESETS } from "./setup.mjs";
import { auditChangeLayout } from "./check-layout.mjs";
import { validateGrillingContext } from "./validate-grilling.mjs";
import { checkSpecCoverage } from "./check-spec-coverage.mjs";
import { classifyAndSwitch, promoteToAihero } from "./classify-schema.mjs";
import { promoteOnArchive } from "./archive-promote.mjs";
import { runArchive } from "./archive.mjs";
import { createChangeSet, updateChangeSet, checkAutoArchive, checkChangeSetOrder, checkArchiveOrder, formatCheckArchive, checkSplitAllocation, finalizeSplit } from "./changeset.mjs";
import { runUpdateRegrill } from "./update-regrill.mjs";
import { checkTickets } from "./check-tickets.mjs";

function printHelp() {
  console.log(`openspec-aihero v${getCliVersion()}

Usage: openspec-aihero <command> [options]

Global commands:
  install [--force] [--json]
  update [--json]
  uninstall [--json]
  doctor [--repo <dir>] [--global] [--openspec-bin <path>] [--json]

Repo & change commands:
  setup|link [--target <dir>] (--sha <40-hex> | --path <dir>) [--repo-url <url>] [--use <a,b>] [--force] [--skip-doctor] [--openspec-bin <path>] [--json]
      --use <a,b>: comma-separated preset list, default ${DEFAULT_PRESETS.join(",")} (omitting it keeps an existing link's presets)
      --repo-url <url>: preset collection repository used with --sha
  check-layout [--repo <dir>] --change <id> [--json]
  check-spec-coverage [--repo <dir>] --change <id> [--json]
  validate-grilling [--repo <dir>] --change <id> [--check-spec] [--json]
  classify-schema [--repo <dir>] [--json]
      List golden-path schemas with their match criteria and disqualifiers
  classify-schema [--repo <dir>] --change <id> --schema <name> [--reason <text>] [--json]
  classify-schema --promote <id> [--repo <dir>] [--reason <text>] [--json]
  archive-promote [--repo <dir>] --change <id> [--json]
  archive [--repo <dir>] --change <id> [--yes|-y] [--openspec-bin <path>] [--json]
  changeset create|update|check-archive [--repo <dir>] [--slug <slug>] [--changes a,b] [--replace-change <id>] [--json]
  changeset create [--repo <dir>] --slug <slug> --changes <a,b> [--title <text>] [--purpose <text>] [--out-of-scope <text>] [--plan <file>] [--preset <name>] [--replace-change <id>] [--json]
  changeset update [--repo <dir>] --slug <slug> [--add <a,b>] [--remove <a,b>] [--reorder <a,b>] [--split <id:a,b>] [--purpose <text>] [--out-of-scope <text>] [--plan <file>] [--preset <name>] [--json]
  changeset check-split [--repo <dir>] --original <id> --children <a,b> [--commit <sha>] [--json]
      Verify every ADR, glossary term, and grilling context from the original is assigned to exactly one child.
      When the original folder is gone and --commit is omitted, reads the original from the pre-split commit in Split history.
  changeset finalize-split [--repo <dir>] --original <id> [--children <a,b>] [--json]
      Delete a retained split original only after check-split passes (children default to its Split history entry).
  changeset check-order [--repo <dir>] --change <id> [--json]
      Block apply when an earlier member of the change set is not done, naming that member.
  changeset check-archive-order [--repo <dir>] --change <id> [--json]
      Report whether an earlier member of the change set is still unarchived.
  update-regrill [--repo <dir>] --change <id> (--delta <text> | --delta-file <path>) [--json]
  check-tickets [--repo <dir>] --change <id> [--base <ref>] [--json]
      Compares tickets against git <ref> (default HEAD)

General options:
  -h, --help       Show help
  -v, --version    Show version
`);
}

function parseFlags(argv) {
  const opts = {
    force: false,
    json: false,
    skipDoctor: false,
    checkSpec: false,
    repo: process.cwd(),
    target: process.cwd(),
    repoUrl: DEFAULT_PRESET_REPO,
    sha: "",
    presetPath: "",
    presets: undefined,
    openspecBin: "",
    change: "",
    schema: "",
    reason: undefined,
    promote: "",
    slug: "",
    title: "",
    changes: [],
    replaceChange: "",
    preset: "aihero",
    add: [],
    remove: [],
    reorder: [],
    split: null,
    base: "HEAD",
    baseError: false,
    delta: "",
    deltaFile: "",
    purpose: undefined,
    outOfScope: undefined,
    plan: "",
    original: "",
    children: [],
    commit: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") opts.force = true;
    else if (a === "--json") opts.json = true; else if (a === "--global") opts.global = true;
    else if (a === "--yes" || a === "-y") opts.yes = true;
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
    else if ((a === "--schema" || a === "--reason") && argv[i + 1] !== undefined) opts[a.slice(2)] = argv[++i];
    else if (a === "--promote" && argv[i + 1]) opts.promote = argv[++i];
    else if (a === "--slug" && argv[i + 1]) opts.slug = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (a === "--changes" && argv[i + 1]) opts.changes = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--replace-change" && argv[i + 1]) opts.replaceChange = argv[++i];
    else if (a === "--preset" && argv[i + 1]) opts.preset = argv[++i];
    else if (a === "--add" && argv[i + 1]) opts.add = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--remove" && argv[i + 1]) opts.remove = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--reorder" && argv[i + 1]) opts.reorder = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--base") {
      if (argv[i + 1] && !argv[i + 1].startsWith("-")) opts.base = argv[++i];
      else opts.baseError = true;
    }
    else if (a.startsWith("--base=")) {
      opts.base = a.slice("--base=".length);
      if (!opts.base) opts.baseError = true;
    }
    else if (a === "--delta" && argv[i + 1]) opts.delta = argv[++i];
    else if (a === "--delta-file" && argv[i + 1]) opts.deltaFile = path.resolve(argv[++i]);
    else if (a === "--split" && argv[i + 1]) {
      const [target, rest] = argv[++i].split(":");
      opts.split = { target, into: (rest || "").split(",").map((s) => s.trim()).filter(Boolean) };
    }
    else if (a === "--purpose" && argv[i + 1] !== undefined) opts.purpose = argv[++i];
    else if (a === "--out-of-scope" && argv[i + 1] !== undefined) opts.outOfScope = argv[++i];
    else if (a === "--plan" && argv[i + 1]) opts.plan = path.resolve(argv[++i]);
    else if (a === "--original" && argv[i + 1]) opts.original = argv[++i];
    else if (a === "--children" && argv[i + 1]) opts.children = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--commit" && argv[i + 1]) opts.commit = argv[++i];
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

  if (cmd === "classify-schema") {
    const flags = args.slice(1);
    for (const flag of ["--check-fit", "--switch"]) {
      if (flags.includes(flag)) {
        console.error("CLASSIFY ERROR: " + flag + " was removed. List schemas with classify-schema, switch with --schema <name>, or use --promote <id>.");
        process.exit(2);
      }
    }
    for (const flag of ["--schema", "--reason", "--promote"]) {
      const i = flags.indexOf(flag);
      if (i !== -1 && (flags[i + 1] === undefined)) {
        console.error("CLASSIFY ERROR: " + flag + " requires a value");
        process.exit(2);
      }
    }
    const res = opts.promote
      ? promoteToAihero(opts.repo, opts.promote, { reason: opts.reason })
      : classifyAndSwitch(opts.repo, opts.change, { schema: opts.schema, reason: opts.reason });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(res.message);
    else console.error((opts.promote ? "PROMOTE ERROR: " : "CLASSIFY ERROR: ") + res.error);
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "archive-promote") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = promoteOnArchive(opts.repo, opts.change);
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(`Promoted ${res.promotedAdrs.length} ADR(s), skipped ${res.skippedAdrs.length}, merged ${res.mergedTerms.length} term(s).` + (res.reminder ? " " + res.reminder : ""));
    else console.error("ARCHIVE PROMOTE ERROR: " + res.error);
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "archive") {
    const res = runArchive({ repo: opts.repo, change: opts.change, yes: Boolean(opts.yes), openspecBin: opts.openspecBin });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else {
      for (const step of res.steps) if (step.message) console.log("[" + step.step + "] " + step.message);
      if (res.ok) console.log("Archived change " + opts.change);
      else console.error("ARCHIVE ERROR (" + res.failedStep + "): " + res.error);
    }
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "changeset") {
    const sub = args[1];
    const csOpts = parseFlags(args.slice(2));
    const planData = csOpts.plan ? JSON.parse(fs.readFileSync(csOpts.plan, "utf8")) : {};
    let res;
    if (sub === "create") {
      res = createChangeSet({
        repoDir: csOpts.repo, slug: csOpts.slug, title: csOpts.title || planData.title || "",
        changes: csOpts.changes, replaceChange: csOpts.replaceChange, preset: csOpts.preset,
        purpose: csOpts.purpose !== undefined ? csOpts.purpose : (planData.purpose || ""),
        outOfScope: csOpts.outOfScope !== undefined ? csOpts.outOfScope : (planData.outOfScope || ""),
        children: planData.children || [],
        buildOrder: planData.buildOrder || [],
      });
    } else if (sub === "update") {
      res = updateChangeSet({
        repoDir: csOpts.repo, slug: csOpts.slug, add: csOpts.add, remove: csOpts.remove,
        reorder: csOpts.reorder, split: csOpts.split, preset: csOpts.preset,
        purpose: csOpts.purpose !== undefined ? csOpts.purpose : planData.purpose,
        outOfScope: csOpts.outOfScope !== undefined ? csOpts.outOfScope : planData.outOfScope,
        children: planData.children,
        buildOrder: planData.buildOrder,
      });
    } else if (sub === "check-split") {
      res = checkSplitAllocation({
        repoDir: csOpts.repo, original: csOpts.original, children: csOpts.children, commit: csOpts.commit,
      });
    } else if (sub === "finalize-split") {
      res = finalizeSplit({ repoDir: csOpts.repo, original: csOpts.original, children: csOpts.children });
    } else if (sub === "check-archive") {
      res = checkAutoArchive({ repoDir: csOpts.repo });
    } else if (sub === "check-order") {
      if (!csOpts.change) { console.error("Missing --change <id>"); process.exit(2); }
      res = checkChangeSetOrder({ repoDir: csOpts.repo, changeId: csOpts.change });
    } else if (sub === "check-archive-order") {
      if (!csOpts.change) { console.error("Missing --change <id>"); process.exit(2); }
      res = checkArchiveOrder({ repoDir: csOpts.repo, changeId: csOpts.change });
    } else {
      console.error("Usage: openspec-aihero changeset <create|update|check-split|finalize-split|check-archive|check-order|check-archive-order> [options]");
      process.exit(2);
    }
    if (csOpts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) {
      if (sub === "check-archive-order") console.log(res.outOfOrder && res.outOfOrder.length ? res.message : (res.message || res.warning));
      else if (sub === "check-order") console.log(res.message);
      else if (sub === "check-split") console.log("Split allocation OK for '" + res.original + "' -> " + res.children.join(", "));
      else if (sub === "finalize-split") console.log(res.removedOriginal ? "Deleted original '" + res.original + "' after check-split passed" : res.message);
      else if (sub === "check-archive") {
        for (const line of formatCheckArchive({ repoDir: csOpts.repo, result: res })) console.log(line);
      } else console.log(JSON.stringify(res));
      for (const warning of res.warnings || []) console.error("WARNING: " + warning);
    }
    else console.error("CHANGESET ERROR: " + (res.error || (res.errors || []).join("; ")));
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "check-tickets") {
    if (opts.baseError) { console.error("Missing git ref for --base"); process.exit(2); }
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const res = checkTickets({ repoDir: opts.repo, changeId: opts.change, base: opts.base });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) {
      console.log("check-tickets: OK (compared against git " + res.base + ")");
      for (const n of res.notes) console.log("  note: " + n);
    } else {
      console.error("CHECK TICKETS FAILED:");
      for (const e of res.errors) console.error("  - " + e);
    }
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === "update-regrill") {
    if (!opts.change) { console.error("Missing --change <id>"); process.exit(2); }
    const deltaText = opts.deltaFile ? fs.readFileSync(opts.deltaFile, "utf8") : opts.delta;
    const res = runUpdateRegrill({ repoDir: opts.repo, changeId: opts.change, delta: deltaText });
    if (opts.json) console.log(JSON.stringify(res, null, 2));
    else if (res.ok) console.log(res.nextStep);
    else console.error("UPDATE REGRILL ERROR: " + res.error);
    process.exit(res.ok ? 0 : 1);
  }


  console.error("Unknown command: " + cmd);
  process.exit(2);
}
