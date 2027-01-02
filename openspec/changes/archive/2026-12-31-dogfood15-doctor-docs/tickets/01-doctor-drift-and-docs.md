# Ticket 01: Resolve global OpenSpec in doctor and remove leftover review-gate wording

**What to build:**
- Resolve the installed OpenSpec for `vanilla-drift` from PATH or `--openspec-bin`, then the global npm root.
- Update docs and specs that still describe the removed review gate.

**Blocked by:** None
**Status:** Done

## Acceptance Criteria
- [x] A simulated global install on PATH produces no `vanilla-drift` warning when hashes match
- [x] A real mismatch warns and names the changed file
- [x] When OpenSpec cannot be found, doctor says the OpenSpec package was not found
- [x] `docs/dogfooding.md` describes code review → `openspec-verify-change` → retro
- [x] README and docs contain no `openspec-aihero review-gate`, adversarial, or non-binding wording
