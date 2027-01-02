# Proposal: vendor-bump

## Why

The integration should vendor the current upstream AI Hero skills and include the retro skill and its writing-for-agents dependency, without editing stock skill files.

## What Changes

- Re-vendor mattpocock/skills at the current upstream main commit with vendor:bump, byte-for-byte.
- Add retro from skills/engineering/retro and writing-for-agents from skills/productivity/writing-for-agents to the vendored and installed set.
- Audit schema and instruction overrides that cite a specific AI Hero skill step or section, and fix any that upstream renumbered.

## Capabilities

### New Capabilities

- `vendor-bump`: Byte-for-byte vendoring of pinned AI Hero skills, including retro and writing-for-agents.

### Modified Capabilities

## Impact

- vendor/mattpocock-skills, MANIFEST.json, and the pinned upstream sha.
