# contract-grilling-rules Specification

## Purpose

Requires explicit user-confirmed answers for API shape/SLA, event shape, and DB schema + rollout/migration in grilling-context.md.

## Requirements

### Requirement: Mandatory contract sections cannot be omitted or assumed
openspec-aihero validate-grilling SHALL exit non-zero when any of API Shape & SLA, Event Shape, or DB Schema & Rollout/Migration is missing, empty, or contains a literal template leftover: TBD, TODO, or <explicit answer. It SHALL NOT infer unconfirmed assumptions from other natural-language words or phrases.

#### Scenario: Literal template leftover fails validate-grilling
- **WHEN** a contract section contains TBD, TODO, or <explicit answer
- **THEN** openspec-aihero validate-grilling exits non-zero

#### Scenario: Missing or empty contract section fails
- **WHEN** a mandatory contract section is missing or empty
- **THEN** openspec-aihero validate-grilling exits non-zero

#### Scenario: Content judgment is left to the agent
- **WHEN** every contract section is non-empty and contains no literal template leftover
- **THEN** openspec-aihero validate-grilling exits 0 regardless of other wording

### Requirement: TODO and TBD placeholders are case-sensitive
openspec-aihero validate-grilling SHALL reject the uppercase placeholders TODO and TBD. Lowercase domain words such as todo, todos, and tbd in answered contract sections SHALL pass.

#### Scenario: Answered todo-domain contract passes
- **WHEN** every contract section is answered and mentions a todo or todos
- **THEN** openspec-aihero validate-grilling exits 0, while the same section containing TODO or TBD exits non-zero

### Requirement: Grilling agent confirms each contract section
The grilling-context template SHALL instruct the agent that each contract section must be explicitly confirmed with the user or marked N/A — confirmed with user: <reason>, with no unconfirmed assumptions.

#### Scenario: Agent records contract decisions
- **WHEN** the agent writes grilling-context.md from its template
- **THEN** the template requires explicit user confirmation or a user-confirmed N/A for each contract section
