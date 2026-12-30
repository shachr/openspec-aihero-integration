# Design: change-folder-layout

## Context

AI Hero defaults can write specs and issues under `.scratch/`. Active change artifacts must stay inside `openspec/changes/<id>/`.

## Decision

Layout is config-first. `docs/agents/issue-tracker.md` and schema instructions tell agents where to write. The PreToolUse hook was removed because neither Claude Code nor Cursor sets `OPENSPEC_CHANGE_ID`.

`check-layout` remains a repository audit. It fails on a root `.scratch/`, leaked root grilling or glossary files, `specs/design.md`, a stray `spec.md` at the change root, numbered ADRs in the change folder, and tickets outside `tickets/`.

The preset runs check-layout as an auto `change.apply.before` action before implementation. The review gate and the archive preflight also run it.

Doctor fails when required OpenSpec workflows are missing for Claude Code or Cursor, and warns when explore or sync is missing. The setup skill says setup enables missing workflows and keeps workflows the user already enabled.

## Alternatives rejected

- PreToolUse path rewriting: it depended on a change id the tools do not provide, and run 1 showed no leaks without the hook.
- Enforcing layout only at review: leaks would be found late, so the audit also runs before apply.

## Consequences

Setup does not write hook configuration. Agents follow the tracker configuration, and check-layout audits the result before implementation, at review, and before archive.
