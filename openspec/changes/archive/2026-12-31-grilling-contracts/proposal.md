# Proposal: grilling-contracts

## Confirmed Intent

- **Outcome**: Grilling covers every relevant contract without tiring the human.
- **User**: Agents conducting grilling and humans answering them.
- **Why now**: Current grilling repeats questions about unrelated surfaces and misses behavior and observability.
- **Success**: Intent is confirmed at proposal time, and five surfaces are considered with untouched ones confirmed together.
- **Constraint**: Stock skills stay unchanged; scripts check only structure; free tools only.
- **Out of scope**: Changing the stock grilling mechanics, vendoring Addy Osmani's skills, or adding vendor-specific observability rules.
- **User confirmation**: Yes. The owner approved the original specification and the change moving the restatement to the proposal stage.

## Why

Grilling currently requires the agent to ask separately about three contract surfaces and does not cover observable behavior or observability. Grilling should cover every relevant contract while keeping the authoring experience efficient for the human.

## What Changes

- Widen API Shape & SLA to API / Interface Shape & SLA and add Behavior Contract and Observability Contract, keeping Event Shape and DB Schema & Rollout/Migration.
- Add these surfaces as branches of the existing AI Hero design tree, ask one grouped confirmation for clearly untouched surfaces, and record facts already found in the project.
- Before writing an aihero proposal, run a short interview only when the ask is underspecified, then confirm a short restatement of intent and record it in proposal.md as Confirmed Intent. Grilling reuses that intent.
- **BREAKING**: validate-grilling requires the five contract sections and checks Confirmed Intent in the aihero proposal. Changes in flight may retain the old API Shape & SLA heading and their existing proposal.
- Extend review-gate and apply-stage instructions, documentation, and tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- contract-grilling-rules
- schema-stages
- review-gate

## Impact

aihero schema, proposal and grilling templates, aihero preset, validate-grilling, review gate (through the shared validator), tests, README, and dogfooding guide.

Classification: aihero, because this changes the agent workflow and the CLI validator and is not limited to a bug fix or documentation. This is one small slice and does not need a change set.
