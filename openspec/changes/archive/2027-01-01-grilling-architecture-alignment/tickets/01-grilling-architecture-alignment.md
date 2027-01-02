# Ticket 01: Add gated architecture-alignment guidance to grilling instruction

Status: done

## Goal

Add the intent-based, gated **Architecture alignment** guidance to the `aihero` grilling instruction in `schemas/aihero/schema.yaml` and add structural test coverage.

## Acceptance Criteria

- [x] `schemas/aihero/schema.yaml` grilling instruction states the default behavior-then-architecture-then-design-contracts shape and its reason, while explicitly letting the agent skip, merge, or reorder based on practical needs (no fixed numbered workflow or per-step checklists).
- [x] `schemas/aihero/schema.yaml` grilling instruction gates alternatives by intent: one-line codebase-grounded reuse statement with no alternatives when existing architecture fits; 2–3 grounded approaches with trade-offs, implied contracts, and a recommendation when existing architecture cannot satisfy agreed behavior or a genuine constraint from the proposal, codebase, or owner's own words.
- [x] `schemas/aihero/schema.yaml` grilling instruction states that an owner saying yes to an agent's own recommendation is not a constraint, keeps internal-only choices in design, and records the architecture outcome (reuse grounding, or chosen approach + rejected alternatives with one-line reasons) in `grilling-context.md` for `design.md`.
- [x] `schemas/aihero/schema.yaml` does not include the Scope guard paragraph.
- [x] `test/05-schema-stages.test.mjs` verifies the structural presence of the architecture-alignment guidance without deterministic judgment checks.
- [x] `vendor/mattpocock-skills/` and vanilla OpenSpec text remain unchanged, `npm test` passes, and `openspec validate --all --strict` passes.
