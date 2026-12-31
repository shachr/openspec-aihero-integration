# review-gate Specification

## Purpose

Enforces OpenSpec verify as the authoritative gate before adversarial review via `openspec-aihero review-gate` while marking AI Hero internal review non-binding.

## Requirements

### Requirement: Review gate blocks adversarial review until OpenSpec verify passes
`openspec-aihero review-gate` (wired to `change.apply.completed` in `presets/aihero.yaml`) SHALL block when strict validation, ticket completion, layout, or grilling/spec fails, and SHALL return `verdict: "PASSED"`, `authority: "openspec-verify"`, and `aiheroInternalReview: "non-binding"` once all checks pass.

#### Scenario: Incomplete tasks block review gate
- **WHEN** an `aihero` change has an unchecked acceptance checkbox in `tickets/*.md`
- **THEN** `openspec-aihero review-gate` exits non-zero with `verdict: "BLOCKED"`

#### Scenario: Passing OpenSpec verify unblocks adversarial review
- **WHEN** strict validation, tickets, layout, and grilling/spec all pass
- **THEN** `openspec-aihero review-gate` exits 0 with `verdict: "PASSED"` and `authority: "openspec-verify"`

### Requirement: Review gate checks ticket files and ticket update rules
For `aihero` changes, `openspec-aihero review-gate` SHALL count acceptance checkboxes across `tickets/*.md`, SHALL fail when a non-superseded ticket with every box ticked does not have `Status: done` or a `Status: done` ticket still has open boxes, and SHALL fail when `openspec-aihero check-tickets` fails against git `HEAD` (or `--base <ref>`). Golden-path `bugfix` and `docs-only` changes SHALL keep checking their own `tasks.md`.

#### Scenario: Status and checkbox mismatch blocks review gate
- **WHEN** every acceptance box in a ticket is ticked but its status is not `done`
- **THEN** `openspec-aihero review-gate` exits non-zero with `verdict: "BLOCKED"`

### Requirement: Review gate includes the layout audit
`openspec-aihero review-gate` SHALL run the layout audit, including tickets stored outside `openspec/changes/<id>/tickets/`, and SHALL fail when that audit fails.

#### Scenario: Tickets outside tickets directory block the review gate
- **WHEN** a change has ticket files under `issues/`
- **THEN** `review-gate` exits non-zero and reports the ticket location

### Requirement: Golden-path review gate uses tasks.md
For bugfix and docs-only changes, `openspec-aihero review-gate` SHALL judge completion from `tasks.md` and SHALL NOT apply ticket completion or ticket update rules. Strict validation and the layout audit SHALL still apply. Bugfix and docs-only SHALL keep `tasks.md`, and bugfix SHALL NOT use grilling, to-spec, to-tickets, or implement-spec.

#### Scenario: Incomplete golden-path tasks block the review gate
- **WHEN** a bugfix or docs-only change has an unchecked task
- **THEN** the review gate is blocked

#### Scenario: Complete golden-path tasks pass
- **WHEN** every task in a bugfix or docs-only `tasks.md` is checked and validation and layout pass
- **THEN** the review gate passes without ticket checks

### Requirement: Review gate checks spec coverage for aihero changes
`openspec-aihero review-gate` SHALL run `check-spec-coverage` for aihero changes and SHALL block when `design.md` does not cover the delta-spec requirements. Bugfix and docs-only changes SHALL skip that check.

#### Scenario: Missing coverage blocks review
- **WHEN** an aihero change has a delta requirement that is not listed in the `## OpenSpec coverage` section of `design.md`
- **THEN** the review gate exits non-zero

### Requirement: README describes automatic workflow enablement
The README SHALL say that setup enables missing OpenSpec workflows and keeps workflows already enabled.

#### Scenario: README mentions setup workflow enablement
- **WHEN** the README describes missing OpenSpec workflows
- **THEN** it says setup enables missing workflows and keeps workflows already enabled

### Requirement: Review agent judges contract sections for unconfirmed assumptions
The review-gate lifecycle action in presets/aihero.yaml SHALL instruct the agent to judge each contract section in grilling-context.md (API / Interface Shape & SLA, Event Shape, DB Schema & Rollout/Migration, Behavior Contract, and Observability Contract) and Confirmed Intent in proposal.md for unconfirmed assumptions and to block adversarial review if any are found. The review-gate command SHALL remain a structural check.

#### Scenario: Agent receives the review gate action
- **WHEN** OpenSpec delivers the change.apply.completed review-gate action
- **THEN** its instructions require the structural review-gate command and an agent judgment of each contract section, blocking review if any unconfirmed assumption is found

### Requirement: README distinguishes deterministic and agentic checks
The README SHALL contain a Deterministic vs agentic checks section stating that every judgment call must be agentic, never keyword or phrase matching, that deterministic code performs only structural checks, and classifying every check.

#### Scenario: Reader checks responsibility for a check
- **WHEN** a reader opens the README section Deterministic vs agentic checks
- **THEN** the section lists the deterministic structural checks and the judgments assigned to the agent

### Requirement: Review gate structurally checks the glossary delta
For aihero changes, openspec-aihero review-gate SHALL run the structural glossary-delta check used by archive preflight. It SHALL block when glossary-delta.md cannot be parsed, when the planned merge conflicts with GLOSSARY.md, or when GLOSSARY-MAP.md exists. It SHALL NOT judge whether a term belongs in the glossary.

#### Scenario: Invalid glossary delta blocks review
- **WHEN** an aihero change has a glossary-delta.md that adds a term already in GLOSSARY.md
- **THEN** the review gate exits non-zero and reports the glossary-delta check as failed

### Requirement: Review gate checks Purpose length for new capability specs
For aihero and bugfix changes, openspec-aihero review-gate SHALL refuse when a spec for a capability that does not yet exist under openspec/specs has a ## Purpose shorter than 50 characters. The refusal SHALL name the spec and tell the agent to expand the Purpose. The check SHALL count characters only.

#### Scenario: Short Purpose blocks review
- **WHEN** a new capability spec has a ## Purpose shorter than 50 characters
- **THEN** the review gate exits non-zero, names the spec, and asks the agent to expand the Purpose

### Requirement: Review gate names duplicate metadata keys
When review-gate receives OpenSpec's generic unreadable-preset error and the change's .openspec.yaml contains duplicate YAML keys, review-gate SHALL remain blocked and name the duplicate key and the file. Other unreadable-preset errors SHALL retain their original message.

#### Scenario: Duplicate key blocks review gate
- **WHEN** review-gate runs for a change whose .openspec.yaml repeats skip_specs and OpenSpec cannot determine the preset
- **THEN** review-gate is blocked and names skip_specs and the .openspec.yaml file
