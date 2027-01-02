# Ticket 01: Refuse a shared build step between a new child and its dependency

**What to build:**
- Refuse shared parallel steps for dependent new children in both split commands, including a split with `--reorder`.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] Both split commands refuse a dependent child in the same step as its dependency
- [x] Existing tests are updated and parallel children without dependencies remain allowed
