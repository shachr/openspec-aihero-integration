## Why

The second dogfood (#48) found that the proposal-stage split instruction says "Each child gets a vanilla proposal narrowed to its slice". `changeset create` only creates each child's `.openspec.yaml`, so no `proposal.md` exists. An agent that reads the sentence literally may look for a generated proposal or assume the proposal stage is already done.

## What Changes

- Reword Step 4 of the 7-step split workflow in the aihero proposal instruction to: "Write each child a vanilla proposal narrowed to its slice (the command does not create proposal.md)."

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dynamic-changeset-updates`: the split workflow instruction tells the agent to write each child's proposal itself.

## Impact

Only one sentence of instruction text changes. Stock skills and vanilla OpenSpec text remain unchanged.
