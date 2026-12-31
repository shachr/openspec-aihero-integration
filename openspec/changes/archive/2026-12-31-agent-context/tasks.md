# Tasks

Fit: docs-only. This change only adds and updates contributor documentation; it adds no capability, interface, or runtime change.

## 1. Document repository context for contributors

Blocked by: none
Delivers: Contributor documentation for working on this repository without earlier context

- [x] 1.1 Add AGENTS.md with the owner's working rules and CLAUDE.md importing AGENTS.md; check every linked README section.
- [x] 1.2 Copy the original capability map to docs/capability-map.md with a leading note; compare the body byte for byte with the original.
- [x] 1.3 Add docs/merging-the-stack.md; verify every pull request number and branch with gh pr list --state all.
- [x] 1.4 Add docs/dogfooding.md and update the README test instructions; check command syntax against the CLI help and run the isolated tests.
- [x] 1.5 Add three deferred items to docs/todo.md and link the new documents from README.md; check local files and anchor links.
- [x] 1.6 Run npm test and npx openspec validate --all --strict; verify that no code changed.
