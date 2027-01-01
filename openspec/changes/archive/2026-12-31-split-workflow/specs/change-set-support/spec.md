## ADDED Requirements

### Requirement: Change-set README and JSON capture purpose, scope, children, parallel build order, and split history
`openspec-aihero changeset create` and `changeset update` SHALL write `openspec/changesets/<slug>/README.md` with `## Purpose`, `## Out of scope`, `## Children` (table of Change, Responsibility, Depends on), `## Build order` (supporting parallel steps), and `## Split history` (table of Date, Split change, Commit before split, Children), with no shared-decisions section, and SHALL keep `changeset.json` in sync.

#### Scenario: Creating a change set with a plan file writes all sections and parallel build order
- **WHEN** `openspec-aihero changeset create --slug platform --changes auth,billing,notify --replace-change mega --purpose "Deliver auth, billing, and notifications" --out-of-scope "Admin portal" --plan plan.json` runs where `buildOrder` is `[["auth"], ["billing", "notify"]]`
- **THEN** `README.md` contains `## Purpose`, `## Out of scope`, `## Children`, `## Build order` listing `billing` and `notify` in parallel on step 2, and `## Split history` naming `mega` and its origin commit SHA, and `changeset.json` matches

### Requirement: Order checks respect parallel steps in buildOrder
`changeset check-order` and `changeset check-archive-order` SHALL treat members in earlier `buildOrder` steps as prerequisites for later steps, while allowing siblings in the same parallel step to proceed independently.

#### Scenario: Parallel siblings do not block each other after earlier step completes
- **WHEN** `buildOrder` is `[["auth"], ["billing", "notify"]]` and `auth` is done while `billing` is not done
- **THEN** `changeset check-order --change notify` exits 0, whereas before `auth` is done it exits non-zero naming `auth`

### Requirement: Nested change sets are refused to keep change sets flat
`changeset create --replace-change <id>` SHALL exit non-zero when `<id>` already belongs to an active change set, and SHALL instruct the caller to run `changeset update --slug <existing> --split <id>:<a,b>`.

#### Scenario: Splitting a member of an existing change set via create is refused
- **WHEN** `part-b` belongs to change set `suite` and `changeset create --slug inner --changes b1,b2 --replace-change part-b` runs
- **THEN** the command exits non-zero with a message naming `changeset update --slug suite --split part-b:b1,b2`

### Requirement: Split allocation check verifies every ADR, glossary term, and grilling context
`openspec-aihero changeset check-split --original <id> --children <a,b> [--commit <sha>]` SHALL verify that every ADR file under `adrs/` and every glossary term in `glossary-delta.md` from the original appears in exactly one child, and that every child has a non-empty `grilling-context.md` when the original had a settled `grilling-context.md`. A proposal-end split with no grilling, ADRs, or glossary SHALL pass.

#### Scenario: Unallocated or duplicated ADR or glossary term fails check-split
- **WHEN** the original has `adrs/use-jwt.md` and glossary term `Tenant`, and `use-jwt.md` is missing from all children or `Tenant` appears in two children
- **THEN** `changeset check-split` exits non-zero reporting each unallocated or duplicated item

#### Scenario: Proposal-end split with no grilling artifacts passes check-split
- **WHEN** the original only has `proposal.md` and no `grilling-context.md`, `adrs/`, or `glossary-delta.md`
- **THEN** `changeset check-split` exits 0
