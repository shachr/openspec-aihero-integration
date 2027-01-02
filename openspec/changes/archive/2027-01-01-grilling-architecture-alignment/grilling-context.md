# Grilling Context

## Session log

Round 1:
1. When should architecture alignment happen relative to behavioral and design-contract questions?
   Recommended: By default, after behavioral-contract questions (including behavior questions whose answers decide the architecture) and before design-contract questions that depend on the architecture, while allowing the agent to skip, merge, or reorder when practical needs dictate (grounded in owner's explicit direction: after behavioral contract questions, and adjust the workflow based on practical needs rather than a fixed authoring script).
2. How should the agent decide whether to present architecture approaches?
   Recommended: Describe the gate by intent — reuse existing architecture with a one-line grounded statement when it fits, and present 2–3 grounded approaches only when existing architecture cannot satisfy the agreed behavior or a genuine constraint from the proposal, code, or owner's own words (grounded in owner's rule that judgment calls must be agentic, not deterministic keyword lists).
3. Should the Scope guard paragraph from the experiment be included here?
   Recommended: No, exclude Scope guard (grounded in owner's decision to run a separate experiment for the intent-based scope guard first).

Owner: Confirmed. Keep it concise, intent-based, no fixed numbered steps or checklists, and record the outcome in grilling-context.md for design.md.

Round 2 (Closing shared understanding):
- Decisions:
  - Add the gated **Architecture alignment** paragraph to `schemas/aihero/schema.yaml` grilling instruction, phrased as default shape + intent rather than rigid numbered phases.
  - Reuse path: one-line codebase-grounded statement of the reused component/pattern, no alternatives invented.
  - New-architecture path: 2–3 grounded approaches with concrete trade-offs, implied contracts, and a recommendation; owner chooses before dependent design-contract questions; record chosen approach and rejected alternatives with one-line reasons in `grilling-context.md`.
  - Genuine constraint rule: only constraints from the proposal, codebase, or owner's own words trigger approaches — not the owner agreeing to an agent recommendation.
  - Exclude Scope guard; keep `validate-grilling` structural-only; add structural tests in `test/05-schema-stages.test.mjs`.
- Not affected: `vendor/mattpocock-skills/`, vanilla OpenSpec templates/instructions, `schemas/aihero/templates/grilling-context.md`, `src/validate-grilling.mjs`, `presets/aihero.yaml`, and golden-path schemas (`bugfix`, `docs-only`).
- Assumptions you're accepting: None (all decisions are grounded in the owner's explicit instructions and `AGENTS.md`).
- Agreed testing seams: parse `schemas/aihero/schema.yaml` in `test/05-schema-stages.test.mjs` to verify the architecture-alignment guidance structure, run full `npm test`, and smoke-test `openspec-aihero setup` in a scratch repo.

Owner: Confirmed.
