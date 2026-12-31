## MODIFIED Requirements

### Requirement: Review agent judges contract sections for unconfirmed assumptions
The review-gate lifecycle action in presets/aihero.yaml SHALL instruct the agent to judge each contract section in grilling-context.md (API / Interface Shape & SLA, Event Shape, DB Schema & Rollout/Migration, Behavior Contract, and Observability Contract) and Confirmed Intent in proposal.md for unconfirmed assumptions and to block adversarial review if any are found. The review-gate command SHALL remain a structural check.

#### Scenario: Agent receives the review gate action
- **WHEN** OpenSpec delivers the change.apply.completed review-gate action
- **THEN** its instructions require the structural review-gate command and an agent judgment of each contract section, blocking review if any unconfirmed assumption is found
