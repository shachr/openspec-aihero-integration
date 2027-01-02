## REMOVED Requirements

### Requirement: Review gate blocks adversarial review until OpenSpec verify passes
**Reason**: Removed `openspec-aihero review-gate` and adversarial-review wording in favor of stock AI Hero `code-review` followed by `openspec-verify-change`.
**Migration**: Run stock `code-review` from `implement-spec`, then `openspec-verify-change`, then `/retro`.

### Requirement: Review gate checks ticket files and ticket update rules
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Run `openspec-aihero check-tickets` directly after ticket updates.

### Requirement: Review gate includes the layout audit
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Layout audit runs in `apply-preflight` and `archive` preflight via `openspec-aihero check-layout`.

### Requirement: Golden-path review gate uses tasks.md
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Use `openspec-verify-change` and `openspec-aihero archive`.

### Requirement: Review gate checks spec coverage for aihero changes
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: `openspec-aihero check-spec-coverage` runs after tickets, in `apply-preflight`, and in `archive` preflight.

### Requirement: Review agent judges contract sections for unconfirmed assumptions
**Reason**: Removed `openspec-aihero review-gate` and the five contract headings.
**Migration**: Use Hyrum's Law grilling and `openspec-verify-change`.

### Requirement: Review gate structurally checks the glossary delta
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Glossary delta is checked structurally by `validate-grilling`, `archive-promote`, and `archive` preflight.

### Requirement: Review gate checks Purpose length for new capability specs
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Purpose length is checked by `archive-promote`, `archive` preflight, and `openspec validate --strict`.

### Requirement: Review gate names duplicate metadata keys
**Reason**: Removed `openspec-aihero review-gate`.
**Migration**: Duplicate metadata keys are named by `archive`, `archive-promote`, and `changeset check-archive-order`.
