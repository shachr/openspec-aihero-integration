# Deferred work

This document records features deferred from the OpenSpec + AI Hero integration and follow-ups for the repository owner. Each section is self-contained. Remove or update an item when it is picked up.

Three invariants apply throughout this repository:

- Every judgment call is agentic: an agent decides it by following instructions. Scripts perform only structural checks.
- Stock skills are never edited. Vendored AI Hero skills and OpenSpec-managed skills stay unchanged; overrides live in this integration's schemas, presets, CLI, or own skills.
- Every change goes through the OpenSpec flow in the owning slice's change.

# Deferred features

## Agentic evals

### What it is

Evaluations that run an agent on realistic fixtures and assess the quality of its judgment. Six areas need coverage: schema classification and golden-path fit, contract assumptions during grilling, contract assumptions during code review and verify, the Phase 0 split into change sets, retro quality, and glossary membership and cross-references.

### Current behavior

`npm test` runs the behavioral tests in `test/`, which check CLI behavior, files, and the presence of instructions. Those tests do not run an agent to judge whether its decisions are good. Classification is in slice 06 ([PR #6](https://github.com/shachr/openspec-aihero-integration/pull/6), [src/classify-schema.mjs](../src/classify-schema.mjs)); grilling is in slices 03–04 ([src/validate-grilling.mjs](../src/validate-grilling.mjs)); splitting is in slices 08–09 ([src/changeset.mjs](../src/changeset.mjs)); the `verify-and-retro` lifecycle action on `change.apply.completed` is in slice 13 and slice 19; glossary merging is in slice 07.

### Problem or risk

An instruction can still be present and pass every existing test while agents make worse decisions. For example, an agent could classify a new API feature as a bugfix, let an unconfirmed API assumption through code review and verify, or keep the old term in another glossary definition after renaming **Tag Filter** to **Todo Filter**.

### Why it was deferred

Closed [PR #12](https://github.com/shachr/openspec-aihero-integration/pull/12) originally contained a separate deterministic eval suite. Those behavioral tests were moved into the individual slices, and PR #12 was reserved for a future iteration of agentic evals.

### Intended approach and constraints

Use PR #12 for fixture scenarios with clear and ambiguous cases for each of the six areas. Have a reviewing agent score the resulting decisions and transcripts against a written rubric, and use scripts only for setup and structural checks. Use free, open-source tools; do not require paid accounts or API keys. Judgment calls belong to the agent, and scripts perform only structural checks. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- [PR #12](https://github.com/shachr/openspec-aihero-integration/pull/12) (branch `slice/12-integration-evals`)
- [presets/aihero.yaml](../presets/aihero.yaml), [presets/bugfix.yaml](../presets/bugfix.yaml), [presets/docs-only.yaml](../presets/docs-only.yaml)
- [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml) (`proposal` and `grilling`), [grilling glossary delta skeleton](../schemas/aihero/schema.yaml), [retro template](../schemas/aihero/templates/retro.md)

## Extra and unexpected behavior check during verify

### What it is

A check during verification that flags extra or unexpected behavior introduced in the implementation that was not requested in the proposal, specs, or design.

### Current behavior

`openspec-verify-change` verifies that every requirement and scenario in the delta specs is implemented and covered by tests, and that implementation matches design decisions. It does not explicitly audit for unrequested side effects or extra behavior outside the spec.

### Problem or risk

An implementation can pass every scenario test while silently adding unrequested endpoints, flags, or side effects that expand the observable contract.

### Why it was deferred

This is a general verification concern and may belong upstream in OpenSpec's `openspec-verify-change` workflow rather than as a custom integration gate.

### Intended approach and constraints

Evaluate proposing an upstream OpenSpec verify enhancement (or an opt-in verification guideline) that asks the verifying agent to inspect the git diff for behavior outside the specs and design. Keep judgment agentic, never edit stock skills, and make any integration change through the OpenSpec flow.

### References

- [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml) (`apply`)
- [presets/aihero.yaml](../presets/aihero.yaml) (`verify-and-retro`)

## Continuous integration

### What it is

A GitHub Actions workflow that automatically runs the repository's checks on pushes and pull requests, including stacked pull requests whose base is another slice branch.

### Current behavior

The integration has no `.github/workflows/` directory and no pushed CI workflow. Checks are run locally with `npm test`, `npx openspec validate --all --strict`, and `npm run vendor:check`. The closed [PR #12](https://github.com/shachr/openspec-aihero-integration/pull/12) branch contains an earlier `templates/ci-evals.yml`, which runs on pull requests for any base branch and on pushes to `main`.

### Problem or risk

A regression can be pushed unnoticed unless someone runs the checks locally. Because the slices are stacked, a rebase conflict resolved incorrectly in one slice can affect every slice above it. Code review on pull requests in CI is also part of the team's normal development process.

### Why it was deferred

The GitHub CLI token used to push these branches does not have the `workflow` scope, which GitHub requires to push workflow files.

### Intended approach and constraints

The owner or an authorized maintainer pushes the workflow with a token that has the `workflow` scope. Adapt the earlier template to run `npm ci`, `npm test`, strict validation, and the vendor check; consider a matrix for Linux, macOS, and Windows. Make sure the workflow applies to pull requests based on other slice branches. Any automated judgment, such as evaluating agent output, belongs to an agent; scripts perform only structural checks. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- [package.json](../package.json), [scripts/vendor-bump.mjs](../scripts/vendor-bump.mjs)
- Earlier template: [templates/ci-evals.yml](https://github.com/shachr/openspec-aihero-integration/blob/slice/12-integration-evals/templates/ci-evals.yml)
- [README testing guide](../README.md#4-behavioral-tests--dogfooding-guide)

## Requirement drift check

### What it is

An archive preflight that blocks archiving when a requirement that the change modifies (`MODIFIED`), removes (`REMOVED`), or renames (`RENAMED`) has changed in the main specs after the change wrote its delta.

### Current behavior

Changes write delta specs to `openspec/changes/<id>/specs/<capability>/spec.md`. `openspec-aihero archive --repo . --change <id>` checks layout, spec coverage, glossary, Purpose length, change-set order, and validation, then runs the `change.archive.before` actions (`changeset-check-archive-order` for every schema, and `archive-promote` for `aihero`) before calling `openspec archive`. This integration stores no baseline of the requirements when a delta is written and does not compare them at archive. This affects every schema that writes specs.

### Problem or risk

Take one requirement, **Login**. Change A and change B both contain `MODIFIED` versions of **Login**, based on the same original text. A changes the requirement's wording and is archived first. B changes only a scenario and is archived second. OpenSpec replaces the whole requirement block, so B can silently restore the old wording and lose A's change. Removing or renaming a requirement that another change just updated can likewise discard that update. [OpenSpec issue #1246](https://github.com/Fission-AI/OpenSpec/issues/1246) was closed after OpenSpec added a check that aborts when a `MODIFIED` block omits scenarios currently in the main spec; that check does not record a baseline for every kind of requirement change.

### Why it was deferred

Deferred as an edge case. OpenSpec may ship a general drift check natively, which would make a separate integration check unnecessary.

### Intended approach and constraints

First check whether the installed OpenSpec version now detects this drift for all three operations. If not, record a structural baseline, such as a hash or a copy, of each modified, removed, or renamed requirement when the delta is written. Before any promotion or archive, compare that baseline with `openspec/specs/<capability>/spec.md`, and block if it differs, naming the requirement. The agent then reads both versions and decides with the user how to reconcile them. Cover both the terminal wrapper and the agent archive path. Keep scripts to structural comparison and leave reconciliation to the agent. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- [OpenSpec issue #1246](https://github.com/Fission-AI/OpenSpec/issues/1246), [OpenSpec PR #1391](https://github.com/Fission-AI/OpenSpec/pull/1391)
- [src/archive.mjs](../src/archive.mjs), [src/archive-promote.mjs](../src/archive-promote.mjs), [src/update-regrill.mjs](../src/update-regrill.mjs)
- [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml) (`specs`)
- Slice 07 [PR #7](https://github.com/shachr/openspec-aihero-integration/pull/7), slice 08 [PR #8](https://github.com/shachr/openspec-aihero-integration/pull/8), slice 10 [PR #10](https://github.com/shachr/openspec-aihero-integration/pull/10)

## Glossary stale cross-references

### What it is

A check, when archiving a change that renames or removes a glossary term, that finds other active changes whose glossary deltas still refer to that term and asks for those deltas to be fixed first.

### Current behavior

Slice 07's `archive-promote` action (`change.archive.before`, `aihero` only) merges `openspec/changes/<id>/glossary-delta.md` into the root `GLOSSARY.md`. The delta has `ADDED`, `MODIFIED`, `REMOVED`, and `RENAMED Terms`. The merge validates only the delta being archived against the current glossary. Its instruction tells the agent to check bold cross-references after a rename, but nothing inspects other active changes.

### Problem or risk

In the todo dogfood project, `todo-reminders` renamed **Tag Filter** to **Todo Filter** and updated **Tag** to refer to **Todo Filter**. Another active change, `todo-due-dates`, had its own `MODIFIED` entry for **Tag**, whose definition still said **Tag Filter**. `todo-reminders` was archived first. When `todo-due-dates` was archived later, its merge succeeded and wrote the old **Tag Filter** reference back into `GLOSSARY.md`.

### Why it was deferred

Shachar deferred this on 2026-12-30 as an edge case involving out-of-order archives.

### Intended approach and constraints

Before promoting anything, read the current delta's `RENAMED` and `REMOVED` terms and have the agent inspect the glossary deltas of other active changes under `openspec/changes/`, excluding `openspec/changes/archive/`. A script can list those files. The agent judges whether another delta actually refers to the old term, names the affected changes, and asks for them to be fixed before continuing. Do not automatically rewrite other changes. Apply the same check in the terminal wrapper and the agent path. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- Slice 07 [PR #7](https://github.com/shachr/openspec-aihero-integration/pull/7), slice 10 [PR #10](https://github.com/shachr/openspec-aihero-integration/pull/10)
- [src/glossary-delta.mjs](../src/glossary-delta.mjs), [src/archive-promote.mjs](../src/archive-promote.mjs), [src/archive.mjs](../src/archive.mjs)
- `archive-promote` in [presets/aihero.yaml](../presets/aihero.yaml), [grilling glossary delta skeleton](../schemas/aihero/schema.yaml)

## Multi-context glossary (GLOSSARY-MAP.md)

### What it is

Support for repositories with several domain contexts, each with its own glossary. In AI Hero, a root `GLOSSARY-MAP.md` lists the contexts, where each glossary lives, and how the contexts relate, for example `src/ordering/GLOSSARY.md` and `src/billing/GLOSSARY.md`.

### Current behavior

Slice 07 supports only a single root `GLOSSARY.md`. If the repository root contains `GLOSSARY-MAP.md` and the change has a `glossary-delta.md`, `checkGlossaryDelta` fails with `GLOSSARY-MAP.md exists: multi-context glossaries not supported yet`. This stops `openspec-aihero archive`, `openspec-aihero archive-promote`, and `openspec-aihero validate-grilling`. A change without a glossary delta skips this check.

### Problem or risk

A project that already uses multiple contexts cannot archive glossary changes through this integration. Promoting such a delta into the root glossary would put context-specific terms in the wrong place, and the same word can mean different things in different contexts.

### Why it was deferred

The initial implementation was limited to the single-glossary layout that most repositories use. The refusal makes unsupported multi-context repositories fail instead of merging terms into the wrong glossary. The limitation is recorded in the [slice 07 design](../openspec/changes/archive/2026-12-30-archive-promote/design.md).

### Intended approach and constraints

Extend `glossary-delta.md` so a change can identify the target context or contexts. Read `GLOSSARY-MAP.md` to locate the glossaries, merge each delta into its target while preserving untouched bytes, and include every touched glossary in the archive rollback snapshot. The agent decides with the user which context a term belongs to; scripts check paths and structure. Keep the existing single-glossary behavior. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- Slice 07 [PR #7](https://github.com/shachr/openspec-aihero-integration/pull/7), slice 11 [PR #11](https://github.com/shachr/openspec-aihero-integration/pull/11)
- [AI Hero glossary format](../vendor/mattpocock-skills/domain-modeling/GLOSSARY-FORMAT.md), [domain-modeling skill](../vendor/mattpocock-skills/domain-modeling/SKILL.md)
- [src/glossary-delta.mjs](../src/glossary-delta.mjs), [src/archive.mjs](../src/archive.mjs)
- `grilling` in [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml), [templates/domain.md](../templates/domain.md)

## Multi-session retro sources

### What it is

A way for a retrospective to find and read every agent session that contributed to a change, for example by having each workflow stage record its session id in the change folder.

### Current behavior

Slice 12 ([PR #14](https://github.com/shachr/openspec-aihero-integration/pull/14)) vendored AI Hero's `retro` skill, and slice 13 ([PR #15](https://github.com/shachr/openspec-aihero-integration/pull/15)) added retro to the workflow. The `verify-and-retro` instruction in `presets/aihero.yaml` and the apply override in `schemas/aihero/schema.yaml` tell the agent to run `/retro` on the current session after verify passes. The agent writes `openspec/changes/<id>/retro.md`, starting with a `Sources read:` line that lists only what it actually read.

### Problem or risk

Proposal, grilling, implementation, and review can happen in different sessions or after a handoff. If one session grills the change and another archives it, the retro sees only the later session and can miss repeated problems from earlier stages. The agent can still read git history and the change folder, but those do not contain the full earlier conversations.

### Why it was deferred

The first retro implementation assumed, for simplicity, that the whole change happens in a single session. The decision is recorded in the [slice 13 design](../openspec/changes/archive/2026-12-30-retro/design.md).

### Intended approach and constraints

Find a way to reference session sources across Claude Code and Cursor. One suggested approach is for each stage to record its session id, and the tool that owns it, in `openspec/changes/<id>/`. Retro would then read the recorded sessions that are still available and list them under `Sources read:`. The exact format has not been decided. Store references rather than copying full transcripts into the repository, and keep retro findings as proposals only. Recording and listing session references is structural; the agent judges what the sessions show. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- [PR #14](https://github.com/shachr/openspec-aihero-integration/pull/14), [PR #15](https://github.com/shachr/openspec-aihero-integration/pull/15)
- [retro skill](../vendor/mattpocock-skills/retro/SKILL.md), [retro template](../schemas/aihero/templates/retro.md)
- [presets/aihero.yaml](../presets/aihero.yaml), [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml)
- [src/check-layout.mjs](../src/check-layout.mjs): any new file in the change folder must be compatible with its layout rules

## Promotion at sync

### What it is

Promote accepted architecture decision records (ADRs) and merge glossary changes when a change syncs its specs to the main specs, rather than only when the change is archived.

### Current behavior

Slice 07 runs `archive-promote` only on `change.archive.before` for the `aihero` preset. It moves accepted files from `openspec/changes/<id>/adrs/` to numbered `docs/adr/NNNN-<slug>.md` and merges `glossary-delta.md` into root `GLOSSARY.md`. OpenSpec's separate sync workflow merges delta specs without archiving, and it does not trigger this promotion. OpenSpec 2.5.0 has lifecycle hooks for create, apply, progress, and archive, but no sync hook and no sync CLI command.

### Problem or risk

After a user syncs a change and leaves it open, `openspec/specs/` contains the new requirements while `docs/adr/` and `GLOSSARY.md` still lack the corresponding decisions and terms. Another change can then start from an incomplete glossary or miss a recorded decision.

### Why it was deferred

OpenSpec 2.5 has no sync event or sync CLI to attach the promotion to. Revisit this if OpenSpec adds one.

### Intended approach and constraints

When OpenSpec adds a sync lifecycle event or CLI, attach promotion to it through the preset. Make promotion safe to run again at archive so it does not create duplicate ADRs or fail because the glossary delta was already merged, and preserve the existing rollback when a later step fails. Moving files and merging deltas remain structural; glossary membership remains an agent judgment. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- Slice 07 [PR #7](https://github.com/shachr/openspec-aihero-integration/pull/7)
- `archive-promote` in [presets/aihero.yaml](../presets/aihero.yaml)
- [src/archive-promote.mjs](../src/archive-promote.mjs), [src/archive.mjs](../src/archive.mjs), [src/glossary-delta.mjs](../src/glossary-delta.mjs)
- Run `openspec lifecycle actions` to inspect the hooks available in a project.

## Retro enforcement

### What it is

Decide whether an `aihero` change without a retrospective should be prevented from archiving.

### Current behavior

In slice 13, `archive-promote` runs the retro reminder check. If an `aihero` change has no `openspec/changes/<id>/retro.md`, it prints a reminder that `retro.md` is missing and that archive continues, exactly once. Both `openspec-aihero archive` and the agent path that runs `openspec-aihero archive-promote` use this reminder. The script checks only whether the file exists. `bugfix` and `docs-only` changes get no reminder.

### Problem or risk

An agent or user can ignore the reminder and archive the change without recording lessons from it. Making retro mandatory too early, however, would block archives when a retro is unnecessary or impractical.

### Why it was deferred

Retro is new to this integration. Shachar chose a non-blocking reminder for the initial version and decided to revisit enforcement once retro has been used on real changes.

### Intended approach and constraints

Review actual changes to see how often retro is skipped and whether the written retros are useful. Then decide with the user whether to keep the reminder or make a missing `retro.md` block archive before promotion. If it becomes blocking, update both archive paths and the instructions. Whatever is decided, the script should check only existence; the agent judges the content of the retro. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- Slice 13 [PR #15](https://github.com/shachr/openspec-aihero-integration/pull/15)
- [src/retro-reminder.mjs](../src/retro-reminder.mjs), [src/archive-promote.mjs](../src/archive-promote.mjs), [presets/aihero.yaml](../presets/aihero.yaml)
- [Slice 13 design](../openspec/changes/archive/2026-12-30-retro/design.md), [test/13-retro.test.mjs](../test/13-retro.test.mjs)

## Plain openspec archive duplicate-key message

### What it is

Improve the error message shown when someone runs OpenSpec's own archive command on a change whose `.openspec.yaml` contains a duplicate YAML key, without first running the integration's before-archive actions.

### Current behavior

The integration translates duplicate-key errors into a message such as `Duplicate key 'skip_specs' in <file>. Remove the duplicate and keep one entry.` This happens in `openspec-aihero archive` and the `change.archive.before` actions `changeset-check-archive-order` (all schemas) and `archive-promote` (`aihero`). If the agent skips those actions, or a person runs plain `openspec archive <id>`, OpenSpec still refuses, but prints its own generic message beginning `Can't tell which preset the change…`.

### Problem or risk

For example, if a change's `.openspec.yaml` contains `skip_specs: true` twice and the agent runs `openspec archive <id> --yes` directly, the generic error points at the preset rather than naming the duplicate key. The user may look for a problem in the preset configuration. The change is still not archived.

### Why it was deferred

The integration already gives a clear error on its supported terminal and agent paths. Plain `openspec archive` is OpenSpec's own command, and the integration does not modify OpenSpec itself.

### Intended approach and constraints

Check whether a newer OpenSpec release names duplicate keys itself; if not, report or track an upstream improvement. Within this integration, keep steering agents toward the lifecycle actions or `openspec-aihero archive`. Keep the same failure behavior and do not repair the metadata automatically. Detecting a duplicate YAML key is a structural check; any judgment about which duplicate value to keep belongs to the agent and user. Never edit stock skills. Make the change through the OpenSpec flow.

### References

- Slice 07 [PR #7](https://github.com/shachr/openspec-aihero-integration/pull/7), slice 08 [PR #8](https://github.com/shachr/openspec-aihero-integration/pull/8), slice 11 [PR #11](https://github.com/shachr/openspec-aihero-integration/pull/11)
- [src/metadata-error.mjs](../src/metadata-error.mjs), [src/archive.mjs](../src/archive.mjs), [src/archive-promote.mjs](../src/archive-promote.mjs)
- [src/changeset.mjs](../src/changeset.mjs) (`checkArchiveOrder`), [src/setup.mjs](../src/setup.mjs) (`changeset-check-archive-order`)

## Shared scope check and change splitting across skill packs

### What it is

When a second skill pack is adopted, for example [obra/superpowers](https://github.com/obra/superpowers), move Addy Osmani's Phase 0 scope check and the change-split guidance out of the proposal stage in `schemas/aihero/schema.yaml`. Every skill pack should receive this guidance, regardless of which managed preset or schema its changes use.

The project invariant is in the [README](../README.md#reusable-parts-and-managed-presets): reusable, pack-agnostic parts are installed by the installer, either globally or written into the code repository by setup. Managed presets are fetched from the central presets repository, pinned by commit sha. A code repository may add its own local presets with `path:`.

### Current behavior

The integration currently supports one skill pack, AI Hero. Its full workflow is `aihero`, with `bugfix` and `docs-only` as simpler golden-path presets. Only the `proposal` instructions in `schemas/aihero/schema.yaml`, under "Scope check & change-set decomposition (Addy Osmani Phase 0 Scope Check)", tell the agent to consider splitting a large proposal. A proposal should be split when it names distinct capabilities with their own consumers or data, has groups of acceptance criteria that can ship separately, or contains a capability that can change independently. The same section explains `x-change-set` and how to create and update change sets. The agent judges whether a split is needed.

Until a second pack is adopted, this guidance stays where it is as a recorded exception to the invariant.

### Problem or risk

A second skill pack would use its own schemas and presets. Large proposals written with that pack would miss the scope check and could become oversized changes. Copying the same instructions into each pack would let the copies drift.

OpenSpec 2.5 has no include or extends mechanism, and a preset cannot use a schema from another collection. OpenSpec also reads only one `openspec/config.yaml` for the project, so putting every shared instruction directly into that file would make it hard to maintain.

### Why it was deferred

There is only one skill pack today. Moving the instructions now would add moving parts without a second consumer.

### Intended approach and constraints

- **Delivery:** The project's `openspec/config.yaml` supports `rules.<artifact-id>`, a list of additional instructions applied to every schema that has an artifact with that id. Every schema has a `proposal` stage. Have the installer provide the split text, either as a global skill or as a file written by setup, such as `openspec/rules/change-split.md`. Have setup write a one-line `rules.proposal` pointer to that skill or file. Keep detailed instructions in separate files rather than expanding the single project config.
- **Golden paths:** The rule must tell the agent to skip golden-path schemas, such as `bugfix` and `docs-only`, which define simpler workflows.
- **Setup and doctor:** Make setup add the pointer without duplicating it or removing existing user rules, and keep repeated runs byte-stable. Add a doctor check that reports if the file or skill targeted by the pointer does not exist. Doctor performs only this structural check; the agent still decides whether to split a change.
- **Required scope:** Only the scope check and its change-split guidance are required. Remove the moved guidance from the `aihero` proposal stage once the shared delivery works, so it is not duplicated.
- **Keep AI Hero-only:** ADR promotion and glossary merging at archive remain specific to AI Hero. Superpowers supports neither.
- **Optional follow-ups:** Decide only when needed whether to share other pack-agnostic text: the golden-path classification step, verify-first instructions, contract coverage, the retro instruction, and the golden-path preflight duplicated across `bugfix` and `docs-only`.
- **Local development links:** `setup --path` links the managed collection from a local folder. Keep this option for development and testing only, and mark it as such in the CLI help and README. Consider a doctor warning when the managed collection is not linked by `repo` plus `sha`. Do not treat a code repository's own additional local presets, linked with `path:`, as a violation of the invariant.
- Make the change through the OpenSpec flow. Never edit vendored AI Hero skills or OpenSpec-managed skills.

### References

- [README: reusable parts and managed presets](../README.md#reusable-parts-and-managed-presets)
- [schemas/aihero/schema.yaml](../schemas/aihero/schema.yaml) (proposal stage), [schemas/bugfix/schema.yaml](../schemas/bugfix/schema.yaml), [schemas/docs-only/schema.yaml](../schemas/docs-only/schema.yaml)
- [presets/aihero.yaml](../presets/aihero.yaml), [presets/bugfix.yaml](../presets/bugfix.yaml), [presets/docs-only.yaml](../presets/docs-only.yaml)
- [src/setup.mjs](../src/setup.mjs), [src/installer.mjs](../src/installer.mjs), [src/doctor.mjs](../src/doctor.mjs), [src/cli.mjs](../src/cli.mjs)
- [src/changeset.mjs](../src/changeset.mjs), [src/archive-promote.mjs](../src/archive-promote.mjs)
- Slice 08 [PR #8](https://github.com/shachr/openspec-aihero-integration/pull/8), slice 14 [PR #16](https://github.com/shachr/openspec-aihero-integration/pull/16)

## Setup does not recognize differently cased agent instruction files

### What it is

Make setup detect an existing agent instruction file whose name differs only in letter case from `AGENTS.md`, such as `agents.md` or `Agents.md`, and warn the user with a suggestion to rename it.

### Current behavior

In `src/agent-pointers.mjs`, `prepareAgentPointers` always reads and writes the exact paths `AGENTS.md` and `CLAUDE.md`. On a case-sensitive filesystem such as Linux, a repository that already has `agents.md` gets a separate new `AGENTS.md`, leaving two instruction files. On the default case-insensitive filesystems of macOS and Windows, setup writes into the existing file and keeps its original filename case. A Linux teammate checking out that repository can then have a `CLAUDE.md` containing `@AGENTS.md`, which does not find `agents.md`.

### Problem or risk

Agent instructions become split across files or silently unreadable depending on the operating system. The doctor pointer check also looks for the exact filenames, so it may not explain the mismatch clearly.

### Why it was deferred

The owner deferred this as an edge case. Most repositories use the standard uppercase filename.

### Intended approach and constraints

Compare the entries in the repository's root directory listing with the expected filenames, case-insensitively. If a differently cased file exists, print a warning that names the actual filename and suggests renaming it to the standard name with a command such as `git mv agents.md AGENTS.md`. Do not rename or delete the user's file automatically. Comparing directory entries works on both case-sensitive and case-insensitive filesystems; `fs.existsSync` alone does not. Add behavioral tests for lowercase, mixed-case, and standard names. Renaming a file on a case-insensitive filesystem may require an intermediate temporary name.

### References

- [src/agent-pointers.mjs](../src/agent-pointers.mjs), [src/doctor-repo.mjs](../src/doctor-repo.mjs), [src/setup.mjs](../src/setup.mjs)
- [test/01-openspec-aihero-setup.test.mjs](../test/01-openspec-aihero-setup.test.mjs)
- [PR #17](https://github.com/shachr/openspec-aihero-integration/pull/17), which made setup preserve more existing user files

## Classifier rewrites change metadata with duplicate keys

### What it is

Make `openspec-aihero classify-schema` refuse to switch or promote a change when its `.openspec.yaml` contains duplicate YAML keys, such as two `preset:` or `skip_specs:` entries.

### Current behavior

`switchChangeSchema` and `promoteToAihero` in `src/classify-schema.mjs` read `.openspec.yaml` as text and replace or remove individual lines with regular expressions, without first checking for duplicate keys. They rewrite the file even if duplicates remain. Archive checks detect the problem later. The promotion path in `src/archive-promote.mjs` and `src/changeset.mjs` uses `duplicateMetadataError` from `src/metadata-error.mjs` to refuse before changing anything.

### Problem or risk

The rewrite changes only some occurrences, so the file can still have an ambiguous preset or skip-specs setting. The user sees an apparently successful classification and discovers the error only at review or archive time. Dogfood runs 12 and 13 found this behavior.

### Why it was deferred

It was recorded as deferred work after those dogfood runs. The later archive checks still catch duplicate keys before a change is archived.

### Intended approach and constraints

Before writing anything in either switching or promotion, call `duplicateMetadataError`. If it reports duplicates, return a clear error naming the file and duplicate keys and leave `.openspec.yaml` and any tasks unchanged, as the archive checks do. The user or agent decides which duplicate entry to keep; the script should not choose. Add behavioral tests for switching and promotion, and confirm that ordinary metadata files still switch and promote as before.

### References

- [src/classify-schema.mjs](../src/classify-schema.mjs), [src/metadata-error.mjs](../src/metadata-error.mjs)
- [src/archive-promote.mjs](../src/archive-promote.mjs), [src/archive.mjs](../src/archive.mjs)
- [PR #11](https://github.com/shachr/openspec-aihero-integration/pull/11) (duplicate-key messages), [PR #16](https://github.com/shachr/openspec-aihero-integration/pull/16) (classifier uses linked presets)

## Change sets accept presets the repository has not enabled

### What it is

Make `openspec-aihero changeset create --preset <name>` and `openspec-aihero changeset update --preset <name>` refuse a preset that is not enabled by the repository's linked presets.

### Current behavior

A repository's `openspec/config.yaml` links preset collections, and each link's `use:` list names the enabled presets. `src/classify-schema.mjs` loads only those presets and refuses to switch a change to any other one. `createChangeSet` and `updateChangeSet` in `src/changeset.mjs` do not perform that check: `setChangeSetField` writes the given preset, or the default `aihero`, into the `.openspec.yaml` of each new child change. OpenSpec rejects an unavailable preset only when a later command resolves that child change.

### Problem or risk

A user can create a change set that reports success but contains changes whose workflow cannot be resolved. Creation can also commit and remove a replaced source change, so discovering the invalid preset afterwards makes recovery harder. The children may also use a workflow the repository intentionally disabled.

### Why it was deferred

The linked-preset fix in slice 14 was kept small and focused on the classifier, which was the only command reading the bundled schemas for repository decisions. The changeset gap was reported as a follow-up.

### Intended approach and constraints

Before creating or changing any files, check the preset for newly created children against the same linked presets the classifier uses, through `loadAvailableSchemas` in `src/classify-schema.mjs`. If the preset is not enabled, refuse without changes and name the available presets. If the repository has no linked presets or the collection cannot be resolved, return a clear error with a fix. Existing children keep their current metadata, so grouping only existing changes or checking an archive need not require a new preset; decide this case explicitly in the implementation. Add behavioral tests for create, update (add and split), default `aihero`, and refusal before any commit or deletion.

### References

- [src/changeset.mjs](../src/changeset.mjs), [src/classify-schema.mjs](../src/classify-schema.mjs)
- [test/08-change-set-support.test.mjs](../test/08-change-set-support.test.mjs), [test/09-dynamic-changeset-updates.test.mjs](../test/09-dynamic-changeset-updates.test.mjs), [test/14-classifier-linked-presets.test.mjs](../test/14-classifier-linked-presets.test.mjs)
- [PR #8](https://github.com/shachr/openspec-aihero-integration/pull/8), [PR #9](https://github.com/shachr/openspec-aihero-integration/pull/9), [PR #16](https://github.com/shachr/openspec-aihero-integration/pull/16)

## Setup fails after the global-skills warning when a required skill is still missing

### What it is

Decide how `openspec-aihero setup` and `openspec-aihero doctor` behave when OpenSpec refuses to refresh shared global skills and that refusal also leaves a required OpenSpec skill uninstalled.

### Current behavior

When `openspec update` refuses because global `openspec-*` skills could not be verified or contain edits, setup finishes the repository setup and prints a warning (slice 21). `openspec init --tools claude,cursor` does not install `openspec-verify-change`; only `openspec update` does. If the refusal blocks that update, setup prints the warning, then doctor reports `[FAIL] openspec-workflows: Required OpenSpec skills or commands are missing: verify (claude, cursor)` and setup exits 1. The warning's "This repository is set up" then contradicts the failure.

### Problem or risk

The user sees a success-sounding warning followed by a failure, and the doctor failure does not point back to the refused update as the cause.

### Why it was deferred

The owner chose to keep doctor unchanged for slice 21 and track this separately.

### Intended approach and constraints

Options considered: keep the failure but reword the warning when a required skill is missing; downgrade a doctor failure caused only by missing OpenSpec workflow skills to a warning after the refusal; or have doctor itself detect and report unverifiable global skills with the same fix advice. Decide with the owner before building. Never pass `--force` to `openspec update` on the user's behalf.

### References

- [src/setup.mjs](../src/setup.mjs), [src/workflows.mjs](../src/workflows.mjs)
- [test/24-setup-global-skills-warning.test.mjs](../test/24-setup-global-skills-warning.test.mjs)
- [PR #23](https://github.com/shachr/openspec-aihero-integration/pull/23)

# Owner follow-ups (not code)

## Merge the stacked pull requests

### What it is

The repository owner merges all stacked pull requests into `main` in `shachr/openspec-aihero-integration`, after first enabling GitHub's **Automatically delete head branches** setting. This is short-term work: **remove this item once the stack is fully merged**, and update or remove the links to it from README.md, AGENTS.md, and docs/capability-map.md. Agents never merge.

### Current behavior

The integration is delivered as stacked pull requests. Each slice builds on the previous one, and each pull request after the first targets the branch of the slice below it. The pull requests were still open when this list was recorded. The PR numbers do not follow the slice order because some slices were added or rearranged.

Merge from the bottom of the stack to the top, in this verified order:

| Order | Pull request | Branch |
| --- | --- | --- |
| 1 | [#13](https://github.com/shachr/openspec-aihero-integration/pull/13) | `slice/00-global-installer` |
| 2 | [#1](https://github.com/shachr/openspec-aihero-integration/pull/1) | `slice/01-openspec-aihero-setup` |
| 3 | [#2](https://github.com/shachr/openspec-aihero-integration/pull/2) | `slice/02-change-folder-layout` |
| 4 | [#3](https://github.com/shachr/openspec-aihero-integration/pull/3) | `slice/03-grilling-context-artifact` |
| 5 | [#4](https://github.com/shachr/openspec-aihero-integration/pull/4) | `slice/04-contract-grilling-rules` |
| 6 | [#5](https://github.com/shachr/openspec-aihero-integration/pull/5) | `slice/05-schema-stages` |
| 7 | [#6](https://github.com/shachr/openspec-aihero-integration/pull/6) | `slice/06-golden-path-classification` |
| 8 | [#7](https://github.com/shachr/openspec-aihero-integration/pull/7) | `slice/07-archive-promote` |
| 9 | [#8](https://github.com/shachr/openspec-aihero-integration/pull/8) | `slice/08-change-set-support` |
| 10 | [#9](https://github.com/shachr/openspec-aihero-integration/pull/9) | `slice/09-dynamic-changeset-updates` |
| 11 | [#10](https://github.com/shachr/openspec-aihero-integration/pull/10) | `slice/10-update-regrill` |
| 12 | [#11](https://github.com/shachr/openspec-aihero-integration/pull/11) | `slice/11-review-gate` |
| 13 | [#14](https://github.com/shachr/openspec-aihero-integration/pull/14) | `slice/12-vendor-bump` |
| 14 | [#15](https://github.com/shachr/openspec-aihero-integration/pull/15) | `slice/13-retro` |
| 15 | [#16](https://github.com/shachr/openspec-aihero-integration/pull/16) | `slice/14-classifier-linked-presets` |
| 16 | [#17](https://github.com/shachr/openspec-aihero-integration/pull/17) | `slice/15-safe-fixes` |
| 17 | [#18](https://github.com/shachr/openspec-aihero-integration/pull/18) | `slice/16-reuse-invariant` |
| 18 | [#19](https://github.com/shachr/openspec-aihero-integration/pull/19) | `slice/17-agent-context` |
| 19 | [#20](https://github.com/shachr/openspec-aihero-integration/pull/20) | `slice/18-grilling-contracts` |
| 20 | [#21](https://github.com/shachr/openspec-aihero-integration/pull/21) | `slice/19-intent-specs-criteria` |
| 21 | [#22](https://github.com/shachr/openspec-aihero-integration/pull/22) | `slice/20-split-workflow` |

[PR #12](https://github.com/shachr/openspec-aihero-integration/pull/12) (`slice/12-integration-evals`) is closed and reserved for [agentic evals](#agentic-evals). It is not part of this stack. If later slices are added, append them to this list.

Until the stack is merged, target repositories must pin presets with `--sha` to the full commit of the branch being used, because `main` does not yet contain the presets.

### Problem or risk

When a lower pull request is merged, the next pull request must become based on `main`. If its base remains the previous slice's branch, the next change could be merged into that branch instead of `main`, and the owner has to retarget each pull request manually.

Squashing or rebasing rewrites commits. Later stacked pull requests still contain the original commits, so they show duplicate changes or conflicts.

Running `openspec preset update` before the stack is merged moves the preset pin to the HEAD of `main`, which does not contain the presets until then.

### Why it was deferred

Merging the stack and changing this GitHub repository setting are owner actions, not code changes. They were left until the slices were ready to be delivered together.

### Intended approach and constraints

1. Before merging anything, open the repository's **Settings → General → Pull Requests** and enable **Automatically delete head branches**. When a merged branch is deleted, GitHub retargets the next stacked pull request to `main`. This setting applies to all merged branches in the repository.
2. Merge the first unmerged pull request in the order above with **Create a merge commit**. Do not use **Squash and merge** or **Rebase and merge**. A merge commit preserves the original commits that later stacked pull requests are built on.
3. Wait until the next pull request is based on `main`, and confirm this before merging it.
4. Repeat until every pull request in the stack is merged.
5. After merging, follow [tag a release and pin the merged preset](#tag-a-release-and-pin-the-merged-preset).
6. Remove this item and any links pointing to it.

Until the whole stack is merged, pin presets with `--sha` and do not run `openspec preset update`. No code change is needed. If a code change results, follow the OpenSpec flow, keep judgment calls agentic, and leave stock skills unedited.

### References

- [Repository settings](https://github.com/shachr/openspec-aihero-integration/settings)
- [Pull requests](https://github.com/shachr/openspec-aihero-integration/pulls)
- [README: preset pinning](../README.md#2-link-a-target-repository-preset-pinning--change-management)
- [Tag a release and pin the merged preset](#tag-a-release-and-pin-the-merged-preset)

## Verify installation on Windows and macOS

### What it is

Have a Windows teammate run the full install, setup, doctor, and uninstall check, and run the same check on macOS.

### Current behavior

Slice 00 ([PR #13](https://github.com/shachr/openspec-aihero-integration/pull/13)) implements platform-specific installation paths, and slice 01 ([PR #1](https://github.com/shachr/openspec-aihero-integration/pull/1)) implements setup and doctor. The installation manifest is stored under `%LOCALAPPDATA%\openspec-aihero` on Windows and `~/Library/Application Support/openspec-aihero` on macOS. Development and test runs have taken place on Linux. The README lists Linux and macOS as the primary platforms.

### Problem or risk

Platform differences in paths, shells, executable lookup, and line endings may not appear in Linux tests. For example, Windows launches some commands through `.cmd` shims, and a faulty uninstall could delete the wrong skill files or leave installed files behind.

### Why it was deferred

This requires access to Windows and macOS machines and a person to confirm the behavior there; it is not a code change.

### Intended approach and constraints

On each platform, in a disposable test repository, run `npm i -g github:shachr/openspec-aihero-integration#<tag-or-branch>`, `openspec-aihero install`, `openspec-aihero setup --target . --sha <full-40-char-commit-sha>` (or `--path <integration-repo>`), `openspec-aihero doctor`, and `openspec-aihero uninstall`. Run setup twice and confirm that `openspec/config.yaml` stays unchanged. Confirm that uninstall removes only files owned by the integration. Record the operating system, versions, and output. Fix any failure through the OpenSpec flow, keeping judgment calls agentic and scripts structural, and never edit stock skills.

### References

- [README](../README.md#supported-platforms)
- [PR #13](https://github.com/shachr/openspec-aihero-integration/pull/13), [PR #1](https://github.com/shachr/openspec-aihero-integration/pull/1)
- [src/installer.mjs](../src/installer.mjs), [src/setup.mjs](../src/setup.mjs), [src/doctor.mjs](../src/doctor.mjs), [src/platform.mjs](../src/platform.mjs)
- [Slice 00 design](../openspec/changes/archive/2026-12-30-global-installer/design.md)

## Tag a release and pin the merged preset

### What it is

After the stacked pull requests are merged, create a release tag, install the CLI from that tag, and pin target repositories to the resulting commit on `main`.

### Current behavior

Users install the CLI with `npm i -g github:shachr/openspec-aihero-integration#<tag>`. Each target repository separately pins the preset in `openspec/config.yaml` through `openspec-aihero setup --target . --sha <full-40-char-commit-sha>`. During development, dogfood projects were linked to local paths or to individual slice commits.

### Problem or risk

Installing from a moving branch does not give users a stable version. A preset pinned to a slice branch commit can stop resolving if that branch is deleted after merging, especially because merging or squashing can change commit hashes.

### Why it was deferred

A release can only be tagged after the stack is merged into `main`, and publishing a release is an owner action.

### Intended approach and constraints

Once all slices are merged, take the full commit SHA of `main`, create and push a release tag for it, and install with `npm i -g github:shachr/openspec-aihero-integration#<tag>`. Run `openspec-aihero install` (or `openspec-aihero update` on an existing installation), then run `openspec-aihero setup --target . --sha <merged-main-sha>` in each target repository and `openspec-aihero doctor`. Commit the target repository's updated `openspec/config.yaml`. No code change is needed. Any later fix goes through the OpenSpec flow, keeps judgment calls agentic, and leaves stock skills unedited.

### References

- [README](../README.md)
- [Releases](https://github.com/shachr/openspec-aihero-integration/releases)
- [src/setup.mjs](../src/setup.mjs), [src/installer.mjs](../src/installer.mjs), [setup skill](../skills/openspec-aihero-setup/SKILL.md)
