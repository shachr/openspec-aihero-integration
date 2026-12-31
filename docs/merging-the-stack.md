# Merging the stacked pull requests

Only the repository owner merges. Each slice builds on the previous one, so merge from the bottom of the stack to the top. The PR numbers do not follow the slice order because some slices were added or rearranged.

## Merge order

| Order | Pull request | Branch |
| --- | --- | --- |
| 1 | [#13](https://github.com/shachr/openspec-aihero-integration/pull/13) | `slice/00-global-installer` |
| 2 | [#1](https://github.com/shachr/openspec-aihero-integration/pull/1) | `slice/01-openspec-aihero-setup` |
| 3 | [#2](https://github.com/shachr/openspec-aihero-integration/pull/2) | `slice/02-change-folder-layout` |
| 4 | [#3](https://github.com/shachr/openspec-aihero-integration/pull/3) | `slice/03-grilling-context-artifact` |
| 5 | [#4](https://github.com/shachr/openspec-aihero-integration/pull/4) | `slice/04-contract-grilling-rules` |
| 6 | [#5](https://github.com/shachr/openspec-aihero-integration/pull/5) | `slice/05-schema-stages` |
| 7 | [#6](https://github.com/shachr/openspec-aihero-integration/pull/6) | `slice/06-golden-path-classification` |
| 8 | [#7](https://github.com/shachr/openspec-aihero-integration/pull/7) | `slice/07-archive-promote` |
| 9 | [#8](https://github.com/shachr/openspec-aihero-integration/pull/8) | `slice/08-change-set-support` |
| 10 | [#9](https://github.com/shachr/openspec-aihero-integration/pull/9) | `slice/09-dynamic-changeset-updates` |
| 11 | [#10](https://github.com/shachr/openspec-aihero-integration/pull/10) | `slice/10-update-regrill` |
| 12 | [#11](https://github.com/shachr/openspec-aihero-integration/pull/11) | `slice/11-review-gate` |
| 13 | [#14](https://github.com/shachr/openspec-aihero-integration/pull/14) | `slice/12-vendor-bump` |
| 14 | [#15](https://github.com/shachr/openspec-aihero-integration/pull/15) | `slice/13-retro` |
| 15 | [#16](https://github.com/shachr/openspec-aihero-integration/pull/16) | `slice/14-classifier-linked-presets` |
| 16 | [#17](https://github.com/shachr/openspec-aihero-integration/pull/17) | `slice/15-safe-fixes` |
| 17 | [#18](https://github.com/shachr/openspec-aihero-integration/pull/18) | `slice/16-reuse-invariant` |
| 18 | [#19](https://github.com/shachr/openspec-aihero-integration/pull/19) | `slice/17-agent-context` |

[PR #12](https://github.com/shachr/openspec-aihero-integration/pull/12) (`slice/12-integration-evals`) is closed and reserved for [agentic evals](todo.md#agentic-evals). It is not part of this stack. If later slices are added, append them to this list.

## Before merging

Enable [automatic deletion of merged head branches](todo.md#enable-automatic-deletion-of-merged-head-branches): open the repository's **Settings → General → Pull Requests** and enable **Automatically delete head branches**. When a merged branch is deleted, GitHub retargets the next stacked PR to `main`.

## Merge each PR

1. Merge the first unmerged PR with **Create a merge commit**. Do not use **Squash and merge** or **Rebase and merge**. Those rewrite commits, so later stacked PRs still contain the original commits and show duplicate changes or conflicts.
2. Wait until the next PR is based on `main`, and confirm this before merging it. Otherwise, the next change could be merged into the previous slice's branch instead of `main`.
3. Repeat until every PR in the stack is merged.

## After merging

Tag a release on the merged `main` commit and pin the preset and CLI installation to that release, as described in [tag a release and pin the merged preset](todo.md#tag-a-release-and-pin-the-merged-preset).

## Pinning presets before the stack is merged

Until the stack is merged, pin presets with `--sha` to the full commit of the branch being used. Do not run `openspec preset update` before then: it moves the pin to the HEAD of `main`, and `main` does not contain the presets until the stack is merged.
