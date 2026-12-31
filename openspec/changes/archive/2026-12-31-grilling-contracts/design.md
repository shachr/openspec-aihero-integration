# Specification

> **Source**: `grilling-context.md` (sole input; synthesized via AI Hero `/to-spec`).

## Problem Statement

Grilling asks about every contract surface separately, including irrelevant ones, misses observable behavior and observability, and does not start from a confirmed statement of intent.

## Solution

Confirm intent at the proposal stage, using a short interview only for underspecified asks. Consider five contract surfaces through the existing design-tree rounds and group untouched surfaces into one confirmation.

## User Stories

1. As an agent, I want to know which contracts to consider so that relevant behavior and signals are not missed.
2. As a human, I want only relevant questions so that authoring remains efficient.

## Implementation Decisions

- Replace only the mandatory contract portion of the aihero grilling instruction. Preserve upstream rounds, numbering, recommendations, and fact lookup.
- Update the grilling and proposal templates, with literal `<explicit answer ...>` placeholders in every required section.
- Extend `src/validate-grilling.mjs` with the new sections. Keep the existing API regex and add the new heading as an alternative. The review gate and update-regrill already call this validator.
- Old `## API Shape & SLA` is equivalent to the new interface heading. In-flight changes retaining that heading may also keep a proposal without Confirmed Intent. They must still add Behavior Contract and Observability Contract. A present Confirmed Intent section is always checked.
- An ask that clearly fits bugfix or docs-only may proceed directly to classification, because those schemas need neither the interview nor the restatement. A promoted golden-path change confirms its intent once at the start of aihero grilling.
- Update both copies of the review instruction in `presets/aihero.yaml` and the aihero apply stage.
- Update README and dogfooding documentation. AGENTS.md describes contributor rules and needs no change.

- Check proposal intent inside validate-grilling so the review gate and update-regrill enforce it too. Apply only to aihero.

## Testing Decisions

- Update existing fixtures and add CLI tests for both headings, each missing or empty section, placeholders, review gate, and delivered instructions.

## Out of Scope

- Editing stock skills, changing golden-path workflows, and vendor-specific observability rules.

## OpenSpec coverage

- ### Requirement: Mandatory contract sections cannot be omitted or assumed
- ### Requirement: Grilling agent confirms each contract section
- ### Requirement: Grilling instruction requires confirmed contract sections
- ### Requirement: Apply stage covers all contract surfaces
- ### Requirement: Review agent judges contract sections for unconfirmed assumptions
- ### Requirement: AI Hero proposal contains confirmed intent
- ### Requirement: AI Hero proposal confirms intent before classification
