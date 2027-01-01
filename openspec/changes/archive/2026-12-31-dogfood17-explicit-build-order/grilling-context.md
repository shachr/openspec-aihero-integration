# Grilling Context

## Session log

### Round 1 — Approved fix
- **Decision**: The user approved on 2026-12-31 refusing an explicit `buildOrder` that contradicts `dependsOn` in `changeset update --split` and `changeset create --replace-change`, with the same kind of message as the contradictory `--reorder` error. Exit 1 and change nothing on disk. A cycle combined with `buildOrder` reports the cycle error.

### Round 2 — Edge cases
- **Assumptions**: Check dependencies among the new children, as the existing `--reorder` check and automatic ordering do. When both `buildOrder` and `--reorder` are given, check the `buildOrder`, which determines the stored build order. Leave creation without a split unchanged.
- **Open**: Whether an explicit parallel step may contain a child and another child it depends on. Held for the user.
