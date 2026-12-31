# Tasks

## 1. Dynamic Change-Set Update Subcommand

- [x] 1.1 Add `updateChangeSet` to `src/changeset.mjs`, wire `openspec-aihero changeset update`, and update `schemas/aihero/schema.yaml`
- [x] 1.2 Add behavioral test `test/09-dynamic-changeset-updates.test.mjs` and verify `npm test` and `openspec validate --all --strict` pass

## 2. Dogfood Fixes

- [x] 2.1 Remove stub source changes after a split and warn when retaining sources with artifacts
- [x] 2.2 Update schema instructions and add behavioral tests for both split outcomes

## 3. Preserve Split Origins in Git

- [x] 3.1 Commit the source change as-is, then remove it and record the origin reference in the change set README
- [x] 3.2 Stage only split paths and fail clearly when git is unavailable
- [x] 3.3 Add behavioral tests for both commits, git show of the original proposal, and the non-git failure

## 4. Validate Updates Before Writing

- [x] 4.1 Validate add, remove, split, and reorder before any write or commit
- [x] 4.2 Test that a bad combined update changes nothing

## 5. Windows Process Invocation

- [x] 5.1 Move this slice's Windows process invocation into this slice and run the tests

## 6. Replace-Change Preservation

- [x] 6.1 Preserve the original change for `changeset create --replace-change` with the same two commits as split and record the origin sha in the change set README
- [x] 6.2 Remove the stale aihero schema line that says split retains sources with other artifacts
- [x] 6.3 Add behavioral tests for replace-change preservation and the non-git failure

## 7. Git Commit Preflight and Rollback

- [x] 7.1 Preflight that git can commit before replace-change or split writes, and roll back created files, the source, and commits if a later commit fails
- [x] 7.2 Test missing identity and a failing pre-commit hook, including a successful retry
