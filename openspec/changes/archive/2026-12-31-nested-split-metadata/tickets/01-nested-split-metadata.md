# Ticket 01: Keep sibling metadata across nested splits

**What to build:**
- Merge plan children into stored children on `changeset update`.
- Remap dependencies on a split change to all of its new children unless the plan overrides them.
- Follow descendants in finalize-split and check-split.
- Refuse invalid split input before writing.
- Keep parallel build steps on reorder.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] A nested split keeps untouched siblings' responsibilities
- [x] Dependencies on the split change are remapped to all of its new children unless the plan overrides them
- [x] Repeated splits, parallel steps, reorder, and remove keep metadata consistent
- [x] Invalid split ids, existing-member children, and unknown plan children fail with nothing changed
- [x] finalize-split and check-split follow children that were split again
