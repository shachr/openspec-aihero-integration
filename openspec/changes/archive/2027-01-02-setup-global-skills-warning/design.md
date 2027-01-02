## Problem Statement

`enableMissingWorkflows` treats every non-zero `openspec update` as fatal, so setup fails when OpenSpec 2.5.0 refuses to refresh shared global `openspec-*` skills it cannot verify or that contain edits. The refusal happens after setup has written the repository files, and its "Use --force" advice does not work through setup. Test fixtures that set `HOME` but not `XDG_CONFIG_HOME` inherit the caller's global OpenSpec config, so plain `npm test` depends on the caller's environment.

## Solution

Detect the shared-skills refusal narrowly in the `openspec update` result. On that refusal, record a warning action and continue setup. Keep every other update failure fatal. Give each test fixture its own `XDG_CONFIG_HOME` seeded like the README's isolated run.

## User Stories

1. As a user with hand-edited or unverifiable global `openspec-*` skills, I want setup to finish setting up my repository and tell me clearly what was skipped and how to refresh those skills myself.

## Implementation Decisions

- Recognize the refusal only when the update output contains `Could not update the skills for this machine:` followed by `These files are shared across projects. They contain edits or could not be verified:` and `Global skills were left unchanged.`, and contains no other `Error:` line. OpenSpec 2.5.0 has no machine-readable error code for this case, so detection matches its message text; the match is narrow.
- Take the affected files from the indented lines between the "shared across projects" header and `Global skills were left unchanged.`, keeping OpenSpec's wording and paths.
- Print the warning as a setup action prefixed `WARNING:`, so text and `--json` output both include it.
- Do not forward setup's `--force` and add no new flag.
- `doctor` is unchanged; whether it should report this is left for the user.

## Testing Decisions

- Add `test/24-setup-global-skills-warning.test.mjs` with fixtures that seed unverifiable global skills and a config that makes setup run `openspec update`.
- Cover the refusal, warning content, unchanged global skills, repeated setup, missing skills directories, partial lists, `--force`, spaces in paths, `--json`, and a different update failure.
- Run plain `npm test`, the README isolated `npm test`, and `openspec validate --all --strict`.

## Out of Scope

- Changing `doctor`.
- Passing `--force` to OpenSpec.
- Changing stock skills or vanilla OpenSpec files.
