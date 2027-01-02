# Grilling Context

## Session log

Round 1:
1. Should all four grilling fixes from the experiment (grounded recommendations + closing assumptions list, preserving existing observable contracts unless explicitly questioned, input/state edges sentence, and end-of-grilling capability-list check) be added to `schemas/aihero/schema.yaml`?
   Recommended: Yes, port all four into `schemas/aihero/schema.yaml` (grounded in experiment D results and owner approval).
2. Should the additions be phrased as intent and outcomes the agent adapts to each change rather than a rigid step-by-step script?
   Recommended: Yes, state what must hold rather than a fixed authoring script (grounded in owner rule: adjust the workflow based on practical needs; judgment is agentic).
3. Should `validate-grilling` or any script enforce assumption labels or edge-case coverage deterministically?
   Recommended: No, keep scripts structural only and add structural schema-instruction tests in `test/05-schema-stages.test.mjs` (grounded in `AGENTS.md` and `README.md` deterministic-vs-agentic rule).

Owner: Yes to all three. Keep vendored stock skills and vanilla OpenSpec text unchanged, and exclude the scope guard from this change.

Round 2 (Closing shared understanding):
- Decisions:
  - Update `schemas/aihero/schema.yaml` grilling instruction with the four D fixes phrased as intent/outcomes: grounded recommendations with `Assumption` labeling and `Assumptions you're accepting` in the closing round; existing observable contracts preserved unless the proposal asks or raised as an explicit question; one concise `Input and state edges` rule covering missing, empty, invalid, boundary, repeated, and concurrent inputs/states for unsettled outcomes only; end-of-grilling capability-list confirmation against agreed behavior.
  - Keep `validate-grilling` structural-only; add structural tests in `test/05-schema-stages.test.mjs`.
- Not affected: `vendor/mattpocock-skills/`, vanilla OpenSpec templates/instructions, `schemas/aihero/templates/grilling-context.md`, `src/validate-grilling.mjs`, `presets/aihero.yaml`, and golden-path schemas (`bugfix`, `docs-only`).
- Assumptions you're accepting: None (all four rules and the intent-based framing come directly from the owner's decisions and `AGENTS.md`).
- Agreed testing seams: parse `schemas/aihero/schema.yaml` in `test/05-schema-stages.test.mjs` to verify the grilling instruction structure, run full `npm test`, and smoke-test `openspec-aihero setup` in a scratch repo.

Owner: Confirmed.
