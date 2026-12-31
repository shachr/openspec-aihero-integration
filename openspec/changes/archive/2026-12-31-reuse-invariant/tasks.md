# Tasks

Fit: docs-only. This change only records documentation and defers implementation; it adds no capability, interface, or runtime change.

## 1. Document the reuse invariant

Blocked by: none
Delivers: Documented reuse invariant and deferred sharing work

- [x] 1.1 Add the reuse invariant and temporary exception to README.md; compare the text with the approved wording.
- [x] 1.2 Add the deferred shared scope-check item to docs/todo.md using the existing six subsections; check local files and anchor links.
- [x] 1.3 Run npm test and npx openspec validate --all --strict; verify that no code changed.
