---
name: openspec-aihero-setup
description: Opinionated repo setup for the OpenSpec + AI Hero integration. Links the pinned OpenSpec preset in openspec/config.yaml, forces docs/agents/issue-tracker.md to openspec/changes/<id>/, and runs openspec-aihero doctor.
---

# OpenSpec + AI Hero Repo Setup

This skill is installed globally by `openspec-aihero install`. Run it inside any target repository adopting the integration. Nothing is copied into the target repository except `openspec/config.yaml` (preset link), `docs/agents/{issue-tracker,domain}.md`, and a pointer block in both `AGENTS.md` and `CLAUDE.md` (created when missing; a `CLAUDE.md` that imports `@AGENTS.md` is left as written). Never edit stock AI Hero skills or OpenSpec-managed `openspec-*` skills and commands.

## Prerequisites

- `openspec-aihero` CLI >= 0.1.0 installed globally (`npm i -g github:shachr/openspec-aihero-integration#<tag>`). If `openspec-aihero` is missing, stop and tell the user to install it and run `openspec-aihero doctor`.

## Steps

Before running setup, read the existing tracker configuration:

   If `docs/agents/issue-tracker.md` exists, read it and judge whether it directs all work to the local markdown tracker under `openspec/changes/<id>/`, or to GitHub, GitLab, `.scratch/`, or another external tracker. Setup checks only that the file names `openspec/changes/` and keeps a compatible existing tracker configuration and any existing `docs/agents/domain.md`. If the existing tracker file is incompatible, explain this to the user and ask whether to replace it before running setup. Do not use `--force` without the user's agreement.

1. Link the pinned preset and enforce the local markdown issue tracker:

   ```bash
   openspec-aihero setup --target . --sha <pinned-40-char-commit-sha>
   ```

   (For local testing before pushing, use `--path <local-path-to-preset-collection>`. Use `--force` only if intentionally overwriting existing agent documents or schema.)

   Setup prints every doctor failure and warning with its `Fix:` command, and exits non-zero when doctor fails.

2. If `openspec-aihero setup` exits non-zero, read the reported error(s):
   - **Overridden required setting**: reconcile `docs/agents/issue-tracker.md` or `openspec/config.yaml`, or back it up and re-run with `--force` if the user agrees.
   - **Doctor failure**: follow the printed `Fix:` instructions (e.g. run `openspec-aihero install` or upgrade OpenSpec >= 2.5.0).

   Setup enables any missing OpenSpec workflows (`propose`, `explore`, `apply`, `update`, `sync`, `archive`, `verify`), keeps workflows the user already enabled, sets profile `custom`, runs `openspec update`, and prints exactly what changed. If doctor still prints `[FAIL] openspec-workflows` or `[WARN] openspec-optional-workflows`, follow the printed `Fix:` commands.


3. Read the resulting `docs/agents/issue-tracker.md` and judge whether it directs designs, grilling artifacts, and tickets to `openspec/changes/<id>/` and avoids external trackers and `.scratch/`. If it does not, stop and resolve the problem with the user. Doctor verifies only that the required paths are named; it does not judge the meaning of the instructions.

4. Verify with OpenSpec:

   ```bash
   npx openspec validate --all
   npx openspec lifecycle actions
   ```
