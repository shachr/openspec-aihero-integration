# integration-evals Specification

## Purpose

Provides a deterministic, zero-cost automated eval suite proving all OpenSpec + AI Hero integration slices behave as specified against real OpenSpec CLI fixture repositories.

## Requirements

### Requirement: Deterministic eval suite covers every integration slice
`npm run evals` SHALL execute automated tests verifying vendored AI Hero skill byte-identity, setup verification and override failures, lifecycle block validity, change-folder layout, mandatory contract grilling rules, schema stages and draft-PR-only apply guard, golden-path classification and schema switching, archive promotion, change-set creation/dynamic updates/auto-archive, update-regrill, and review-gate authority.

#### Scenario: All integration evals pass locally
- **WHEN** `npm run evals` runs
- **THEN** every test case passes with exit code 0 and zero paid API calls
