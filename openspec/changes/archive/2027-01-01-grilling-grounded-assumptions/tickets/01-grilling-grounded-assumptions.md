# Ticket 01: Add grounded recommendations, contract preservation, input edges, and capability check to grilling

Status: done

## Goal

Update the `aihero` grilling instruction in `schemas/aihero/schema.yaml` with the four outcome-oriented grilling rules and add structural test coverage.

## Acceptance Criteria

- [x] `schemas/aihero/schema.yaml` grilling instruction requires every recommendation to cite its grounding or be marked `Assumption`, and requires the closing shared-understanding confirmation in `grilling-context.md` to list accepted assumptions under `Assumptions you're accepting`.
- [x] `schemas/aihero/schema.yaml` grilling instruction preserves existing observable contracts unless the proposal asks to change them, raising warranted changes as explicit questions.
- [x] `schemas/aihero/schema.yaml` grilling instruction includes the concise `Input and state edges` rule covering missing, empty, invalid, boundary, repeated, and concurrent cases for unsettled outcomes only.
- [x] `schemas/aihero/schema.yaml` end-of-grilling scope check confirms that the proposal's capability list covers every capability touched by the agreed behavior.
- [x] `test/05-schema-stages.test.mjs` verifies the structural presence of all four additions without adding deterministic judgment checks.
- [x] `vendor/mattpocock-skills/` and vanilla OpenSpec text remain unchanged, `npm test` passes, and `openspec validate --all --strict` passes.
