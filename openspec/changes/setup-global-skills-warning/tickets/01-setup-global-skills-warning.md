# 01: Setup warns when OpenSpec refuses to refresh shared global skills

**What to build:**
- Make setup warn and succeed when `openspec update` refuses to refresh unverifiable or edited shared global skills, and isolate test fixtures from the caller's OpenSpec config.

**Blocked by:** None (can start immediately)
**Status:** ready-for-agent

## Acceptance Criteria
- [ ] Setup exits 0 and prints the warning when OpenSpec refuses to refresh shared global skills
- [ ] Other `openspec update` failures still fail setup
- [ ] Plain and isolated `npm test` pass
