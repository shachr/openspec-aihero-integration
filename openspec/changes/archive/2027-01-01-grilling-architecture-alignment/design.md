# Gated Architecture Alignment During Grilling

## Problem Statement

Without an explicit architecture-alignment point during grilling, agents either jump straight into technical contract details—implicitly committing to an unchosen architecture when new infrastructure or components are needed—or invent unnecessary alternatives when the existing architecture already fits. At the same time, a rigid numbered workflow would add ceremony when a change has no architecture question.

## Solution

Add a concise, intent-based **Architecture alignment** paragraph to the `grilling` artifact instruction in `schemas/aihero/schema.yaml` (informed by `grilling-context.md`):

- **Default shape, adaptable by practical need**: settle architecture-deciding observable behavior before technical contract details because architecture depends on behavior and technical details depend on architecture, while letting the agent skip, merge, or reorder whenever a change does not need it.
- **Reuse gate (agentic judgment)**: if the existing architecture handles the change, state which existing component or pattern it reuses in one grounded line and move on without inventing alternatives.
- **New-architecture alignment**: only when the existing architecture cannot satisfy the agreed behavior or a genuine constraint from the proposal, code, or owner's own words (not merely the owner agreeing to an agent recommendation), present 2–3 grounded approaches with concrete trade-offs, implied contracts, and a recommendation, and let the owner pick before dependent design-contract questions. Keep internal-only choices (libraries, code structure) out of grilling.
- **Persistence for design**: record either the one-line reuse grounding, or the chosen approach with rejected alternatives and one-line reasons, in `grilling-context.md` so `design.md` can build on it.

## User Stories

1. As a repository owner whose change fits the existing architecture, I want the agent to state the reused component/pattern in one grounded line and move on without presenting alternatives, so grilling stays fast and noise-free.
2. As a repository owner whose change requires new architecture, I want the agent to settle architecture-deciding behavior first and then present 2–3 grounded approaches with trade-offs before asking dependent design-contract questions, so I choose the architecture explicitly.
3. As a repository owner authoring `design.md`, I want `grilling-context.md` to record either the reuse grounding or the chosen approach and rejected alternatives with one-line reasons, so `design.md` captures why the architecture was chosen.

## Implementation Decisions

- Edit only `schemas/aihero/schema.yaml` (the `grilling` artifact instruction) and add structural tests in `test/05-schema-stages.test.mjs`.
- Avoid numbered workflow phases, per-step checklists, or deterministic keyword lists for "new architecture"; keep the rule intent-based and agentic.
- Do not include the Scope guard paragraph (deferred to its own experiment).
- Keep `openspec-aihero validate-grilling` structural-only and leave `vendor/mattpocock-skills/` and vanilla OpenSpec text untouched.

## Testing Decisions

- Add a structural test in `test/05-schema-stages.test.mjs` verifying that the grilling instruction contains the gated architecture-alignment guidance, the reuse vs new-architecture outcomes, the genuine-constraint rule, the recording requirement, adaptability without rigid numbered phases, and no Scope guard.
- Run `npm test`, `npm run vendor:check`, and `openspec validate --all --strict`.
- Smoke-test `openspec-aihero setup` in an isolated scratch repository to confirm the generated grilling instruction includes both Slice 24 and Slice 25 additions with vanilla parts unchanged.

## Out of Scope

- Scope guard wording (separate upcoming experiment).
- Deterministic checks for architecture alignment in `validate-grilling`.
- Changes to `vendor/mattpocock-skills/`, vanilla OpenSpec templates, or golden-path schemas.
