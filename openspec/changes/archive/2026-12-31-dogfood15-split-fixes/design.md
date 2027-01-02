## Problem Statement

Splitting a grilled change deleted the original before its grilling, ADR, and glossary files were moved. check-split could not find a deleted original without `--commit`. Child responsibilities showed as "—" when no plan supplied them.

## Solution

Keep originals that hold artifacts beyond `.openspec.yaml` and `proposal.md`, delete them with `changeset finalize-split` only after check-split passes, default check-split to the Split history commit, and require responsibilities in the split plan.

## User Stories

1. As an agent splitting a grilled change, I want the original kept until I have moved its artifacts, so that nothing is lost before allocation.
2. As an agent verifying a split, I want check-split to find a deleted original by itself, so that I do not need to look up the preserved commit.
3. As a reader of the change-set README, I want every child to have a responsibility, so that the Children table explains each child.

## Implementation Decisions

- `originalHasArtifactsToMove` decides retention from the original folder contents.
- `changeset finalize-split` is a separate step that runs check-split and deletes only on success, keeping check-split read-only.
- `findSplitHistoryEntry` finds the latest Split history row for the original across active and archived change sets.
- Responsibilities are required only for split inputs (`create --replace-change` and `update --split`), supplied through `--plan`.

## Testing Decisions

- Add tests for retention and finalize-split on create and update --split, proposal-only immediate deletion, check-split default commit after deletion, and missing responsibilities.
- Update existing split tests to pass plans with responsibilities.
- Run isolated `npm test` and `openspec validate --all --strict`.

## Out of Scope

- Parsing individual grilling decisions; check-split stays structural.
