# Issue Tracker (Local Markdown — OpenSpec Change Folder)

This repository uses the **local markdown** issue tracker, scoped strictly inside the active OpenSpec change folder.

## Paths

- **Active change root**: `openspec/changes/<change-id>/`
- **Spec file** (produced by `/to-spec`): `openspec/changes/<change-id>/spec.md`
  - NEVER write to `openspec/changes/<change-id>/specs/spec.md` (that directory belongs to OpenSpec delta specs).
  - NEVER write to `.scratch/`.
- **Tickets** (produced by `/to-tickets`): `openspec/changes/<change-id>/tickets/NN-<slug>.md`
  - Tickets are also synthesized into `openspec/changes/<change-id>/tasks.md` using OpenSpec checkboxes (`- [ ] N.M ...`).

## Rules

- Do NOT run `gh issue create`, `glab issue create`, or write to an external tracker.
- Do NOT write outside `openspec/changes/<change-id>/` during grilling, spec generation, or ticket generation.
- Closing a ticket means checking off its corresponding task(s) in `openspec/changes/<change-id>/tasks.md` and marking its ticket file status `done`.
- PRs as a request surface: **off**.
