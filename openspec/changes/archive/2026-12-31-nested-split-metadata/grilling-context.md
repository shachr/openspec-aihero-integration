# Grilling Context

## Session log

### Round 1 — Sibling metadata after a nested split
- **Question**: Should an update plan replace or merge the stored children?
- **Decision**: Merge by change id and keep untouched siblings' metadata.

### Round 2 — Edge-case sweep
- **Question**: Which change-set operations could lose or corrupt child metadata?
- **Decision**: Cover split then split again (same child and sibling), splitting a depended-on child, splitting inside a parallel step, split with reorder or remove, repeating a split, failure partway, empty or missing plan fields, names containing separators, and plans naming unknown children.

### Round 3 — Confirmed choices
- **Decision**: On 2026-12-31 the user confirmed: remap a dependency on the split change to all of its new children unless the plan sets that sibling's dependsOn; follow descendants in finalize-split and check-split; refuse a new child that is already a member; refuse separator, empty, or repeated split ids; refuse unknown plan children; keep the clean error on a repeated split; keep parallel grouping on reorder; keep the separate finalize-split step with check-split read-only; keep the CLI responsibility requirement. Every refusal fails before changing anything.
