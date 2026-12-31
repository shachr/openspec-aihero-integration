# Design: review-gate

## Context

AI Hero's implement-spec runs an internal code review. The integration needs OpenSpec verify to remain the authority before adversarial review. Golden-path bugfix and docs-only changes keep a simple tasks.md and do not use the AI Hero ticket flow.

## Decision

`openspec-aihero review-gate` is the auto `change.apply.completed` action. It runs strict validation, checks completion, runs the layout audit, and for aihero changes checks grilling and spec contracts. AI Hero internal review is reported as non-binding.

For bugfix and docs-only, completion comes from tasks.md. Ticket completion, ticket status consistency, and ticket update rules are not applied. Strict validation and layout still apply.

## Alternatives rejected

- Trusting AI Hero's internal code review as the gate: it is not OpenSpec verify and can pass while specs or tickets are incomplete.
- Applying ticket rules to bugfix and docs-only: those schemas track tasks.md, not tickets/*.md.

The review gate also runs spec coverage for aihero changes against `design.md`.

## Consequences

Adversarial review is allowed only when the review gate passes. Golden-path changes are gated on their own checklist without ticket rules. The review gate does not run the golden-path fit check. The README says setup enables missing OpenSpec workflows.

## Deterministic and agentic review

The review-gate command checks only structure: validation, files, completion checkboxes, metadata, git state, headings, and literal template leftovers. The accompanying lifecycle instruction asks the agent to read each contract section and block adversarial review when it finds an unconfirmed assumption. The README documents this division for all checks.

The review gate also runs the structural glossary-delta check for aihero changes. Whether a term belongs in the glossary stays with the agent.

The review gate also counts the ## Purpose of a new capability spec and refuses when it is shorter than 50 characters. Purpose quality stays with the agent.

## Duplicate metadata diagnostics

Review-gate reuses src/metadata-error.mjs, introduced for archive, to translate OpenSpec's generic unreadable-preset error when .openspec.yaml has duplicate keys. The validation check still fails and the metadata file is not modified.
