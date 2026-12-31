## MODIFIED Requirements

### Requirement: Grilling instruction requires confirmed contract sections
The aihero grilling instruction SHALL tell the agent that each contract section must be explicitly confirmed with the user or marked N/A — confirmed with user: <reason>, with no unconfirmed assumptions. It SHALL add five contract surfaces to the stock grilling rounds, ask about touched surfaces, group untouched surfaces into one first-round confirmation, record existing facts, and reuse the confirmed intent from proposal.md.

#### Scenario: Agent receives grilling instructions
- **WHEN** OpenSpec returns the grilling instruction for an aihero change
- **THEN** the instruction requires explicit user confirmation or a user-confirmed N/A for each contract section and forbids unconfirmed assumptions

#### Scenario: Agent receives efficient contract coverage instructions
- **WHEN** OpenSpec returns the grilling instruction for an aihero change
- **THEN** the instruction describes five contract surfaces, the grouped N/A question, lookup of existing facts, and the reuse of Confirmed Intent from proposal.md

## ADDED Requirements

### Requirement: Apply stage covers all contract surfaces
The aihero apply instructions SHALL tell the reviewing agent to judge API / Interface Shape & SLA, Event Shape, DB Schema & Rollout/Migration, Behavior Contract, Observability Contract, and Confirmed Intent in proposal.md.

#### Scenario: Agent applies an aihero change
- **WHEN** OpenSpec returns the apply instructions for an aihero change
- **THEN** the review instructions name all five contract surfaces and Confirmed Intent

### Requirement: AI Hero proposal confirms intent before classification
Before writing proposal.md, the aihero proposal instruction SHALL direct the agent to interview the user briefly only if the ask is underspecified, and in all cases to record an explicitly confirmed restatement of intent under ## Confirmed Intent before classification and the scope check. The aihero proposal template SHALL include this section. Bugfix and docs-only SHALL require neither the interview nor the restatement.

#### Scenario: Underspecified ask needs a short interview
- **WHEN** the agent judges that the ask lacks its user, why now, success criteria, or binding constraint
- **THEN** the short interview starts with a one-line hypothesis and confidence number, attaches guesses to questions, and stops when the agent can predict the user answers

#### Scenario: Clear ask skips the interview
- **WHEN** the agent judges that the ask is clear
- **THEN** the proposal instructions skip the interview and restate Outcome, User, Why now, Success, Constraint, and mandatory Out of scope, requiring an explicit yes

#### Scenario: Golden-path change
- **WHEN** the change uses bugfix or docs-only
- **THEN** its schema requires neither the initial interview nor the restatement of intent
