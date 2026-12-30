# Proposal: review-gate

## Why

AI Hero's `/implement-spec` runs an internal `code-review` step (step 7), which could be mistaken for a final approval gate. In this integration, OpenSpec verify must remain the authoritative gate before adversarial review, and AI Hero's internal review must remain explicitly non-binding.

## What Changes

- Add `scripts/review-gate.mjs` that runs OpenSpec strict validation, tasks completion, layout audit, and grilling/spec validation, returning `PASSED` or `BLOCKED` with `authority: "openspec-verify"` and `aiheroInternalReview: "non-binding"`.
- Add the Review Gate Override to `schemas/aihero/schema.yaml` (`apply.instruction`).
- Wire `review-gate` onto `change.apply.completed` (`mode: auto`) in `templates/config.yaml`.

## Capabilities

### New Capabilities

- `review-gate`: Enforces OpenSpec verify as the authoritative gate before adversarial review while marking AI Hero's internal review non-binding.

### Modified Capabilities

## Impact

- New `scripts/review-gate.mjs`, updated `schemas/aihero/schema.yaml` and `templates/config.yaml`.
