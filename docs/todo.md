# Deferred work

Deferred features from the OpenSpec + AI Hero integration and follow-ups for the repository owner are tracked in [GitHub Issues labeled backlog](https://github.com/shachr/openspec-aihero-integration/issues?q=label%3Abacklog). This file remains as a pointer to that list.

These issues are this repository's project backlog. They do not change the local markdown tracker used for tickets inside an OpenSpec change.

## Labels

- `backlog`: deferred work or a follow-up. Every backlog issue has this label.
- `code`: a code or design follow-up.
- `owner`: a follow-up for the repository owner, such as merging pull requests, tagging a release, or checking installation on Windows and macOS.
- `deferred-decision`: the approach still needs a decision from the owner.

## Writing a new backlog issue

To record deferred work, open a GitHub issue labeled `backlog`. Add either `code` or `owner`, and add `deferred-decision` if the owner still needs to decide the approach. Each issue is self-contained and gives a future agent enough context to pick it up. Use these six sections:

### What it is

Describe the deferred feature or follow-up.

### Current behavior

Describe what the repository does now.

### Problem or risk

Describe the problem, limitation, or risk.

### Why it was deferred

Record why the work was postponed.

### Intended approach and constraints

Describe the intended approach, open decisions, and constraints.

### References

Link to the relevant files, pull requests, and OpenSpec changes.

## Invariants and previous backlog

When an item is picked up, update its issue, and close the issue when the work is done or no longer needed.

Three invariants apply throughout this repository:

- Every judgment call is agentic: an agent decides it by following instructions. Scripts perform only structural checks.
- Stock skills are never edited. Vendored AI Hero skills and OpenSpec-managed skills stay unchanged; overrides live in this integration's schemas, presets, CLI, or own skills.
- Every change goes through the OpenSpec flow in the owning slice's change.

The previous contents are preserved in [docs/todo.md at commit 5879e65](https://github.com/shachr/openspec-aihero-integration/blob/5879e651c69c7564eea08312c0e8f2df7510b66b/docs/todo.md).
