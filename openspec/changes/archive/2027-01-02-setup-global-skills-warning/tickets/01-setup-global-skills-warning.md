# 01: Setup warns when OpenSpec refuses to refresh shared global skills

**What to build:**
- Make setup warn and succeed when `openspec update` refuses to refresh unverifiable or edited shared global skills, and isolate test fixtures from the caller's OpenSpec config.

**Blocked by:** None (can start immediately)
**Status:** done

## Acceptance Criteria
- [x] Setup exits 0 and prints the warning when OpenSpec refuses to refresh shared global skills
- [x] Other `openspec update` failures still fail setup
- [x] Plain and isolated `npm test` pass
