---
name: openspec-aihero-setup
description: Opinionated repo setup for the OpenSpec + AI Hero integration. Links the pinned OpenSpec preset in openspec/config.yaml, forces docs/agents/issue-tracker.md to openspec/changes/<id>/, and runs openspec-aihero doctor.
---

# OpenSpec + AI Hero Repo Setup

This skill is installed globally by `openspec-aihero install`. Run it inside any target repository adopting the integration. Nothing is copied into the target repository except `openspec/config.yaml` (preset link), `docs/agents/{issue-tracker,domain}.md`, and a pointer block in both `AGENTS.md` and `CLAUDE.md` (created when missing; a `CLAUDE.md` that imports `@AGENTS.md` is left as written). Never edit stock AI Hero skills or OpenSpec-managed `openspec-*` skills and commands.

## Prerequisites

- `openspec-aihero` CLI >= 0.1.0 installed globally (`npm i -g github:shachr/openspec-aihero-integration#<tag>`). If `openspec-aihero` is missing, stop and tell the user to install it and run `openspec-aihero doctor`.

## Steps

1. Link the pinned preset and enforce the local markdown issue tracker:

   ```bash
   openspec-aihero setup --target . --sha <pinned-40-char-commit-sha>
   ```

   (For local testing before pushing, use `--path <local-path-to-preset-collection>`. Use `--force` only if intentionally overwriting an existing incompatible tracker or schema.)

   Setup prints every doctor failure and warning with its `Fix:` command, and exits non-zero when doctor fails.

2. If `openspec-aihero setup` exits non-zero, read the reported error(s):
   - **Overridden required setting**: reconcile `docs/agents/issue-tracker.md` or `openspec/config.yaml`, or re-run with `--force`.
   - **Doctor failure**: follow the printed `Fix:` instructions (e.g. run `openspec-aihero install` or upgrade OpenSpec >= 2.5.0).

3. Verify with OpenSpec:

   ```bash
   npx openspec validate --all
   npx openspec lifecycle actions
   ```
