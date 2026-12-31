# Proposal: safe-fixes

## Why

Doctor prints fixes that can replace a user's workflow settings or files, the CLI help omits supported flags, and setup overwrites an existing domain document. These fixes make setup and diagnostics preserve user configuration and document the available options.

## What Changes

- Doctor prints an additive workflow fix based on the currently enabled workflows.
- Other suggested fixes stop recommending destructive replacements; setup preserves existing domain and compatible tracker files and existing preset selections.
- CLI help lists every supported flag, including --use.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- change-folder-layout: Doctor workflow fixes are additive.
- openspec-aihero-setup: Setup and doctor preserve existing user configuration.
- global-installer: CLI help documents supported flags and skill diagnostics suggest safe fixes.

## Impact

Doctor, setup, installer messages, CLI help, classification error forwarding, tests, the integration's setup skill, and README.md.
