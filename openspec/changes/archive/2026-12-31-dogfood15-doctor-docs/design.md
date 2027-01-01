## Problem Statement

Doctor's `vanilla-drift` check looks for `@fission-ai/openspec` under the integration package's own `node_modules`, which does not exist for a global install, so it warns on healthy installs. Docs and specs left over from before slice 19 still describe the removed review gate.

## Solution

Resolve OpenSpec from PATH (or `--openspec-bin`) to its package root, with `npm root -g` as fallback, and update the leftover docs and specs to the code-review → `openspec-verify-change` → retro flow.

## User Stories

1. As a user with a global install, I want `openspec-aihero doctor` to compare against the OpenSpec my shell runs, so that I only see a drift warning when the installed vanilla text really differs.
2. As a dogfooder, I want the dogfooding guide and other docs to describe the current code-review → verify → retro flow, so that I do not run a removed command.

## Implementation Decisions

- `findInstalledOpenspecPackage` finds `openspec` on PATH (including Windows `.cmd` shims), follows symlinks, walks up to the `@fission-ai/openspec` package root, and otherwise checks `npm root -g`.
- `--openspec-bin` takes precedence when given.
- Not found produces a warning that says the OpenSpec package was not found; a hash mismatch keeps the existing drift warning.

## Testing Decisions

- Add tests for a simulated global install on PATH, a real mismatch, the global npm root fallback, and the not-found message.
- Add a test that README and docs contain no review-gate command or adversarial/non-binding wording.
- Run isolated `npm test` and `openspec validate --all --strict`.

## Out of Scope

- Archived OpenSpec changes, which are historical records.
- The historical branch name `slice/11-review-gate`.
