# contract-grilling-rules Specification

## Purpose

Requires explicit user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration in grilling-context.md.

## Requirements

### Requirement: TODO and TBD placeholders are case-sensitive
openspec-aihero validate-grilling SHALL reject the uppercase placeholders TODO and TBD. Lowercase domain words such as todo, todos, and tbd in answered contract sections SHALL pass.

#### Scenario: Answered todo-domain contract passes
- **WHEN** every contract section is answered and mentions a todo or todos
- **THEN** openspec-aihero validate-grilling exits 0, while the same section containing TODO or TBD exits non-zero

### Requirement: Grilling context validates Session log, placeholders, glossary delta, and ADRs
`openspec-aihero validate-grilling` SHALL fail when `grilling-context.md` is missing, empty, lacks a non-empty `## Session log` section, contains case-sensitive `TBD` or `TODO`, has an invalid `glossary-delta.md`, or has a numerically prefixed file under `adrs/`. It SHALL NOT enforce fixed contract headings or proposal Confirmed Intent.

#### Scenario: Missing or empty Session log fails
- **WHEN** `grilling-context.md` lacks `## Session log` or its body is empty
- **THEN** `openspec-aihero validate-grilling` exits non-zero

#### Scenario: Valid Session log with optional glossary and unnumbered ADRs passes
- **WHEN** `grilling-context.md` has a non-empty `## Session log` without `TBD` or `TODO`, and any glossary delta and ADRs are structurally valid
- **THEN** `openspec-aihero validate-grilling` exits 0

### Requirement: Grilling recommendations distinguish grounded sources from assumptions
The `aihero` grilling instruction SHALL require every recommended answer to either cite its grounding (such as a file path, proposal section, glossary term, existing code convention, or the owner's own words) or be explicitly marked `Assumption`. It SHALL require the closing shared-understanding confirmation recorded in `grilling-context.md` to list accepted assumptions under `Assumptions you're accepting`.

#### Scenario: Grounded recommendation cites its source
- **WHEN** a recommended answer rests on an existing file, proposal section, glossary term, code convention, or owner statement
- **THEN** the recommendation cites that source instead of presenting it as an unattributed guess

#### Scenario: Unbacked recommendation is labeled as an assumption and summarized at close
- **WHEN** a recommended answer is the agent's own guess with no backing source
- **THEN** it is explicitly marked `Assumption`, and any assumption the owner accepts is listed under `Assumptions you're accepting` in the closing shared-understanding round in `grilling-context.md`

#### Scenario: No accepted assumptions produces no invented entries
- **WHEN** every agreed decision is grounded or the owner replaces every assumption with an explicit answer
- **THEN** no fabricated assumptions are listed in the closing summary

#### Scenario: Repeated grilling rounds preserve assumption labeling idempotently
- **WHEN** grilling is revisited or repeated across rounds for the same change
- **THEN** accepted assumptions remain distinguishable from grounded facts and any new guesses are still marked `Assumption`

### Requirement: Grilling preserves existing observable contracts unless explicitly questioned
The `aihero` grilling instruction SHALL state that existing observable contracts (endpoints, event payloads, stored state, report outputs, and side effects) stay unchanged unless the proposal asks to change them, and SHALL direct the agent to raise any warranted contract change as its own explicit question rather than folding it into a recommendation.

#### Scenario: Proposal does not request changing an existing contract
- **WHEN** grilling touches code adjacent to an existing endpoint, event payload, stored state, or report output that the proposal did not ask to change
- **THEN** recommendations keep that existing contract unchanged

#### Scenario: Warranted change to an existing contract is raised explicitly
- **WHEN** the agent sees a reason to change an existing observable contract that the proposal did not ask to change
- **THEN** the agent raises it as its own explicit question instead of folding the change into a recommendation

### Requirement: Grilling considers input and state edge outcomes
The `aihero` grilling instruction SHALL direct the agent to consider how observable behavior changes when inputs and states introduced or relied on by the change are missing, empty, invalid, at a boundary, repeated, or arrive concurrently, asking only about outcomes not already settled.

#### Scenario: Unsettled edge outcomes are asked without redundant questions
- **WHEN** a change introduces or relies on inputs or states whose missing, empty, invalid, boundary, repeated, or concurrent outcomes are not yet settled
- **THEN** the agent asks about the unsettled outcomes and skips cases already settled by the proposal or codebase

#### Scenario: Separators, nested values, and repeated inputs are covered by intent
- **WHEN** an input can contain special separators, nested structures, or repeated deliveries that affect observable behavior
- **THEN** the agent addresses those unsettled outcomes under invalid, boundary, or repeated edge cases without following a fixed checklist

### Requirement: End-of-grilling scope check confirms proposal capability coverage
The `aihero` grilling instruction SHALL direct the agent during the end-of-grilling scope check to confirm that the proposal's capability list covers every capability touched by the agreed behavior and raise any gap with the user.

#### Scenario: Agreed behavior stays within listed capabilities
- **WHEN** every capability touched by the agreed grilling decisions is already listed in `proposal.md`
- **THEN** the scope check confirms coverage without unnecessary edits

#### Scenario: Grilling uncovers an unlisted capability
- **WHEN** the agreed behavior touches a capability missing from `proposal.md`
- **THEN** the agent raises that gap with the user before completing grilling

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
