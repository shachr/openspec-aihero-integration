# Ticket 01: Keep split originals until finalize, default check-split commit, require responsibilities

**What to build:**
- Keep a split original that has artifacts beyond `.openspec.yaml` and `proposal.md`.
- Add `changeset finalize-split` that deletes a kept original only after check-split passes.
- Default check-split to the Split history commit when the original is gone.
- Require responsibilities for split children.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] Splitting a grilled change keeps the original and its files
- [x] A proposal-only original is still deleted right away
- [x] finalize-split refuses while check-split fails and deletes the original when it passes
- [x] check-split without --commit works after the original is deleted
- [x] A split missing any child responsibility fails and names the child
