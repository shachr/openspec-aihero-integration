# Design: update-regrill

## Context

A mid-change update must refresh grilling context and regenerate the spec. Ticket history must not be lost.

## Decision

Git is the ticket baseline. `update-regrill` refuses to run outside a git repository or when ticket files have uncommitted changes. `check-tickets` compares tickets with `HEAD` by default, or with `--base`.

Ticket update rules: done tickets stay frozen; obsolete tickets that were not started are superseded rather than deleted; new tickets continue numbering after the highest existing number; in-progress tickets need the user's decision.

`update-regrill` augments `grilling-context.md`, deletes stale `design.md`, and marks design ready. The update instructions also tell the agent to update the delta specs, not only regenerate `design.md` and the tickets.

## Alternatives rejected

- Snapshot files beside the tickets: they duplicate git and can drift.
- Deleting obsolete tickets: history of the decision would disappear.

## Consequences

Ticket comparisons use committed git state. Updates preserve done and superseded tickets.
