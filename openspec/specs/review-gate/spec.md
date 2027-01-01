# review-gate Specification

## Purpose

Historical capability from slice 11. Slice 19 removed `openspec-aihero review-gate`; after implementation the aihero workflow runs stock AI Hero code-review, then openspec-verify-change, then /retro. The remaining requirements cover README descriptions.

## Requirements

### Requirement: README describes automatic workflow enablement
The README SHALL say that setup enables missing OpenSpec workflows and keeps workflows already enabled.

#### Scenario: README mentions setup workflow enablement
- **WHEN** the README describes missing OpenSpec workflows
- **THEN** it says setup enables missing workflows and keeps workflows already enabled

### Requirement: README distinguishes deterministic and agentic checks
The README SHALL contain a Deterministic vs agentic checks section stating that every judgment call must be agentic, never keyword or phrase matching, that deterministic code performs only structural checks, and classifying every check.

#### Scenario: Reader checks responsibility for a check
- **WHEN** a reader opens the README section Deterministic vs agentic checks
- **THEN** the section lists the deterministic structural checks and the judgments assigned to the agent
