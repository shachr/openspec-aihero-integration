# Ticket 01: Refuse explicit build orders that contradict dependencies

**What to build:**
- Validate explicit `buildOrder` in `changeset update --split` and `changeset create --replace-change`.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] Both split commands refuse a reversed explicit build order before changing anything
- [x] A cycle error takes precedence
- [x] Agreeing build orders are stored as given
