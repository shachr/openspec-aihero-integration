## Why

The #47 dogfood found two instruction bugs. Agents using a remote preset cannot locate the retro schema template, and one proposal-stage command for replacing a change omits the required `--plan` flag.

## What Changes

- Inline the retro skeleton in the aihero apply instruction and the `verify-and-retro` action, and remove the unused separate retro template.
- Add `--plan <plan.json>` to the `changeset create --replace-change` example in the proposal instruction.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `retro`: retro instructions include the skeleton inline.
- `change-set-support`: proposal decomposition commands include the required plan flag.

## Impact

Only instruction text changes. Stock skills and vanilla OpenSpec text remain unchanged.
