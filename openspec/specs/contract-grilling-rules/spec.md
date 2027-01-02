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
