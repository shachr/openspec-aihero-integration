# Grilling Context

## Session log

### Round 1 — Approved fix
- **Decision**: The user approved option A on 2026-12-31: when `openspec update` refuses because shared global `openspec-*` skills are unverifiable or edited, `openspec-aihero setup` still completes all repository setup and exits successfully with a clear warning. The warning lists the affected files, says the repository is set up but the shared global skills were not refreshed, and tells the user to review those files and run `openspec update --force` themselves if they want OpenSpec's versions, noting that this discards edits and affects every repository on the machine. No flag passes `--force` through. Other `openspec update` failures keep failing as today. Test fixtures seed their own `XDG_CONFIG_HOME`, and new tests exercise the refusal path and a different update failure.

### Round 2 — Edge cases
- **Assumptions** (from the task's edge-case sweep, observable behavior only):
  - Repeated setup runs print the same warning each time while the global skills stay unverifiable, and change nothing else (idempotent).
  - When the global skills directories are empty or missing, `openspec update` installs the skills and setup prints no warning.
  - When only some skills are unverifiable, the warning lists exactly the files OpenSpec listed.
  - Files under both `~/.agents/skills` and `~/.claude/skills` are listed as OpenSpec reports them.
  - When the refusal appears together with another error, setup fails as today.
  - Paths containing spaces are listed unchanged.
  - Detection relies on OpenSpec 2.5.0's refusal text, kept narrow; noted in the PR.
- **Not affected**: `openspec-aihero install`, `uninstall`, change-set commands, stock skills, and vanilla OpenSpec files.
- **Open**: Whether `openspec-aihero doctor` should report unverifiable global skills. Held for the user; doctor is unchanged in this slice.
