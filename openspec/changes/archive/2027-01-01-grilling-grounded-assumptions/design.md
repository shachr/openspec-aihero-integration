# Grilling Grounded Assumptions and Contract Preservation

## Problem Statement

During grilling sessions, agents could present unbacked guesses indistinguishably from codebase- or proposal-grounded recommendations, silently fold changes to existing endpoints or reports into recommendations, overlook missing/empty/invalid/boundary/repeated/concurrent edge cases, and finish grilling without verifying that `proposal.md` lists every touched capability.

## Solution

Add four concise, outcome-oriented rules to the `grilling` artifact instruction in `schemas/aihero/schema.yaml` (informed by `grilling-context.md`), keeping all judgment agentic and leaving stock skills, vanilla OpenSpec text, and `validate-grilling` untouched:

1. **Observable contracts**: extend the existing paragraph to state that existing observable contracts stay unchanged unless the proposal asks to change them, and any warranted change must be raised as its own explicit question rather than folded into a recommendation.
2. **Input and state edges**: add a single sentence directing the agent to consider missing, empty, invalid, boundary, repeated, and concurrent inputs and states, asking only about unsettled outcomes.
3. **Grounded recommendations**: require each recommendation to cite its grounding (file path, proposal section, glossary term, existing code convention, or the owner's own words) or be marked `Assumption`, with accepted assumptions listed under `Assumptions you're accepting` in the closing shared-understanding round recorded in `grilling-context.md`.
4. **Scope check (end of grilling)**: confirm that the proposal's capability list covers every capability touched by the agreed behavior, raising any gap with the user.

## User Stories

1. As a repository owner reviewing grilling recommendations, I want every recommendation to show whether it is grounded in a cited source or is an `Assumption`, and to see all accepted assumptions summarized at close, so I can spot guesses before specs are written.
2. As a repository owner, I want existing endpoints, event payloads, stored state, and report outputs to stay unchanged unless my proposal asked to change them or the agent raised an explicit question, so recommendations do not silently break consumers.
3. As a repository owner, I want grilling to catch unsettled missing, empty, invalid, boundary, repeated, and concurrent edge outcomes without asking redundant questions, so edge cases are settled before implementation.
4. As a repository owner, I want the end-of-grilling scope check to catch capabilities missing from `proposal.md`, so delta specs match the agreed behavior.

## Implementation Decisions

- Edit only `schemas/aihero/schema.yaml` (the `grilling` artifact instruction) and add structural tests in `test/05-schema-stages.test.mjs`.
- Phrase each addition as what must hold (intent/outcome), not a rigid authoring script, so agents adapt to practical needs.
- Keep `openspec-aihero validate-grilling` structural-only; do not add deterministic checks for recommendation grounding or edge-case coverage.
- Do not include the scope-guard paragraph (explicitly deferred to a separate experiment).

## Testing Decisions

- Add a structural test in `test/05-schema-stages.test.mjs` that parses `schemas/aihero/schema.yaml` and verifies the grilling instruction contains the four additions while leaving vanilla OpenSpec text and stock skills unchanged.
- Run the full `npm test` suite and `openspec validate --all --strict`.
- Smoke-test `openspec-aihero setup` in an isolated scratch repository to verify the generated grilling instruction includes the new rules and leaves vanilla parts intact.

## Out of Scope

- Scope guard wording (deferred to a separate experiment).
- Architecture-alignment step (delivered in the stacked follow-up slice).
- Changes to `vendor/mattpocock-skills/`, vanilla OpenSpec templates, or `validate-grilling` rules.
