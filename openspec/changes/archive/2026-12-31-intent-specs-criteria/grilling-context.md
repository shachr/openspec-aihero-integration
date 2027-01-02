# Grilling Context

## Session log

Round 1:
1. Restore vanilla OpenSpec 2.5.0 proposal, specs, and templates verbatim, remove Confirmed Intent and five contract headings, adopt Hyrum's Law grilling with Session log only, verbatim to-spec design.md, ticket spec coverage, stock code-review + openspec-verify-change + retro, remove review-gate, and add doctor vanilla-drift warning? Recommended: yes.
User: Approved group by group on 2026-12-31 ("Ok lets do it").

Closing shared understanding:
- Proposal (aihero): vanilla template and instruction verbatim plus golden-path routing and Phase 0 scope check only.
- Grilling: arm-c Hyrum's Law observable contracts, `## Session log` only, inline glossary delta skeleton, end-of-grilling scope check.
- Specs: vanilla instruction and template verbatim plus grounding in grilling-context.md and concrete scenarios with real values for observable decisions.
- Design & tickets: verbatim to-spec template (no Source or OpenSpec coverage), structural to-spec heading check, agentic ticket coverage check (stock AI Hero ticket template, no `**Covers:**`).
- Apply & verify: stock code-review + openspec-verify-change + retro; remove review-gate and adversarial/non-binding wording.
- Drift: `schemas/vanilla-source.json` checked by `npm test` and warned by `openspec-aihero doctor`.
- Not affected: `--yes` archive behavior, vendored AI Hero skills, AGENTS.md, CLAUDE.md.
- Testing seams: isolated `npm test` CLI behavioral suite and `npx openspec validate --all --strict`.
User: Confirmed.
