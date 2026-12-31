# contract-grilling-rules Specification

## Purpose

Requires explicit user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration in grilling-context.md.

## Requirements

### Requirement: Mandatory contract sections cannot be omitted or assumed
openspec-aihero validate-grilling SHALL exit non-zero when any of the interface section (API / Interface Shape & SLA), Event Shape, DB Schema & Rollout/Migration, Behavior Contract, or Observability Contract is missing, empty, or contains a literal template leftover: TBD, TODO, or <explicit answer. It SHALL accept the legacy heading API Shape & SLA in place of API / Interface Shape & SLA. It SHALL NOT infer unconfirmed assumptions from other natural-language words or phrases.

#### Scenario: Literal template leftover fails validate-grilling
- **WHEN** a contract section contains TBD, TODO, or <explicit answer
- **THEN** openspec-aihero validate-grilling exits non-zero

#### Scenario: Missing or empty contract section fails
- **WHEN** a mandatory contract section is missing or empty
- **THEN** openspec-aihero validate-grilling exits non-zero

#### Scenario: Legacy interface heading remains valid
- **WHEN** grilling-context.md uses API Shape & SLA and contains the other four contract sections
- **THEN** openspec-aihero validate-grilling exits 0

#### Scenario: Content judgment is left to the agent
- **WHEN** every contract section is non-empty and contains no literal template leftover
- **THEN** openspec-aihero validate-grilling exits 0 regardless of other wording

### Requirement: TODO and TBD placeholders are case-sensitive
openspec-aihero validate-grilling SHALL reject the uppercase placeholders TODO and TBD. Lowercase domain words such as todo, todos, and tbd in answered contract sections SHALL pass.

#### Scenario: Answered todo-domain contract passes
- **WHEN** every contract section is answered and mentions a todo or todos
- **THEN** openspec-aihero validate-grilling exits 0, while the same section containing TODO or TBD exits non-zero

### Requirement: Grilling agent confirms each contract section
The grilling-context template SHALL include all five contract sections, and SHALL instruct the agent that each contract section must be explicitly confirmed with the user or marked N/A — confirmed with user: <reason>, with no unconfirmed assumptions.

#### Scenario: Agent records contract decisions
- **WHEN** the agent writes grilling-context.md from its template
- **THEN** the template requires explicit user confirmation or a user-confirmed N/A for each contract section

### Requirement: AI Hero proposal contains confirmed intent
openspec-aihero validate-grilling SHALL fail for an aihero change when proposal.md lacks a non-empty ## Confirmed Intent section, that section lacks a non-empty Out of scope line, or that section contains a literal template leftover. If the grilling context retains the legacy API Shape & SLA heading, a proposal without Confirmed Intent SHALL remain valid for changes in flight. Bugfix and docs-only changes SHALL NOT be subject to this check.

#### Scenario: Proposal intent is missing or incomplete
- **WHEN** a new aihero change has no Confirmed Intent in proposal.md, or that section is empty or lacks Out of scope
- **THEN** validate-grilling exits non-zero

#### Scenario: In-flight change retains legacy proposal
- **WHEN** grilling-context.md retains the legacy API Shape & SLA heading, contains the other four completed contract sections, and proposal.md has no Confirmed Intent
- **THEN** validate-grilling exits 0

#### Scenario: Golden path has no confirmed intent
- **WHEN** the change uses bugfix or docs-only
- **THEN** no confirmed-intent check is applied
