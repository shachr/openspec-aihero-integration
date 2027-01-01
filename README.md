# openspec-aihero-integration

Integrates **OpenSpec (2.5.0+)** with **AI Hero** (Matt Pocock's engineering skills, `github.com/mattpocock/skills`) for Claude Code and Cursor via:

1. **One global CLI (`openspec-aihero`)** installed once per machine from GitHub (free, no npm publishing).
2. **One OpenSpec preset collection** (`presets/aihero.yaml`, `presets/bugfix.yaml`, `presets/docs-only.yaml`, plus `schemas/`) linked by commit SHA in each target repo's `openspec/config.yaml`.
3. **Reusable preset configuration** — schemas and skill files stay in the integration package; setup writes only the preset link and agent guidance into a target repository. Upstream AI Hero skills and OpenSpec-managed `openspec-*` skills and commands remain unmodified; workflow overrides live inside schema and preset `instruction` fields.

## Contributing and project history

- [AGENTS.md](AGENTS.md): working rules for agents and humans contributing to this repository.
- [Original capability map](docs/capability-map.md): the owner's initial plan for the slices.
- [Merging the stack](https://github.com/shachr/openspec-aihero-integration/issues/39): the implemented slices in merge order and the owner's temporary instructions for merging them.

## 1. Install, Update, and Uninstall the Global CLI

### Install once per machine

```bash
npm i -g github:shachr/openspec-aihero-integration#<tag-or-branch>
openspec-aihero install
openspec-aihero doctor
```

- `openspec-aihero install` installs the pinned, unchanged upstream AI Hero skills (`mattpocock/skills@558baad`) plus `openspec-aihero-setup` globally into `~/.claude/skills` and `~/.cursor/skills`.
- Ownership is recorded with SHA-256 hashes in a manifest under:
  - **Linux / XDG**: `$XDG_DATA_HOME/openspec-aihero/manifest.json` (default `~/.local/share/openspec-aihero/manifest.json`)
  - **macOS**: `~/Library/Application Support/openspec-aihero/manifest.json` (unless `XDG_DATA_HOME` is set)
  - **Windows**: `%LOCALAPPDATA%\openspec-aihero\manifest.json` (not XDG). Home for `~/.claude`, `~/.cursor`, and `~/.agents` is `%USERPROFILE%`.
- `install` refuses to clobber same-named skills it did not install unless `--force` is passed.

### Update

```bash
npm i -g github:shachr/openspec-aihero-integration#<new-tag>
openspec-aihero update
openspec-aihero doctor
```

`update` replaces **only** manifest-owned files and prints added/updated/unchanged/removed counts.

### Uninstall

```bash
openspec-aihero uninstall
npm uninstall -g openspec-aihero-integration
```

`uninstall` deletes **only** the exact files listed in the manifest (plus the manifest itself), leaving user-created skills untouched.

## 2. Link a Target Repository (Preset Pinning & Change Management)

Each target repository pins the preset collection by full commit SHA in `openspec/config.yaml`:

```yaml
# min-cli-version: 0.1.0
presets:
  - repo: https://github.com/shachr/openspec-aihero-integration
    sha: <full-40-char-commit-sha>
    use: [aihero, bugfix, docs-only]
```

Run the globally installed `openspec-aihero-setup` skill or CLI inside the target repo:

```bash
openspec-aihero setup --target . --sha <full-40-char-commit-sha>
# Or for local testing before pushing:
openspec-aihero setup --target . --path /path/to/openspec-aihero-integration
```

The `use:` list selects which presets from that collection the repository enables. Set it with `openspec-aihero setup --use aihero,bugfix` (a comma-separated list). A new link defaults to `aihero,bugfix,docs-only`; rerunning setup without `--use` keeps the existing selection and adds `aihero` if it is missing. A relative `path:` in `openspec/config.yaml` is resolved from the `openspec/` folder. OpenSpec downloads pinned commits into its global data directory; `openspec-aihero classify-schema` reads the same resolved collection.

### Setup, agent guidance, and diagnostics

`openspec-aihero setup` does not install a PreToolUse hook. `openspec-aihero check-layout --repo . --change <id>` is a repository audit: it fails on a root `.scratch/`, leaked root `grilling-context.md` or `glossary-delta.md`, `openspec/changes/<id>/specs/design.md`, a stray `spec.md` at the change root, numbered ADRs in the change folder, or tickets outside `openspec/changes/<id>/tickets/`. The preset runs it as an auto `change.apply.before` action (`apply-preflight`), and the `openspec-aihero archive` preflight runs it too.

When setup runs `openspec update` and OpenSpec refuses to refresh shared global `openspec-*` skills that it cannot verify or that contain edits, setup still finishes setting up the repository and exits 0. It prints a `WARNING:` that lists the affected files, says the repository is set up but the shared global skills were not refreshed, and tells you to review those files and run `openspec update --force` yourself if you want OpenSpec's versions. That command discards local edits in those files and affects every repository on the machine. Setup has no flag that passes `--force` to OpenSpec. Other `openspec update` failures still fail setup.

Setup creates `docs/agents/issue-tracker.md` and `docs/agents/domain.md` when they are missing. It leaves an existing `domain.md` and an existing compatible `issue-tracker.md` unchanged unless `--force` is passed. An incompatible `issue-tracker.md` stops setup unless `--force` is passed.

Setup also adds or updates a pointer to `docs/agents/issue-tracker.md` in both `AGENTS.md` and `CLAUDE.md`, creating either file when it is missing. A `CLAUDE.md` that imports `@AGENTS.md` is left as written. Setup prints doctor failures and warnings with their `Fix:` commands and exits non-zero when doctor fails.

- `openspec-aihero doctor --global` runs machine checks only.
- In a repository, `openspec-aihero doctor` fails if `propose`, `apply`, `update`, `archive`, or `verify` is missing for Claude Code or Cursor, and warns if `explore` or `sync` is missing. `doctor --global` checks the machine-global locations. Setup enables any missing workflows, keeps workflows already enabled, sets profile `custom`, and runs `openspec update`. If a workflow is still missing, run `openspec-aihero doctor` (or `openspec-aihero doctor --global`) and use its `Fix:` command. The command keeps the currently enabled workflows in their existing order and appends only the missing required workflows. On Windows it uses PowerShell-safe quoting. If doctor cannot read the current workflows, it says so and points to `openspec-aihero setup`.

**Change-management model**:
- **Repo owners** upgrade their workflow by bumping `sha:` in `openspec/config.yaml` in a normal pull request (or running `openspec preset update`).
- **Developers** pin their machine's CLI version via the GitHub tag (`npm i -g github:shachr/openspec-aihero-integration#<tag>`). `openspec-aihero doctor` verifies both the preset link and that the installed CLI meets the repo's required minimum version.

## 3. Workflow (`aihero` Preset)

1. **`proposal`**: Uses OpenSpec 2.5.0's vanilla proposal template and instruction verbatim, followed by golden-path routing and Addy Osmani's Phase 0 scope check. The agent asks the user only when golden-path routing or a split hinges on something it cannot infer, or when proposing a split (the user approves the split). The agent judges the proposal against each golden-path schema's match criteria and disqualifiers, listed by `openspec-aihero classify-schema`, states a one-line reason, and switches with `openspec-aihero classify-schema --change <id> --schema <name> --reason "<text>"`, staying on `aihero` when in doubt. If no golden path matches and Addy Osmani's Phase 0 Scope Check triggers, split into a change set via `openspec-aihero changeset create` (`x-change-set: <slug>` in `.openspec.yaml`). Active change sets stay editable via `openspec-aihero changeset update`. Splitting follows a 7-step workflow (commit original, propose children/dependencies/build order, allocation table for grilling decisions/ADRs/glossary terms, single-reply user confirmation, move items into children with settled grilling decisions, verify with `openspec-aihero changeset check-split`, and delete the original without archiving). Nested splits stay flat in the same change set, and the change-set README records Purpose, Out of scope, Children, Build order (including parallel steps), and Split history. The folder location is the only state: `openspec/changesets/<slug>` is active and `openspec/changesets/archive/<slug>` is archived. Splitting a change removes its source folder if it contains only `.openspec.yaml` and/or `proposal.md`; otherwise the command keeps it (`retainedOriginal` / `retainedSplitSource`) until its grilling decisions, ADRs, and glossary terms are moved into the children and `openspec-aihero changeset check-split` passes; then `openspec-aihero changeset finalize-split --repo . --original <orig>` runs check-split again and deletes the original only on success. A split requires `--plan <plan.json>` that gives every child a non-empty `responsibility`, and fails naming any child without one. When the original folder is already gone, `changeset check-split` without `--commit` reads it from the pre-split commit recorded in Split history.
2. **`grilling`**: Single stage invoking unchanged AI Hero `/grilling` and `/domain-modeling` (`/grill-with-docs`), with only two overrides: output paths inside `openspec/changes/<id>/` (`grilling-context.md`, optional `glossary-delta.md`, unnumbered `adrs/<slug>.md`) and output formats (ADDED/MODIFIED/REMOVED/RENAMED glossary terms, unnumbered ADRs). Observable contracts follow Hyrum's Law: for each thing the change touches, the agent explores producers and consumers and asks about any the user hasn't addressed, recording untouched contracts on a Not affected line. `grilling-context.md` has `## Session log` only: every round verbatim, with recommended answers labeled `Recommended:` and the user's reply; the last round is the closing shared-understanding confirmation. The Phase 0 scope check runs again at the end of grilling. Verified structurally via `openspec-aihero validate-grilling`.
3. **`specs`**: OpenSpec 2.5.0's vanilla specs instruction and template verbatim, plus grounding specs in `grilling-context.md` and writing concrete scenarios with real values for observable decisions (API/interface, errors, SLA, consumer-facing events, behavior).
4. **`design`**: Synthesizes `openspec/changes/<id>/design.md` using AI Hero's `/to-spec` template verbatim (no Source line and no OpenSpec coverage section), with exactly three overrides: `grilling-context.md` replaces the conversation as input (plus reading delta specs), output goes to `design.md` at the change root instead of the issue tracker, and no publishing or triage label. Internal decisions (DB and migration, rollout and flags, observability) go under `## Implementation Decisions`, with post-release checks under `## Testing Decisions`; every confirmed grilling decision that isn't a spec scenario appears there. Mid-change updates via `openspec-update-change` run `openspec-aihero update-regrill` (appends round, deletes stale `design.md`, requires committed tickets in git, re-runs `/to-spec`). Tickets are then updated under these rules: done tickets are frozen (add a rework ticket instead), not-started tickets may be rewritten, obsolete ones get `Status: superseded` with a one-line reason and plain bullets instead of checkboxes, new tickets are numbered after the highest existing NN, and in-progress tickets need the user's decision first. `openspec-aihero check-tickets --repo . --change <id> [--base <ref>]` enforces this by comparing tickets against git `HEAD` (or the given ref).
5. **`tickets`**: Breaks `design.md` into vertical-slice local ticket files under `openspec/changes/<id>/tickets/NN-<slug>.md` using stock AI Hero ticket format. After writing tickets, the agent compares every delta-spec requirement against the tickets' `What to build` and acceptance criteria and adds or fixes tickets for any gap. `openspec-aihero check-spec-coverage --repo . --change <id>` checks `design.md`'s to-spec headings (with at least one user story).
6. **`apply`**: Follows unchanged AI Hero `implement-spec/SKILL.md`, including its stock `code-review` step (fixing its findings), while opening at most a draft PR (never a regular PR, never marking ready for review). Then `openspec-verify-change` runs: code gaps are fixed and re-verified; wrong or ambiguous specs/design escalate to the user via `openspec-update-change`; anything still failing after one fix escalates to the user. Once verify passes, `/retro` runs on the current session and writes proposals to `openspec/changes/<id>/retro.md`.
7. **`archive`**: To archive from the terminal, run `openspec-aihero archive --repo . --change <id>` (add `--yes` to confirm). It runs the before actions, then `openspec archive`, then the completed actions, stopping if any step fails:
   - `change.archive.before` (`auto`): `openspec-aihero archive-promote` numbers/moves accepted ADRs to `docs/adr/` and merges `glossary-delta.md` into `GLOSSARY.md` in place, preserving the AI Hero glossary format. An ADDED term under a `###` subheading in `## ADDED Terms` is placed under that subheading; an ungrouped ADDED term is placed under `## Language`, before the first subheading.
   - `change.archive.completed` (`auto`): `openspec-aihero changeset check-archive` moves completed change sets to `openspec/changesets/archive/<slug>`. Without `--json`, that command prints `<n> of <m> archived in <slug>; next: <id>`, or that the set was archived. Before archive, the preflight warns and asks for confirmation when an earlier member of the change set is still unarchived. A non-interactive run without `--yes` stops and tells you to confirm with the user and rerun without `--yes`. Setup writes `changeset-check-archive-order` on `change.archive.before`, which tells the agent to run `openspec-aihero changeset check-archive-order --repo . --change <id>` and confirm with the user. Archive also refuses a new capability spec whose `## Purpose` is shorter than 50 characters.

### Vanilla OpenSpec drift

The `aihero`, `bugfix`, and `docs-only` schemas keep OpenSpec 2.5.0's vanilla instructions and templates verbatim and add integration rules below them. `schemas/vanilla-source.json` records the OpenSpec version, source files, and SHA-256 hashes. `npm test` fails and `openspec-aihero doctor` prints a warning if the installed OpenSpec vanilla files or instructions change, so the copies cannot silently go stale.

## 4. Behavioral Tests & Dogfooding Guide

Run the CLI + OpenSpec behavioral test suite locally in a fresh isolated home and XDG directories. Use a subshell so these settings do not change the rest of your terminal:

```bash
(
  T=$(mktemp -d /tmp/openspec-tests-XXXXXX)
  mkdir -p "$T/home" "$T/config/openspec" "$T/data"
  export HOME="$T/home" XDG_CONFIG_HOME="$T/config" XDG_DATA_HOME="$T/data" OPENSPEC_TELEMETRY=0
  unset OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR OPENSPEC_AIHERO_CURSOR_SKILLS_DIR
  cat > "$XDG_CONFIG_HOME/openspec/config.json" <<'JSON'
{"featureFlags":{},"profile":"custom","workflows":["propose","explore","apply","update","sync","archive","verify"]}
JSON
  npm test
)
```

OpenSpec refuses to overwrite shared `openspec-*` skills that it cannot verify or that contain edits. `npm test` loads `test/helpers/isolate-openspec-env.mjs` first, which gives the run its own `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, and `XDG_STATE_HOME`, seeded like the configuration above, so plain `npm test` no longer depends on your environment. The isolated run below is still recommended. Do not fix test failures by overwriting or deleting your normal skills.

The configuration above selects the custom profile with all workflows before any test starts, which avoids the initial failure seen in a completely empty environment. Without that configuration, the first run in a completely fresh environment had 140 of 143 tests pass because three tests hit the shared-skills error; a second run in the same environment passed all 143. With the configuration above, all 143 tests passed on the first run.

Then run `npx openspec validate --all --strict` from this repository to validate every current specification and active change.

**Dogfooding**: after each round of changes, follow the [dogfooding guide](docs/dogfooding.md). It describes how to install the exact branch in an isolated environment, run the full workflow in a fresh todo app, and report the results.

## Bumping vendored AI Hero skills

Vendored AI Hero skills and OpenSpec's own `openspec-*` skills and commands are never edited. Put every override in this project's OpenSpec schema, preset, CLI, or `openspec-aihero-setup` skill.

To move the vendored skills to a new upstream commit:

1. Run `npm run vendor:bump -- <full-40-character-commit-sha>`. The script fetches that commit from `github.com/mattpocock/skills`, copies the same skill directories byte-for-byte, and regenerates `vendor/mattpocock-skills/MANIFEST.json` and `src/upstream-pin.mjs` (the pin used by doctor). It also updates the commit reference in the README. Pass `--source <git-url-or-path>` to use a local clone or mirror.
2. Run `npm run vendor:check` to verify the vendored files against the pinned upstream commit. It fails if any file is missing, extra, or different.
3. Review `git diff`, including any upstream changes that conflict with this project's overrides, then run `npm test` and `openspec validate --all --strict`.
4. Commit the result in a pull request. Users receive the new skills after upgrading the CLI and running `openspec-aihero update`.

## Golden-path classification

The agent classifies each proposal and decides whether a golden-path change still fits. The CLI provides only the mechanics:

Listing, switching, and promotion use only the presets linked in the repository's `openspec/config.yaml` and listed in `use:`. The CLI first runs `openspec lifecycle actions --json`, which lets OpenSpec validate the links and download any missing pinned collection. It then reads schema descriptions from OpenSpec's cache for that commit or from the linked local folder. Switching refuses a preset that is not enabled and names the available ones; promotion requires both the current golden-path preset and `aihero` to be linked.

The classifier does not fall back to the schemas bundled with the installed CLI. It also ignores repository-local `openspec/schemas/` files, because OpenSpec reads the preset collection's schema for changes that use a linked preset. If no presets are linked or the linked collection cannot be resolved, the command fails with a `Fix:` line.

- `openspec-aihero classify-schema --repo .` lists the available golden-path schemas with the match criteria and disqualifiers from their schema descriptions. Descriptions come from the repository's linked and enabled presets.
- `openspec-aihero classify-schema --repo . --change <id> --schema <name> --reason "<text>"` switches the change and records the reason as `x-classification-reason` in `.openspec.yaml`.
- `openspec-aihero classify-schema --repo . --promote <id> --reason "<text>"` returns a golden-path change to `aihero`. It refuses once any task or ticket is ticked.

When in doubt, the agent stays on `aihero`. Before implementing a bugfix or docs-only change, `check-layout` runs as a deterministic check and the agent re-judges the proposal and delta specs against the disqualifiers. Automated tests cover the CLI mechanics; judgment quality is covered by future agentic evals.

## Reusable parts and managed presets

Reusable, pack-agnostic parts must be installed by the installer, in whatever way is needed (globally, or written into the code repo by setup). Managed presets must be fetched from the central presets repo, pinned by sha. A code repo may add its own local presets with `path:`.

Exception until a second skill pack is adopted: the pack-agnostic scope check and change-split instructions stay in the managed aihero preset (see [shared scope check and change splitting across skill packs](https://github.com/shachr/openspec-aihero-integration/issues/34)).

## Deterministic vs agentic checks

Standing invariant: every judgment call must be agentic, never keyword or phrase matching. Deterministic code performs only structural checks, such as paths, names, git state, checkboxes, required headings, metadata fields, and literal template placeholders. Automated tests cover these mechanics and the presence of agent instructions; judgment quality is covered by future agentic evals.

| Check | Type | What it checks |
| --- | --- | --- |
| install, update, uninstall | Deterministic | Installed skill files, ownership manifest, and content hashes |
| setup | Deterministic | Existing tracker names the local changes path; schema and preset configuration; agent pointer markers |
| doctor | Deterministic | OpenSpec version, installed skills and integrity, preset configuration, tracker paths, agent pointers, workflow files, and a warning on vanilla OpenSpec drift |
| check-layout | Deterministic | Required and forbidden artifact paths and filenames |
| validate-grilling | Deterministic | Non-empty grilling context with a non-empty `## Session log`; case-sensitive TBD and TODO; structural glossary-delta and unnumbered ADR checks; with `--check-spec`, `design.md` has the to-spec headings and at least one user story |
| check-spec-coverage | Deterministic | An aihero `design.md` has the to-spec headings and at least one user story |
| classify-schema | Deterministic | Lists schemas declared as golden-path schemas and reads their labeled match and disqualifier fields; switches and records the agent's reason; refuses promotion after a ticked task or ticket |
| archive-promote | Deterministic | ADR filenames and Status fields; glossary-delta sections, AI Hero term blocks, and in-place merge conflicts |
| archive | Deterministic | Change name, layout, spec coverage, explicit y/yes confirmation, and command exit status |
| retro reminder | Deterministic | Whether an aihero change has retro.md; missing file is a reminder and does not block archive |
| Retro findings | Agentic | The agent runs the retro skill on the current session, records the sources read, writes proposals to retro.md, and turns each user-approved finding into its own OpenSpec change |
| changeset create, update, check-archive, check-order, check-archive-order | Deterministic | Change-set names, membership metadata, directory state, task and ticket checkboxes, and whether an earlier member is still unarchived |
| update-regrill | Deterministic | Committed ticket state in git, non-empty update text, and structural grilling validation with rollback |
| check-tickets | Deterministic | Ticket filenames, numbering, status and reason fields, checkboxes, and git history |
| Tracker configuration | Agentic | The setup skill has the agent read the existing and resulting tracker and judge whether it directs all work to the local markdown tracker |
| Golden-path classification | Agentic | The agent compares the proposal with each golden-path schema's match criteria and disqualifiers and records its decision |
| Golden-path fit | Agentic | Before implementing a bugfix or docs-only change, and when writing its artifacts, the agent judges the proposal and delta specs against the schema's disqualifiers |
| Change-set decomposition | Agentic | The agent judges whether a proposal is too large for a single change |
| Observable contracts grilling | Agentic | The agent explores producers and consumers for touched contracts (Hyrum's Law), asks about unaddressed contracts, records untouched contracts on a Not affected line, and gets closing shared-understanding confirmation |
| Re-grilling and ticket updates | Agentic | The agent decides with the user how updates affect the design and existing tickets |
| Code review and verify | Agentic | Stock AI Hero `code-review` runs and its findings are fixed; OpenSpec `openspec-verify-change` checks completeness, correctness, and scenario traceability, escalating spec/design issues or repeated failures to the user |

## Supported platforms

Linux and macOS are the primary platforms. Windows is supported in the implementation: paths are joined with Node path APIs, repo-relative paths written to config use forward slashes, the data directory is `%LOCALAPPDATA%\openspec-aihero`, integrity hashes ignore CRLF versus LF, and git/openspec are invoked with argument arrays and `shell: false`. On Windows, `openspec` is resolved to its JavaScript entry when possible so a `.cmd` shim does not need a POSIX shell. The workflow fix printed by doctor uses PowerShell-safe separators on Windows.

Actual Windows execution has not been run in this Linux environment. On Windows, confirm with:

```powershell
npm i -g github:shachr/openspec-aihero-integration#<tag-or-branch>
openspec-aihero install
openspec-aihero setup --target . --path <integration-repo>
openspec-aihero doctor
openspec-aihero uninstall
```

## Deferred Work

Deferred features and owner follow-ups are tracked in [GitHub Issues labeled backlog](https://github.com/shachr/openspec-aihero-integration/issues?q=label%3Abacklog). To record deferred work, open a GitHub issue labeled `backlog`; see [docs/todo.md](docs/todo.md) for labels and issue-writing guidance.
