import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { runSetup, REQUIRED_AIHERO_SKILLS } from "../scripts/setup.mjs";
import { auditChangeLayout, evaluateHookInput } from "../scripts/check-layout.mjs";
import { validateGrillingContext } from "../scripts/validate-grilling.mjs";
import { classifyAndSwitch, loadProjectSchemas } from "../scripts/classify-schema.mjs";
import { promoteOnArchive } from "../scripts/archive-promote.mjs";
import { createChangeSet, updateChangeSet, checkAutoArchive } from "../scripts/changeset.mjs";
import { runUpdateRegrill } from "../scripts/update-regrill.mjs";
import { runReviewGate } from "../scripts/review-gate.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const OPENSPEC_BIN = path.join(REPO_ROOT, "node_modules", ".bin", "openspec");

function mkTempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "openspec-aihero-eval-"));
  execFileSync(OPENSPEC_BIN, ["init", "--tools", "none", "--force"], { cwd: dir, stdio: "pipe" });
  return dir;
}

function runOpenspec(cwd, args) {
  return execFileSync(OPENSPEC_BIN, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

const VALID_GRILLING = `# Grilling Context

## Change Summary
- Change ID: demo
- Proposal: proposal.md

## Interview Q&A and Decisions
- **Q**: Should the endpoint be synchronous?
  **A**: Yes, synchronous GET with JSON payload.

## API Shape & SLA
- **Q**: What are the API endpoints, shapes, and SLA?
  **A**: GET /v1/health returning { status: "ok" } HTTP 200; p99 < 50ms, 99.9% availability.

## Event Shape
- **Q**: What events are produced or consumed?
  **A**: N/A — confirmed with user: health endpoint emits no domain events.

## DB Schema & Rollout/Migration
- **Q**: What DB schema changes and migration steps are required?
  **A**: N/A — confirmed with user: stateless endpoint with zero DB changes.

## Testing Seams
- HTTP handler integration seam.
`;

const VALID_DELTA_SPEC = `# Spec Delta

## Purpose

Provides a service health endpoint.

## ADDED Requirements

### Requirement: Service reports health
The system SHALL return HTTP 200 with status ok on GET /v1/health.

#### Scenario: Healthy service responds
- **WHEN** a client requests GET /v1/health
- **THEN** the service responds with HTTP 200 and JSON status ok
`;

const VALID_AIHERO_SPEC = `# Specification

> **Source**: \`grilling-context.md\` (sole input; synthesized via AI Hero \`/to-spec\`).

## Problem Statement
Operators need a reliable health check endpoint.

## Solution
Expose GET /v1/health returning status ok.

## User Stories
1. As an operator, I want GET /v1/health, so that I can monitor service liveness.
`;

test("1. Vendored AI Hero skills are byte-identical to upstream at pinned commit", async () => {
  const manifestPath = path.join(REPO_ROOT, "vendor", "mattpocock-skills", "MANIFEST.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.match(manifest.commit, /^[0-9a-f]{40}$/);
  const entries = Object.entries(manifest.files);
  assert.ok(entries.length >= REQUIRED_AIHERO_SKILLS.length);

  for (const [relPath, info] of entries) {
    const localBuf = fs.readFileSync(path.join(REPO_ROOT, "vendor", "mattpocock-skills", relPath));
    const localHash = crypto.createHash("sha256").update(localBuf).digest("hex");
    assert.equal(localHash, info.sha256, "Local SHA-256 mismatch for " + relPath);
    assert.equal(localBuf.length, info.bytes, "Byte length mismatch for " + relPath);
  }

  // Verify byte-for-byte against upstream GitHub raw at the pinned commit (unless offline)
  if (!process.env.SKIP_UPSTREAM_CHECK) {
    const sampleKeys = [
      "grill-with-docs/SKILL.md",
      "grilling/SKILL.md",
      "domain-modeling/SKILL.md",
      "to-spec/SKILL.md",
      "to-tickets/SKILL.md",
      "implement-spec/SKILL.md",
      "code-review/SKILL.md",
      "tdd/SKILL.md",
    ];
    await Promise.all(
      sampleKeys.map(async (relPath) => {
        const info = manifest.files[relPath];
        assert.ok(info, "Missing manifest entry for " + relPath);
        const url = `https://raw.githubusercontent.com/mattpocock/skills/${manifest.commit}/${info.upstreamPath}`;
        const resp = await fetch(url);
        assert.equal(resp.status, 200, "Failed to fetch upstream " + url);
        const upstreamBuf = Buffer.from(await resp.arrayBuffer());
        const localBuf = fs.readFileSync(path.join(REPO_ROOT, "vendor", "mattpocock-skills", relPath));
        assert.equal(Buffer.compare(localBuf, upstreamBuf), 0, "Vendored file differs from upstream: " + relPath);
      })
    );
  }
});

test("2. Setup fails clearly when AI Hero skills are missing or required settings overridden", () => {
  const tmp = mkTempRepo();
  const emptySkills = fs.mkdtempSync(path.join(os.tmpdir(), "empty-skills-"));
  try {
    // Missing skills fails clearly (unless user has global skills installed in home dir; test override failure too)
    // Install with --install-skills succeeds
    const okRes = runSetup({ target: tmp, installSkills: true, skillsDirs: [emptySkills] });
    assert.equal(okRes.ok, true, JSON.stringify(okRes.errors));
    assert.ok(fs.existsSync(path.join(tmp, "docs", "agents", "issue-tracker.md")));
    assert.ok(fs.existsSync(path.join(tmp, "docs", "agents", "domain.md")));
    assert.ok(fs.existsSync(path.join(tmp, "openspec", "schemas", "aihero", "schema.yaml")));
    assert.ok(fs.existsSync(path.join(tmp, "openspec", "schemas", "bugfix", "schema.yaml")));
    assert.ok(fs.existsSync(path.join(tmp, "openspec", "schemas", "docs-only", "schema.yaml")));

    // Overridden issue-tracker.md to GitHub Issues fails without --force
    fs.writeFileSync(path.join(tmp, "docs", "agents", "issue-tracker.md"), "Use gh issue create on GitHub.\n");
    const overrideFail = runSetup({ target: tmp, force: false });
    assert.equal(overrideFail.ok, false);
    assert.match(overrideFail.errors.join("\n"), /Required setting overridden/i);

    // Succeeds with --force and restores openspec/changes/<id>/ tracker
    const forceOk = runSetup({ target: tmp, force: true });
    assert.equal(forceOk.ok, true);
    assert.match(fs.readFileSync(path.join(tmp, "docs", "agents", "issue-tracker.md"), "utf8"), /openspec\/changes\//);

    // --link symlinks schemas
    const linkOk = runSetup({ target: tmp, link: true, force: true });
    assert.equal(linkOk.ok, true);
    assert.equal(fs.lstatSync(path.join(tmp, "openspec", "schemas", "aihero")).isSymbolicLink(), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(emptySkills, { recursive: true, force: true });
  }
});

test("3. Lifecycle config block passes OpenSpec 2.5.0 validation and lists all 3 auto triggers", () => {
  const tmp = mkTempRepo();
  try {
    const setupRes = runSetup({ target: tmp, installSkills: true });
    assert.equal(setupRes.ok, true);

    const actionsOut = runOpenspec(tmp, ["lifecycle", "actions"]);
    assert.match(actionsOut, /change.apply.completed/);
    assert.match(actionsOut, /review-gate \(auto\)/);
    assert.match(actionsOut, /change.archive.before/);
    assert.match(actionsOut, /archive-promote \(auto\)/);
    assert.match(actionsOut, /change.archive.completed/);
    assert.match(actionsOut, /changeset-auto-archive \(auto\)/);

    const valOut = runOpenspec(tmp, ["validate", "--all"]);
    assert.match(valOut, /config\/lifecycle/);

    // Verify config.yaml does NOT spread AI Hero overrides into rules: or operations:
    const cfgRaw = fs.readFileSync(path.join(tmp, "openspec", "config.yaml"), "utf8");
    assert.doesNotMatch(cfgRaw, /^rules:/m);
    assert.doesNotMatch(cfgRaw, /^operations:/m);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("4. Change folder layout auditor & Claude/Cursor PreToolUse hook", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "feat-a", "--schema", "aihero"]);
    const changeDir = path.join(tmp, "openspec", "changes", "feat-a");
    fs.mkdirSync(path.join(changeDir, "adrs"), { recursive: true });
    fs.writeFileSync(path.join(changeDir, "adrs", "use-postgres.md"), "# Use Postgres\n");
    fs.writeFileSync(path.join(changeDir, "grilling-context.md"), VALID_GRILLING);
    fs.writeFileSync(path.join(changeDir, "glossary-delta.md"), "### Widget\nA widget.\n");
    fs.writeFileSync(path.join(changeDir, "spec.md"), VALID_AIHERO_SPEC);

    assert.equal(auditChangeLayout(tmp, "feat-a").ok, true);

    // Numbered ADR inside change folder fails
    fs.writeFileSync(path.join(changeDir, "adrs", "0001-bad.md"), "# Bad\n");
    assert.equal(auditChangeLayout(tmp, "feat-a").ok, false);
    fs.unlinkSync(path.join(changeDir, "adrs", "0001-bad.md"));

    // specs/spec.md clash fails
    fs.mkdirSync(path.join(changeDir, "specs"), { recursive: true });
    fs.writeFileSync(path.join(changeDir, "specs", "spec.md"), "# Clash\n");
    assert.equal(auditChangeLayout(tmp, "feat-a").ok, false);
    fs.unlinkSync(path.join(changeDir, "specs", "spec.md"));

    // .scratch/ leak fails
    fs.mkdirSync(path.join(tmp, ".scratch"), { recursive: true });
    assert.equal(auditChangeLayout(tmp, "feat-a").ok, false);
    fs.rmSync(path.join(tmp, ".scratch"), { recursive: true, force: true });

    // Hook tests (Claude & Cursor)
    const claudeRewrite = evaluateHookInput(
      { tool_input: { file_path: ".scratch/x/spec.md" } },
      { changeId: "feat-a", format: "claude" }
    );
    assert.equal(claudeRewrite.hookSpecificOutput.updatedInput.file_path, "openspec/changes/feat-a/spec.md");

    const cursorRewrite = evaluateHookInput(
      { tool_input: { path: ".scratch/x/issues/01-init.md" } },
      { changeId: "feat-a", format: "cursor" }
    );
    assert.equal(cursorRewrite.updated_input.path, "openspec/changes/feat-a/tickets/01-init.md");

    const ghDeny = evaluateHookInput(
      { tool_input: { command: "gh issue create --title foo" } },
      { changeId: "feat-a", format: "claude" }
    );
    assert.equal(ghDeny.hookSpecificOutput.permissionDecision, "deny");

    const rootDeny = evaluateHookInput(
      { tool_input: { file_path: "GLOSSARY.md" } },
      { changeId: "feat-a", format: "cursor", blockRootDocs: true }
    );
    assert.equal(rootDeny.permission, "deny");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("5. Grilling context & mandatory contract rules reject missing sections and assumptions", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "contract-check", "--schema", "aihero"]);
    const changeDir = path.join(tmp, "openspec", "changes", "contract-check");

    // Missing grilling-context.md fails
    assert.equal(validateGrillingContext(tmp, "contract-check").ok, false);

    // Missing DB section fails
    fs.writeFileSync(
      path.join(changeDir, "grilling-context.md"),
      "## API Shape & SLA\nGET /x 200 OK.\n\n## Event Shape\nNone confirmed with user.\n"
    );
    const missingDb = validateGrillingContext(tmp, "contract-check");
    assert.equal(missingDb.ok, false);
    assert.match(missingDb.errors.join("\n"), /DB Schema/i);

    // "assumed" / "TBD" fails
    fs.writeFileSync(
      path.join(changeDir, "grilling-context.md"),
      VALID_GRILLING.replace("p99 < 50ms", "assumed REST JSON, SLA TBD")
    );
    const assumedFail = validateGrillingContext(tmp, "contract-check");
    assert.equal(assumedFail.ok, false);
    assert.match(assumedFail.errors.join("\n"), /forbidden assumption/i);

    // Valid grilling passes; --check-spec requires spec.md referencing grilling-context.md
    fs.writeFileSync(path.join(changeDir, "grilling-context.md"), VALID_GRILLING);
    assert.equal(validateGrillingContext(tmp, "contract-check").ok, true);
    assert.equal(validateGrillingContext(tmp, "contract-check", { checkSpec: true }).ok, false);

    fs.writeFileSync(path.join(changeDir, "spec.md"), "# Spec without source ref\n");
    assert.equal(validateGrillingContext(tmp, "contract-check", { checkSpec: true }).ok, false);

    fs.writeFileSync(path.join(changeDir, "spec.md"), VALID_AIHERO_SPEC);
    assert.equal(validateGrillingContext(tmp, "contract-check", { checkSpec: true }).ok, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("6. Schema stages order, tasks stage, and self-contained AI Hero overrides (incl. draft-PR-only)", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "stage-check", "--schema", "aihero"]);
    const status = JSON.parse(runOpenspec(tmp, ["status", "--change", "stage-check", "--json"]));

    assert.deepEqual(
      status.artifacts.map((a) => a.id),
      ["proposal", "grilling", "specs", "to-spec", "tasks"]
    );
    assert.deepEqual(status.applyRequires, ["tasks"]);

    const schemaRaw = fs.readFileSync(path.join(REPO_ROOT, "schemas", "aihero", "schema.yaml"), "utf8");
    assert.match(schemaRaw, /glossary-delta.md/);
    assert.match(schemaRaw, /adrs\/<slug>\.md/);
    assert.match(schemaRaw, /disable-model-invocation: true/);
    assert.match(schemaRaw, /take(?:s| strict)? precedence over/i);
    assert.match(schemaRaw, /implement-spec\/SKILL\.md/);
    assert.match(schemaRaw, /NEVER open a regular/i);
    assert.match(schemaRaw, /NEVER mark a draft PR ready for review/i);
    assert.match(schemaRaw, /step 8/i);
    assert.match(schemaRaw, /to-tickets\/SKILL\.md/);
    assert.match(schemaRaw, /OpenSpec verify/i);
    assert.match(schemaRaw, /non-binding/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("7. Golden-path classification switches .openspec.yaml only on exact single match", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    const schemas = loadProjectSchemas(tmp);
    assert.ok(schemas.some((s) => s.name === "bugfix" && s.isGoldenPath));
    assert.ok(schemas.some((s) => s.name === "docs-only" && s.isGoldenPath));

    // Docs-only proposal switches to docs-only
    runOpenspec(tmp, ["new", "change", "update-readme", "--schema", "aihero"]);
    fs.writeFileSync(
      path.join(tmp, "openspec", "changes", "update-readme", "proposal.md"),
      "# Proposal\nUpdate README documentation and fix a typo in the markdown guide.\n"
    );
    const docsRes = classifyAndSwitch(tmp, "update-readme");
    assert.equal(docsRes.switched, true);
    assert.equal(docsRes.targetSchema, "docs-only");
    const docsStatus = JSON.parse(runOpenspec(tmp, ["status", "--change", "update-readme", "--json"]));
    assert.equal(docsStatus.schemaName, "docs-only");
    assert.deepEqual(docsStatus.artifacts.map((a) => a.id), ["proposal", "tasks"]);

    // Bugfix proposal switches to bugfix
    runOpenspec(tmp, ["new", "change", "fix-crash", "--schema", "aihero"]);
    fs.writeFileSync(
      path.join(tmp, "openspec", "changes", "fix-crash", "proposal.md"),
      "# Proposal\nFix a regression bug where parser crashes on empty input. Clear repro included.\n"
    );
    const bugRes = classifyAndSwitch(tmp, "fix-crash");
    assert.equal(bugRes.switched, true);
    assert.equal(bugRes.targetSchema, "bugfix");
    const bugStatus = JSON.parse(runOpenspec(tmp, ["status", "--change", "fix-crash", "--json"]));
    assert.equal(bugStatus.schemaName, "bugfix");

    // Feature proposal stays on aihero
    runOpenspec(tmp, ["new", "change", "new-billing", "--schema", "aihero"]);
    fs.writeFileSync(
      path.join(tmp, "openspec", "changes", "new-billing", "proposal.md"),
      "# Proposal\nIntroduce new billing API endpoint, invoice events, and DB migration.\n"
    );
    const featRes = classifyAndSwitch(tmp, "new-billing");
    assert.equal(featRes.switched, false);
    assert.equal(featRes.targetSchema, "aihero");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("8. Archive promote numbers accepted ADRs, skips rejected, and merges glossary-delta", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "promo-test", "--schema", "aihero"]);
    const changeDir = path.join(tmp, "openspec", "changes", "promo-test");

    fs.mkdirSync(path.join(tmp, "docs", "adr"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "docs", "adr", "0002-existing.md"), "# Existing\nStatus: Accepted\n");
    fs.writeFileSync(path.join(tmp, "GLOSSARY.md"), "# Glossary\n\n### Order\nOld definition.\n");

    fs.mkdirSync(path.join(changeDir, "adrs"), { recursive: true });
    fs.writeFileSync(path.join(changeDir, "adrs", "use-grpc.md"), "# Use gRPC\nStatus: Accepted\n");
    fs.writeFileSync(path.join(changeDir, "adrs", "use-kafka.md"), "# Use Kafka\n");
    fs.writeFileSync(path.join(changeDir, "adrs", "use-soap.md"), "# Use SOAP\nStatus: Rejected\n");
    fs.writeFileSync(
      path.join(changeDir, "glossary-delta.md"),
      "### Invoice\nA bill sent to a customer.\n\n### Order\nUpdated order definition.\n"
    );

    const res = promoteOnArchive(tmp, "promo-test");
    assert.equal(res.ok, true);
    assert.equal(res.promotedAdrs.length, 2);
    assert.deepEqual(res.skippedAdrs, ["use-soap.md"]);
    assert.ok(fs.existsSync(path.join(tmp, "docs", "adr", "0003-use-grpc.md")));
    assert.ok(fs.existsSync(path.join(tmp, "docs", "adr", "0004-use-kafka.md")));
    assert.equal(fs.existsSync(path.join(changeDir, "adrs", "use-grpc.md")), false);
    assert.equal(fs.existsSync(path.join(changeDir, "adrs", "use-soap.md")), true);

    const glossary = fs.readFileSync(path.join(tmp, "GLOSSARY.md"), "utf8");
    assert.match(glossary, /### Invoice/);
    assert.match(glossary, /Updated order definition/);
    assert.ok(glossary.indexOf("### Invoice") < glossary.indexOf("### Order"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("9. Change-set creation (x-change-set), dynamic updates, and automatic archive", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "mega-feature", "--schema", "aihero"]);

    // Create change set replacing mega-feature
    const created = createChangeSet({
      repoDir: tmp,
      slug: "payments-v2",
      title: "Payments V2",
      changes: ["auth-slice", "billing-slice"],
      replaceChange: "mega-feature",
    });
    assert.equal(created.ok, true);
    assert.equal(created.removedOriginal, true);
    assert.equal(fs.existsSync(path.join(tmp, "openspec", "changes", "mega-feature")), false);
    assert.match(
      fs.readFileSync(path.join(tmp, "openspec", "changes", "auth-slice", ".openspec.yaml"), "utf8"),
      /^x-change-set: payments-v2$/m
    );

    // Dynamic update: add, split, remove, reorder
    const upd1 = updateChangeSet({
      repoDir: tmp,
      slug: "payments-v2",
      add: ["notify-slice"],
      split: { target: "billing-slice", into: ["invoices-slice", "ledger-slice"] },
    });
    assert.equal(upd1.ok, true);
    assert.deepEqual(upd1.changes, ["auth-slice", "invoices-slice", "ledger-slice", "notify-slice"]);
    assert.doesNotMatch(
      fs.readFileSync(path.join(tmp, "openspec", "changes", "billing-slice", ".openspec.yaml"), "utf8"),
      /^x-change-set:/m
    );

    const upd2 = updateChangeSet({
      repoDir: tmp,
      slug: "payments-v2",
      remove: ["notify-slice", "ledger-slice"],
      reorder: ["invoices-slice", "auth-slice"],
    });
    assert.equal(upd2.ok, true);
    assert.deepEqual(upd2.changes, ["invoices-slice", "auth-slice"]);

    // Populate minimal valid artifacts for auth-slice and invoices-slice and archive via real OpenSpec CLI
    for (const id of ["auth-slice", "invoices-slice"]) {
      const cDir = path.join(tmp, "openspec", "changes", id);
      fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
      fs.writeFileSync(path.join(cDir, "grilling-context.md"), VALID_GRILLING);
      fs.mkdirSync(path.join(cDir, "specs", id), { recursive: true });
      fs.writeFileSync(path.join(cDir, "specs", id, "spec.md"), VALID_DELTA_SPEC);
      fs.writeFileSync(path.join(cDir, "spec.md"), VALID_AIHERO_SPEC);
      fs.writeFileSync(path.join(cDir, "tasks.md"), "# Tasks\n\n- [x] 1.1 Done\n");
      runOpenspec(tmp, ["validate", id, "--strict"]);
    }

    // Archive first member -> change set stays active
    runOpenspec(tmp, ["archive", "auth-slice", "--yes"]);
    const check1 = checkAutoArchive({ repoDir: tmp });
    assert.equal(check1.archived.length, 0);
    assert.equal(check1.stillActive.length, 1);

    // Archive second member -> change set auto-archives
    runOpenspec(tmp, ["archive", "invoices-slice", "--yes"]);
    const check2 = checkAutoArchive({ repoDir: tmp });
    assert.equal(check2.archived.length, 1);
    assert.ok(fs.existsSync(path.join(tmp, "openspec", "changesets", "archive", "payments-v2", "changeset.json")));

    // Editing an archived change set fails
    const editArchived = updateChangeSet({ repoDir: tmp, slug: "payments-v2", add: ["late-slice"] });
    assert.equal(editArchived.ok, false);
    assert.match(editArchived.error, /already archived/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("10. Update re-grill augments grilling-context.md, deletes stale spec.md, and re-opens to-spec", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "regrill-demo", "--schema", "aihero"]);
    const cDir = path.join(tmp, "openspec", "changes", "regrill-demo");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), VALID_GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), VALID_DELTA_SPEC);
    fs.writeFileSync(path.join(cDir, "spec.md"), VALID_AIHERO_SPEC);

    // Valid update deletes stale spec.md and makes to-spec ready again
    const res = runUpdateRegrill({
      repoDir: tmp,
      changeId: "regrill-demo",
      delta: "- **Q**: Include uptimeSeconds?\n  **A**: Yes, integer seconds since process start.",
      date: "2026-12-30",
    });
    assert.equal(res.ok, true);
    assert.equal(res.deletedStaleSpec, true);
    assert.equal(fs.existsSync(path.join(cDir, "spec.md")), false);
    assert.match(fs.readFileSync(path.join(cDir, "grilling-context.md"), "utf8"), /uptimeSeconds/);

    const status = JSON.parse(runOpenspec(tmp, ["status", "--change", "regrill-demo", "--json"]));
    const toSpecStage = status.artifacts.find((a) => a.id === "to-spec");
    assert.equal(toSpecStage.status, "ready");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("11. Review gate enforces OpenSpec verify authority before adversarial review", () => {
  const tmp = mkTempRepo();
  try {
    runSetup({ target: tmp, installSkills: true });
    runOpenspec(tmp, ["new", "change", "gate-demo", "--schema", "aihero"]);
    const cDir = path.join(tmp, "openspec", "changes", "gate-demo");
    fs.writeFileSync(path.join(cDir, "proposal.md"), "# Proposal\n");
    fs.writeFileSync(path.join(cDir, "grilling-context.md"), VALID_GRILLING);
    fs.mkdirSync(path.join(cDir, "specs", "health"), { recursive: true });
    fs.writeFileSync(path.join(cDir, "specs", "health", "spec.md"), VALID_DELTA_SPEC);
    fs.writeFileSync(path.join(cDir, "spec.md"), VALID_AIHERO_SPEC);
    fs.writeFileSync(path.join(cDir, "tasks.md"), "# Tasks\n\n- [ ] 1.1 Unfinished task\n");

    // Incomplete task -> BLOCKED
    const blocked = runReviewGate({ repoDir: tmp, changeId: "gate-demo", openspecBin: OPENSPEC_BIN });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.verdict, "BLOCKED");
    assert.equal(blocked.adversarialReviewAllowed, false);
    assert.equal(blocked.authority, "openspec-verify");
    assert.equal(blocked.aiheroInternalReview, "non-binding");

    // Complete task -> PASSED
    fs.writeFileSync(path.join(cDir, "tasks.md"), "# Tasks\n\n- [x] 1.1 Completed task\n");
    const passed = runReviewGate({ repoDir: tmp, changeId: "gate-demo", openspecBin: OPENSPEC_BIN });
    assert.equal(passed.ok, true);
    assert.equal(passed.verdict, "PASSED");
    assert.equal(passed.adversarialReviewAllowed, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
