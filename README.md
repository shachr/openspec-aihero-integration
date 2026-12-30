# openspec-aihero-integration

Integrates **OpenSpec (2.5.0)** with **AI Hero** (Matt Pocock's engineering skills, `github.com/mattpocock/skills`) for Claude Code and Cursor — without modifying a single upstream AI Hero skill or OpenSpec-managed `openspec-*` skill.

## Design Principles

- **Upstream AI Hero skills are vendored byte-for-byte unchanged** in `vendor/mattpocock-skills/` (pinned at commit `558baad362af1352fb24c7998d758ba15ed8d581`, verified by SHA-256 and upstream comparison in the eval suite).
- **All AI Hero overrides live inside the custom OpenSpec schema** (`schemas/aihero/schema.yaml` artifact and `apply` `instruction` fields) — including output paths, delta glossary, unnumbered ADRs, mandatory contract grilling, `/to-tickets` → `tasks.md` mapping, draft-PR-only `/implement-spec` guard, and OpenSpec verify authority.
- **`openspec/config.yaml` stays focused on project settings and OpenSpec's built-in `lifecycle:` triggers** (`change.apply.completed`, `change.archive.before`, `change.archive.completed`), not scattered override rules.
- **`openspec-*` skills are never edited** (`openspec update` reverts them).

## Installing Into a Target Repository

1. Ensure OpenSpec (`@fission-ai/openspec` 2.5.0+) is initialized in your target repository (`npx openspec init --tools claude,cursor`).
2. Run the opinionated setup skill (`skills/openspec-aihero-setup/SKILL.md`) or invoke the setup script directly:

   ```bash
   node <path-to-openspec-aihero-integration>/scripts/setup.mjs --target . --install-skills
   ```

   Flags:
   - `--install-skills`: copies the unchanged vendored AI Hero skills into `.claude/skills/` and `.cursor/skills/` (omit if you installed them globally via plugin).
   - `--link`: symlinks shared schemas into `openspec/schemas/` instead of copying.
   - `--skills-dir <dir>`: additional directory to search for installed AI Hero skills.
   - `--force`: overwrite an existing incompatible `docs/agents/issue-tracker.md` or `openspec/config.yaml`.

3. Verify the target repository:

   ```bash
   npx openspec schemas
   npx openspec lifecycle actions
   npx openspec validate --all
   ```

## Workflow (`aihero` Default Schema)

1. **`proposal`** → Write `proposal.md`.
   - **Golden-path classification**: compare against available golden-path schema descriptions (`bugfix`, `docs-only`). If exactly one matches, switch `.openspec.yaml` and inform the user.
   - **Phase 0 Scope Check (Addy Osmani)**: if no golden-path matches and the request bundles multiple independently testable capabilities, create a change set under `openspec/changesets/<slug>/`, link smaller changes via `x-change-set: <slug>` in `.openspec.yaml`, and remove the oversized change. Active change sets stay editable (`add`, `remove`, `reorder`, `split`) until archived.
2. **`grilling`** → Single stage reading unchanged AI Hero `grill-with-docs`/`grilling`/`domain-modeling` `SKILL.md`, overridden by schema instructions to write only inside `openspec/changes/<id>/`:
   - `grilling-context.md` (mandatory answered sections: **API Shape & SLA**, **Event Shape**, **DB Schema & Rollout/Migration** — no assumptions/TBDs)
   - `glossary-delta.md` (delta terms only; no root `GLOSSARY.md` writes)
   - `adrs/<slug>.md` (unnumbered ADRs; no root `docs/adr/` writes)
3. **`specs`** → OpenSpec delta specs under `openspec/changes/<id>/specs/<capability>/spec.md`.
4. **`to-spec`** → Reads unchanged AI Hero `to-spec/SKILL.md`, synthesizes `openspec/changes/<id>/spec.md` using `grilling-context.md` as its **sole input**. Mid-change updates via `openspec-update-change` augment `grilling-context.md`, delete stale `spec.md`, and re-run `/to-spec`.
5. **`tasks`** → Reads unchanged AI Hero `to-tickets/SKILL.md`, writes local tickets under `openspec/changes/<id>/tickets/`, and synthesizes OpenSpec `tasks.md` checkboxes preserving ticket grouping and `Blocked by:` / `Delivers:` lines.
6. **`apply`** → Reads unchanged AI Hero `implement-spec/SKILL.md` with strict schema-level overrides:
   - **Draft-PR-only**: never opens a regular PR; at most opens a draft PR and **never marks it ready for review** (overrides step 8).
   - **Review gate**: OpenSpec verify (`review-gate.mjs` on `change.apply.completed`) is the authority before adversarial review; AI Hero's internal `code-review` is non-binding.
7. **`archive`** → OpenSpec lifecycle triggers run automatically:
   - `change.archive.before` (`auto`): `archive-promote.mjs` numbers and moves accepted ADRs to `docs/adr/NNNN-<slug>.md` and merges `glossary-delta.md` into root `GLOSSARY.md`.
   - `change.archive.completed` (`auto`): `changeset.mjs check-archive` moves `openspec/changesets/<slug>` to `openspec/changesets/archive/<slug>` once all member changes are archived.

## Evals: What They Prove vs. What Dogfooding Proves

Run the deterministic eval suite locally (zero paid dependencies, no API keys):

```bash
npm run evals
```

- **Proven deterministically**: vendored AI Hero skills byte-identical to upstream at pinned commit; setup verification & override failures; OpenSpec 2.5.0 schema loading and stage order; `lifecycle:` block validity; folder layout audit & Claude/Cursor PreToolUse hooks; mandatory contract grilling validation; golden-path classification & `.openspec.yaml` switching; ADR promotion & glossary merge; change-set creation (`x-change-set`), dynamic updates, and auto-archive; `update-regrill` stale `spec.md` deletion; and OpenSpec verify `review-gate` authority.
- **Left to dogfooding (live-agent behavior)**: whether a live LLM consistently asks every contract question in conversation, obeys the schema's precedence rules without drifting, and produces high-quality vertical-slice tickets.

## Enabling GitHub Actions CI

Copy `templates/ci-evals.yml` to `.github/workflows/evals.yml` (GitHub OAuth tokens without the `workflow` scope cannot push workflow files automatically).

## Dogfooding Guide

1. Pick a real repository and run `node scripts/setup.mjs --target <repo> --install-skills`.
2. Start a small change with `/openspec-propose` in Claude Code or Cursor and verify golden-path classification.
3. Start a feature change requiring API/event/DB contracts; confirm grilling writes only under `openspec/changes/<id>/` and passes `validate-grilling.mjs`.
4. Run `/openspec-apply` and verify any PR opened is a **draft** PR and stays draft.
5. Run `/openspec-verify`, then `/openspec-archive`, and verify ADRs promoted to `docs/adr/` and `GLOSSARY.md` updated.
