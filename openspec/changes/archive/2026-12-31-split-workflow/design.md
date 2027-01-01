## Problem Statement

Oversized OpenSpec changes that get split into a change set currently lose whole-set framing (purpose, out-of-scope boundaries, child responsibilities, and parallel build steps), have no structural check that ADRs, glossary terms, and grilling context were allocated to exactly one child, and do not prevent nested change sets.

## Solution

Extend `src/changeset.mjs`, `src/cli.mjs`, and `schemas/aihero/schema.yaml` to support the 7-step split workflow: a richer change-set README and `changeset.json` format, parallel-aware build order checks, flat nested-split enforcement, and `openspec-aihero changeset check-split`.

## User Stories

1. As a developer splitting an oversized change, I want the change-set README to document the shared purpose, out-of-scope boundaries, per-child responsibilities, parallel build order, and split history so every child stays aligned without a shared-decisions doc.
2. As an agent executing a split after grilling, I want `changeset check-split` to verify that every ADR, glossary term, and grilling context from the original was allocated to exactly one child before the original is removed.
3. As a developer splitting a change that is already inside a change set, I want the CLI to keep the change set flat by routing me to `changeset update --split` instead of creating a nested change set.

## Implementation Decisions

- **Plan input**: `changeset create` and `changeset update` accept `--purpose`, `--out-of-scope`, and `--plan <json>` (carrying `children` metadata and `buildOrder` step arrays) while remaining backward-compatible with existing `--changes` / `--reorder` callers.
- **Parallel build order**: `buildOrder` is normalized to an array of step arrays (`string[][]`). `checkChangeSetOrder` and `checkArchiveOrder` check only members in strictly earlier steps.
- **Flat nested splits**: `createChangeSet` checks `readChangeSetField(root, replaceChange)`; if set, it returns an error pointing to `changeset update --slug <existing> --split <id>:<a,b>`.
- **Structural `check-split`**: Reads the original either from the working tree or from `--commit <sha>` via `git ls-tree` / `git show`. Verifies exact-once allocation of `adrs/*.md` filenames and `parseGlossaryDelta` term keys across children, and non-empty child `grilling-context.md` when the original had one.

## Testing Decisions

- Add `test/20-split-workflow.test.mjs` covering the new README/JSON shape, parallel `check-order`/`check-archive-order`, `check-split` failure and success paths (including proposal-end splits), flat nested-split refusal and `update --split`, and schema instruction checks.
- Update `test/08-change-set-support.test.mjs` and `test/09-dynamic-changeset-updates.test.mjs` for `## Split history`.
- Run isolated full suite (`bash /workspace/round18/run-preinit.sh`) and `npx openspec validate --all --strict`.

## Out of Scope

- Parsing individual free-text decisions inside `grilling-context.md` (stays agentic).
- Editing `AGENTS.md`, `CLAUDE.md`, or vendored skills.
