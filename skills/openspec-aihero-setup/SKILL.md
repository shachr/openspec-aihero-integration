---
name: openspec-aihero-setup
description: Opinionated one-command setup for the OpenSpec + AI Hero integration. Verifies AI Hero skills, forces the local markdown issue tracker into openspec/changes/<id>/, installs shared OpenSpec schemas, and writes project config.
---

# OpenSpec + AI Hero Setup

Run this skill once in any repository adopting the OpenSpec + AI Hero integration. Do not configure the pieces by hand.

## What this enforces

1. **AI Hero skills present**: verifies `grill-with-docs`, `to-spec`, `to-tickets`, `implement-spec`, `code-review`, `tdd`, and `domain-modeling` from `github.com/mattpocock/skills` are installed.
2. **Local markdown issue tracker**: writes `docs/agents/issue-tracker.md` forcing `/to-spec` and `/to-tickets` to write inside `openspec/changes/<id>/` (never `.scratch/`, never GitHub/GitLab issues, never `specs/spec.md`).
3. **Domain docs layout**: writes `docs/agents/domain.md` with single-context root `GLOSSARY.md` and `docs/adr/`, deferring writes during active changes to `glossary-delta.md` and unnumbered `adrs/*.md` inside the change folder.
4. **Shared OpenSpec schemas**: copies (or symlinks with `--link`) `aihero`, `bugfix`, and `docs-only` into `openspec/schemas/`.
5. **Project config & lifecycle triggers**: writes `openspec/config.yaml` with `schema: aihero`, operation guidance, and built-in `lifecycle:` triggers for archive promotion and change-set auto-archive.
6. **Never edit `openspec-*` skills**: OpenSpec-managed skills are reverted by `openspec update`.

## Steps

1. Run the setup script from this integration repo against the target repository:

   ```bash
   node <path-to-openspec-aihero-integration>/scripts/setup.mjs --target .
   ```

   Use `--link` to symlink schemas instead of copying, `--skills-dir <dir>` if AI Hero skills live in a custom directory, or `--force` to intentionally overwrite an existing incompatible setting.

2. If the script exits non-zero, read the reported error(s):
   - **Missing AI Hero skills**: install Matt Pocock's engineering skills from `https://github.com/mattpocock/skills` (e.g. `claude plugin install mattpocock-skills@claude-plugins-official` or copy `skills/engineering/*` into `.claude/skills/` / `.cursor/skills/`).
   - **Overridden required setting**: review the conflicting file and either reconcile it or re-run with `--force`.

3. Verify the installation:

   ```bash
   npx openspec validate --all
   npx openspec schemas
   npx openspec lifecycle actions
   ```
