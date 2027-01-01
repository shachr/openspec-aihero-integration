# Ticket 01: Fix repeated-split error and order dependent split children

**What to build:**
- Check split target membership before responsibility and plan-child checks.
- Order dependent new children automatically when the split plan gives no build order.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] A non-member split target reports that it is not a member, with or without a plan
- [x] Dependent new children are ordered automatically in the original step's position
- [x] Independent new children stay parallel
- [x] A failed commit restores the previous state
