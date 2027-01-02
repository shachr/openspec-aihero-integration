# Issue Tracker (Local Markdown — OpenSpec Change Folder)

This repository uses the **local markdown** issue tracker, scoped strictly inside the active OpenSpec change folder.

## Paths

- **Active change root**: `openspec/changes/<change-id>/`
- **Spec file** (produced by `/to-spec`): `openspec/changes/<change-id>/design.md`. AI Hero calls this file "the spec"; it lives at `design.md`.
  - NEVER write the AI Hero spec to `openspec/changes/<change-id>/spec.md` or `openspec/changes/<change-id>/specs/spec.md` (the `specs/` directory belongs to OpenSpec delta specs).
  - NEVER write to `.scratch/`.
- **Tickets** (produced by `/to-tickets`): `openspec/changes/<change-id>/tickets/NN-<slug>.md`
  - The ticket files are the tracker OpenSpec follows: each ticket carries its own acceptance-criteria checkboxes (`- [ ] ...`). There is no separate `tasks.md`.

## Rules

- Do NOT run `gh issue create`, `glab issue create`, or write to an external tracker.
- Do NOT write outside `openspec/changes/<change-id>/` during grilling, spec generation, or ticket generation.
- Closing a ticket means ticking its acceptance-criteria checkboxes (`- [x]`) and setting `**Status:** done` in its own ticket file.
- PRs as a request surface: **off**.
