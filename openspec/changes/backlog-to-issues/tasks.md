# Tasks

Fit: docs-only. This change only moves the deferred-work backlog and updates documentation and its test; it adds no capability, interface, or runtime change.

## 1. Move the backlog and replace the document

- [ ] 1.1 Create one labeled GitHub issue per entry and verify each issue body, its pinned links, and its labels against the original file.
- [ ] 1.2 Replace docs/todo.md with a pointer to backlog issues, label meanings, repository invariants, and issue-writing guidance; update test/13-retro.test.mjs and run it to verify the pointer.

## 2. Update references

- [ ] 2.1 Update AGENTS.md, README.md, docs/dogfooding.md, and docs/capability-map.md; search the repository for remaining instructions to add deferred items to docs/todo.md and verify the replacement links.
- [ ] 2.2 Run plain npm test and ./node_modules/.bin/openspec validate --all --strict; verify both pass and the diff changes no runtime code or stock skills.

## Workflow follow-up

- Archive the change after verifying completion.
