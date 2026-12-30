# review-gate Specification

## Purpose

Ensures OpenSpec verify is the authoritative gate that must pass before adversarial review, while AI Hero's internal review remains non-binding.

## Requirements

### Requirement: Review gate blocks adversarial review until OpenSpec verify passes
`review-gate.mjs` SHALL check `openspec validate <id> --strict`, task completion in `tasks.md`, change-folder layout, and grilling/spec validity, returning `verdict: "BLOCKED"` and `adversarialReviewAllowed: false` if any check fails.

#### Scenario: Incomplete tasks or invalid grilling blocks adversarial review
- **WHEN** a change has an unchecked task in `tasks.md` or an invalid `grilling-context.md`
- **THEN** `review-gate.mjs` exits non-zero with `verdict: "BLOCKED"` and `adversarialReviewAllowed: false`

#### Scenario: Passing OpenSpec verify unblocks adversarial review
- **WHEN** strict validation, tasks, layout, and grilling/spec all pass
- **THEN** `review-gate.mjs` exits 0 with `verdict: "PASSED"`, `authority: "openspec-verify"`, and `aiheroInternalReview: "non-binding"`
