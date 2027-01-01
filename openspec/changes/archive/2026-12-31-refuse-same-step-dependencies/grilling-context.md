# Grilling Context

## Session log

### Round 1 — Approved fix
- **Decision**: The user approved on 2026-12-31 refusing an explicit `buildOrder`, and for consistency a `--reorder`, that puts a new child in the same parallel step as a new child it depends on.
- **Assumption**: As before, only dependencies among the new children are checked. A `--reorder` without `buildOrder` already places dependent new children in later steps automatically; the resulting steps are also checked before writing.
