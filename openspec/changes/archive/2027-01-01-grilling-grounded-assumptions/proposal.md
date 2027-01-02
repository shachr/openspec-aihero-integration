## Why

In grilling experiments, agents routinely presented unbacked guesses as recommendations, folded changes to existing endpoints or reports into recommendations, missed concurrency and boundary edge cases, and finished grilling without checking whether the proposal's capability list still matched the agreed behavior. Owners could not easily tell which recommendations rested on decided facts versus guesses.

## What Changes

- Add four outcome-oriented grilling rules to `schemas/aihero/schema.yaml`:
  - **Grounded recommendations**: every recommended answer either cites its source (file path, proposal section, glossary term, existing code convention, or the owner's own words) or is explicitly marked `Assumption`, and the closing shared-understanding confirmation lists accepted assumptions under `Assumptions you're accepting`.
  - **Observable-contract preservation**: existing endpoints, event payloads, stored state, and report outputs stay unchanged unless the proposal asks to change them; any warranted change is raised as its own explicit question.
  - **Input and state edges**: consider observable behavior when introduced or relied-on inputs and states are missing, empty, invalid, at a boundary, repeated, or concurrent, asking only about unsettled outcomes.
  - **Capability-list confirmation**: during the end-of-grilling scope check, confirm that the proposal's capability list covers every capability the agreed behavior touches, raising any gap with the user.
- Add structural tests in `test/05-schema-stages.test.mjs` verifying the grilling instruction carries these additions without turning judgment into a deterministic script.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contract-grilling-rules`: grilling recommendations distinguish grounded sources from assumptions, preserve existing observable contracts unless explicitly questioned, consider input/state edge outcomes, and confirm proposal capability coverage.

## Impact

- `schemas/aihero/schema.yaml` (grilling artifact instruction only; vanilla OpenSpec text and vendored stock skills remain untouched).
- `test/05-schema-stages.test.mjs` (structural assertions).
- `openspec/specs/contract-grilling-rules/spec.md` (updated when archived).
