# Proposal: integration-evals

## Why

Every slice in the OpenSpec + AI Hero integration needs deterministic, repeatable verification using zero paid dependencies and real OpenSpec 2.5.0 CLI runs on temporary fixture repositories, plus complete documentation for dogfooding.

## What Changes

- Add `evals/integration.test.mjs` (`node:test`) covering all 11 prior slices, vendored AI Hero skill byte-identity against upstream at the pinned commit, the `tasks` stage, draft-PR-only `apply` guard, and OpenSpec `lifecycle:` block validity.
- Add `templates/ci-evals.yml` for GitHub Actions CI on `pull_request` for any base branch.
- Complete `README.md` with installation, workflow, eval scope, and dogfooding guide.

## Capabilities

### New Capabilities

- `integration-evals`: Deterministic automated eval suite proving every integration slice and upstream skill byte-identity against real OpenSpec CLI fixture repos.

### Modified Capabilities

## Impact

- New `evals/integration.test.mjs`, `templates/ci-evals.yml`, and full `README.md`.
