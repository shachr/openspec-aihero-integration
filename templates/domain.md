# Domain Docs Layout

- **Layout**: single-context
- **Root glossary**: `GLOSSARY.md`
- **Root ADRs**: `docs/adr/NNNN-<slug>.md`

## Consumer Rules

- Read `GLOSSARY.md` and relevant ADRs in `docs/adr/` before proposing, grilling, or implementing changes.
- **During an active OpenSpec change**, do NOT edit root `GLOSSARY.md` or `docs/adr/` directly.
  - Write new or changed terms to `openspec/changes/<change-id>/glossary-delta.md`.
  - Write new unnumbered ADRs to `openspec/changes/<change-id>/adrs/<slug>.md`.
- Root promotion (numbering accepted ADRs into `docs/adr/` and merging `glossary-delta.md` into `GLOSSARY.md`) happens automatically during the OpenSpec archive step via the `change.archive.before` lifecycle trigger.
