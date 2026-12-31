# Tasks

## 1. Layout Auditor and Hook Subcommand

- [x] 1.1 Implement `src/check-layout.mjs` and wire `openspec-aihero check-layout`
- [x] 1.2 Add behavioral tests in `test/02-change-folder-layout.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Wire default Claude Code and Cursor layout hooks into setup, preserving existing hooks and supporting --no-hooks
- [x] 2.2 Add the repository doctor check for OpenSpec's verify workflow
- [x] 2.3 Update the setup skill and add behavioral tests for hooks and the doctor check

## 3. Remove Layout Hooks and Tighten Doctor

- [x] 3.1 Remove setup hook wiring, setup-hooks, --no-hooks, and check-layout hook mode
- [x] 3.2 Audit ticket locations in check-layout
- [x] 3.3 Replace the verify-only doctor warning with required and optional OpenSpec skill checks
- [x] 3.4 Print setup doctor results from the shared CLI, update docs, and replace hook tests with behavioral tests

## 4. AI Hero Spec Lives at design.md

- [x] 4.1 Flag `specs/design.md` and a stray change-root `spec.md` in check-layout
- [x] 4.2 Update layout tests for the design.md location

## 5. Windows Hardening

- [x] 5.1 Print the workflow enablement fix with PowerShell-safe separators on Windows

## 6. Setup Workflow Documentation

- [x] 6.1 Document in the setup skill that setup enables missing OpenSpec workflows and keeps existing ones
