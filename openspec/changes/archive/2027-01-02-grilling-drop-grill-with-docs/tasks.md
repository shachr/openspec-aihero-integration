# Tasks

Fit: docs-only. This change only removes redundant wording from an instruction and the README.

## 1. Remove mentions

- [x] 1.1 Remove both mentions from `schemas/aihero/schema.yaml` and the parenthetical from `README.md`, and update any test asserting the old wording; verify the diff against slice/25.
- [x] 1.2 Run `openspec update`, npm test, vendor:check, and `openspec validate --all --strict`; verify unchanged stock skills and passing checks.
- [x] 1.3 Verify the new text with `openspec instructions grilling` in a scratch repository.

## Workflow follow-up

- Archive the change after verifying completion.
