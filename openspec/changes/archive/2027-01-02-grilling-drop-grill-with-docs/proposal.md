## Why

The aihero grilling instruction mentions `grill-with-docs`, although the workflow invokes `/grilling` and `/domain-modeling` directly. Removing these mentions shortens the instruction.

## What Changes

- Remove the two mentions of grill-with-docs from the grilling-stage instruction in `schemas/aihero/schema.yaml`.
- Remove the matching parenthetical from the grilling stage description in `README.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No current spec requirement or scenario mentions grill-with-docs.

## Impact

Wording only. The agent still invokes the same two stock skills, and grill-with-docs only calls those skills. Stock skills remain unchanged.
