## ADDED Requirements

### Requirement: Grilling aligns on architecture only when existing architecture cannot be reused
The `aihero` grilling instruction SHALL guide architecture alignment by intent (defaulting to behavior before dependent design contracts while adapting to each change): state reuse in one grounded line without alternatives when existing architecture fits, and align on two or three grounded approaches before dependent design questions only when it cannot.

#### Scenario: Existing architecture can be reused
- **WHEN** the agreed behavior can be satisfied by reusing the existing architecture
- **THEN** the agent does not present architecture alternatives, states in one line which existing component or pattern it reuses grounded in the codebase, and continues so the owner can object if they disagree

#### Scenario: Existing architecture cannot be reused
- **WHEN** the agreed behavior or a genuine constraint from the proposal, codebase, or owner's own words requires architecture the codebase does not already have
- **THEN** the agent presents two or three grounded approaches with concrete trade-offs, implied contracts, and a recommendation, and the owner picks an approach before design-contract questions that depend on that choice

#### Scenario: Owner rejects all offered approaches or asks for another
- **WHEN** the owner rejects the presented architecture approaches or asks to explore another direction
- **THEN** the agent does not proceed to dependent design-contract questions until a grounded approach is agreed with the owner

#### Scenario: Behavior answer flips whether existing architecture can be reused
- **WHEN** an owner's answer to a behavioral question (such as crash durability or consistency) changes whether the existing architecture can be reused
- **THEN** the agent adapts without following a rigid script, either presenting grounded approaches when reuse is no longer viable or moving on with a one-line reuse statement when reuse becomes viable

#### Scenario: Change with no architecture question skips architecture alignment
- **WHEN** a change involves no architecture choice (such as a documentation or localized behavior change where the architecture is already obvious)
- **THEN** the agent skips architecture alignment without forcing unnecessary steps or filler questions

#### Scenario: Owner accepting an agent recommendation does not force architecture alternatives
- **WHEN** a constraint exists only because the owner said yes to the agent's own recommendation rather than from the proposal, codebase, or owner's own words
- **THEN** that acceptance alone is not treated as a constraint that justifies inventing new architecture approaches

### Requirement: Grilling records the architecture decision for design
The `aihero` grilling instruction SHALL direct the agent to record the architecture outcome in `grilling-context.md`—either the one-line reuse grounding, or the chosen approach alongside rejected alternatives and one-line reasons—so `design.md` can build on it.

#### Scenario: Recorded decision reflects latest agreed architecture idempotently
- **WHEN** grilling finishes or is revisited across repeated or nested rounds for the same change
- **THEN** `grilling-context.md` records the current reuse grounding or chosen approach with rejected alternatives and one-line reasons without leaving contradictory stale architecture decisions for `design.md`
