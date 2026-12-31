# Tasks

## 1. Preset Collection, Setup Subcommand, and Global Setup Skill

- [x] 1.1 Create `presets/aihero.yaml`, `templates/issue-tracker.md`, `templates/domain.md`, `src/setup.mjs`, and `skills/openspec-aihero-setup/SKILL.md`
- [x] 1.2 Add behavioral tests in `test/01-openspec-aihero-setup.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Add or merge the agent-instructions pointer into existing AGENTS.md and CLAUDE.md during setup, and verify all file combinations and idempotence with CLI tests.
- [x] 2.2 Update the unlinked-preset doctor message to recommend setup first, and verify with a CLI test.
- [x] 2.3 Add a test proving setup leaves installed openspec-* skills untouched and run it.

## 3. Setup Pointers and Doctor Reporting

- [x] 3.1 Maintain tracker pointers in both AGENTS.md and CLAUDE.md without clobbering user content
- [x] 3.2 Add repository doctor checks for the tracker configuration and agent pointers
- [x] 3.3 Print doctor failures and warnings with fixes during setup
- [x] 3.4 Update setup documentation and add behavioral tests

## 4. AI Hero Spec Lives at design.md

- [x] 4.1 Point the issue tracker template at `openspec/changes/<id>/design.md` and tell AI Hero that "the spec" lives there
- [x] 4.2 Make doctor require `design.md` in the tracker configuration and update tests

## 5. Windows Hardening

- [x] 5.1 Write local preset paths with forward slashes

## 6. Workflow Setup and Doctor Messages

- [x] 6.1 Enable missing OpenSpec workflows during setup, print what changed, and keep existing workflows
- [x] 6.2 Merge the preset link into existing openspec/config.yaml idempotently
- [x] 6.3 Name the tracker file and suggest setup --force in the doctor tracker failure
- [x] 6.4 Add behavioral tests and update setup documentation

## 7. Agentic Tracker Judgment

- [x] 7.1 Remove natural-language tracker patterns from setup and doctor, keeping structural path checks
- [x] 7.2 Instruct the setup agent to judge existing and resulting tracker configuration
- [x] 7.3 Update tests and run the test suite and strict validation
