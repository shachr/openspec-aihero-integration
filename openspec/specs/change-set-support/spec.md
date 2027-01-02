# change-set-support Specification

## Purpose

Decomposes oversized proposals into linked change sets using `x-change-set` and auto-archives them when all members are archived.

## Requirements

### Requirement: Change-set creation links child changes and auto-archives on final member archive
`openspec-aihero changeset create` SHALL create `openspec/changesets/<slug>/`, set `x-change-set: <slug>` on child changes, and remove the replaced change; `openspec-aihero changeset check-archive` (wired to `change.archive.completed`) SHALL move the change set to `openspec/changesets/archive/<slug>` once all member changes are archived.

#### Scenario: Change set archives only after all member changes are archived
- **WHEN** every member change in a change set is archived via `openspec archive --yes`
- **THEN** `openspec-aihero changeset check-archive` moves `openspec/changesets/<slug>` to `openspec/changesets/archive/<slug>`

### Requirement: Change-set location is its only state
A change set SHALL store no status or state field in its `README.md` or `changeset.json`. The change set is active while it is under `openspec/changesets/<slug>` and archived once moved to `openspec/changesets/archive/<slug>`.

#### Scenario: Archiving moves the change set without changing its contents
- **WHEN** a change set is created and later archived
- **THEN** its directory has moved to `openspec/changesets/archive/<slug>` and its `README.md` and `changeset.json` contain no status

### Requirement: Terminal archive completes change-set archiving
After `openspec archive` succeeds, `openspec-aihero archive` SHALL run the AI Hero change's archive.completed action `changeset check-archive`. If OpenSpec archive fails, the command SHALL not run that action; if the completed action fails, the command SHALL exit non-zero.

#### Scenario: Last member is archived from the terminal
- **WHEN** the last active member of a change set is archived with `openspec-aihero archive --change <id> --yes`
- **THEN** the change and its change set are both archived

#### Scenario: OpenSpec archive fails
- **WHEN** `openspec archive` fails inside the wrapper
- **THEN** `changeset check-archive` does not run

### Requirement: Change sets work through project lifecycle for every schema
The aihero preset SHALL NOT declare the change-set archive trigger. Setup SHALL merge a project-level lifecycle into openspec/config.yaml idempotently, without duplicating preset action ids. That lifecycle SHALL check change-set archiving after archive, and SHALL block apply while an earlier change-set member is not done. A member is done when all its tracked tickets or tasks are ticked, or it is archived. The failure SHALL name the blocking member.

#### Scenario: Setup writes the project lifecycle once
- **WHEN** setup runs twice in a repository
- **THEN** openspec/config.yaml contains one lifecycle block with the change-set archive check and the apply order check, and lifecycle actions resolve without duplicate action ids

#### Scenario: Apply order names the blocking member
- **WHEN** a change belongs to a change set and an earlier member is not done
- **THEN** changeset check-order exits non-zero and names that earlier member

### Requirement: Terminal archive reports change-set progress for every schema
openspec-aihero archive SHALL, after archiving a change that belongs to a change set, report progress such as the number archived of the total and the next member, archive the set when the last member is archived, and SHALL NOT warn after archive when the member was archived before an earlier member.

#### Scenario: Archive reports progress and warns on out-of-order archive
- **WHEN** a later member of a change set is archived before an earlier member
- **THEN** archive succeeds, reports how many members are archived and the next member, and does not warn after archive

### Requirement: Archive omits redundant change-set output
openspec-aihero archive SHALL NOT print "No completed change sets to archive.". When no change set was archived, the change-set archive action SHALL print nothing.

#### Scenario: Change-set member archive
- **WHEN** openspec-aihero archive archives a member of a change set
- **THEN** the output reports change-set progress and does not print "No completed change sets to archive."

#### Scenario: Standalone change archive
- **WHEN** openspec-aihero archive archives a change outside any change set and no change set was archived
- **THEN** the output does not print "No completed change sets to archive."

### Requirement: CLI help lists the change-set order check
openspec-aihero help SHALL list changeset check-order with a one-line description.

#### Scenario: Show help
- **WHEN** the user runs openspec-aihero --help
- **THEN** the help lists changeset check-order and describes that it blocks apply until earlier change-set members are done

### Requirement: Change-set check-archive prints readable progress
openspec-aihero changeset check-archive SHALL print a readable line for each change set unless --json is passed: "<n> of <m> archived in <slug>; next: <id>", or that the set was archived. The changeset-check-archive lifecycle instruction SHALL tell the agent to relay that line to the user.

#### Scenario: Human check-archive output
- **WHEN** changeset check-archive runs without --json on an active change set
- **THEN** it prints the archived count, the slug, and the next member, and does not print a JSON blob

### Requirement: Archive confirms out-of-order change-set members before archiving
Archive preflight SHALL warn and ask for confirmation when an earlier member is still unarchived. --yes SHALL continue. A non-interactive run without --yes SHALL abort with nothing changed. Setup SHALL add a project change.archive.before action telling the agent to run changeset check-archive-order and confirm with the user. The check SHALL NOT block.

#### Scenario: Non-interactive out-of-order archive without yes
- **WHEN** a later change-set member is archived without --yes and stdin is not a terminal, and an earlier member is still unarchived
- **THEN** archive exits non-zero, prints the warning, and changes nothing

### Requirement: Out-of-order archive uses one terminal prompt
On a TTY, an out-of-order openspec-aihero archive SHALL print the order warning above the usual archive question and SHALL ask only once. One y SHALL continue, and n SHALL cancel with nothing changed. --yes SHALL skip the prompt. A non-interactive run without --yes SHALL abort with nothing changed.

#### Scenario: One prompt on a terminal
- **WHEN** an out-of-order archive runs on a TTY
- **THEN** the order warning is printed above the usual archive question, and only one confirmation is asked

### Requirement: Archive order check asks the agent to confirm
When changeset check-archive-order reports an earlier unarchived member, its message SHALL end with "Confirm with the user before archiving." The command SHALL still exit 0.

#### Scenario: Out-of-order check message
- **WHEN** changeset check-archive-order finds an earlier unarchived member
- **THEN** it exits 0 and its message ends with Confirm with the user before archiving.

### Requirement: Change-set instruction avoids duplicate metadata
The aihero proposal instruction for decomposing a change SHALL tell the agent to make sure each smaller change has x-change-set in .openspec.yaml, noting that changeset create normally sets it and that the agent must not add a second copy. Every `changeset create --replace-change` command shown in the aihero proposal instruction SHALL include `--plan <plan.json>`.

#### Scenario: Agent decomposes a change
- **WHEN** the agent reads the change-set decomposition instruction
- **THEN** it says changeset create normally sets x-change-set and warns against adding a second copy

#### Scenario: Agent copies a replace-change command
- **WHEN** the agent reads the proposal instruction, in either the split workflow or the explanation of x-change-set
- **THEN** every `changeset create --replace-change` command includes `--plan <plan.json>`

#### Scenario: Agent runs the replace-change command with a plan
- **WHEN** the agent runs the command from the x-change-set explanation with a plan giving each child a responsibility
- **THEN** the command creates the children

#### Scenario: Agent runs the replace-change command without a plan
- **WHEN** the agent runs that command but omits the plan
- **THEN** the command fails without creating a change set

### Requirement: Project archive check rejects duplicate metadata for every schema
The project-level change.archive.before command, changeset check-archive-order, SHALL first check the change's .openspec.yaml for duplicate YAML keys for every schema, including bugfix and docs-only. A duplicate SHALL cause a non-zero exit naming the key and file. Setup SHALL refresh the stored instruction to tell the agent to stop when this check fails.

#### Scenario: Docs-only change has duplicate metadata
- **WHEN** the agent runs changeset check-archive-order for a bugfix or docs-only change whose .openspec.yaml has a duplicate key
- **THEN** the command exits non-zero and names the duplicate key and the file

### Requirement: Replacement requires an existing active change
When changeset create receives --replace-change, it SHALL require that id to name an existing active change directory under openspec/changes/. Otherwise it SHALL exit non-zero before writing anything, with an error naming the missing change. Git HEAD and all files SHALL remain unchanged.

#### Scenario: Missing change to replace
- **WHEN** changeset create is run with --replace-change nope and openspec/changes/nope does not exist
- **THEN** the command exits non-zero, names nope, and leaves Git HEAD and all files unchanged

### Requirement: Setup refresh is byte-stable
When setup refreshes an existing changeset-check-archive or changeset-check-archive-order action in openspec/config.yaml, it SHALL write the current instructions without adding a trailing blank line to that action. After setup, running setup again with the same options SHALL leave openspec/config.yaml byte-identical.

#### Scenario: Refresh an older archive instruction twice
- **WHEN** setup refreshes an older changeset-check-archive-order instruction and setup is then run again with the same options
- **THEN** the first run writes the current instructions with no extra blank line after the action, and the second run changes no bytes

#### Scenario: Rerun setup on a newly created config
- **WHEN** setup creates openspec/config.yaml and is run again with the same options
- **THEN** the config remains byte-identical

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

### Requirement: A split keeps an original that has artifacts to move
`changeset create --replace-change` and `changeset update --split` SHALL keep the original change folder when it contains anything beyond `.openspec.yaml` and `proposal.md`, and SHALL report it as retained with the next step. An original that contains only `.openspec.yaml` and/or `proposal.md` SHALL still be deleted right away.

#### Scenario: Splitting a grilled change keeps its artifacts
- **WHEN** `lists-sharing` contains `grilling-context.md`, `adrs/share-one-list.md`, and `glossary-delta.md`, and `changeset create --replace-change lists-sharing` runs
- **THEN** the command exits 0, reports `retainedOriginal`, and `openspec/changes/lists-sharing` still contains those files

#### Scenario: Proposal-end split deletes right away
- **WHEN** the original contains only `.openspec.yaml` and `proposal.md`
- **THEN** the split deletes the original folder

### Requirement: finalize-split deletes a kept original only after check-split passes
`openspec-aihero changeset finalize-split --original <id> [--children <a,b>]` SHALL run the check-split allocation check, using the children recorded in Split history when `--children` is omitted, and SHALL delete the original and commit the deletion only when that check passes. When the check fails it SHALL exit non-zero and keep the original.

#### Scenario: Finalize before items are moved
- **WHEN** the kept original has an ADR that no child contains and finalize-split runs
- **THEN** the command exits non-zero, reports that check-split failed, and the original remains

#### Scenario: Finalize after items are moved
- **WHEN** every ADR, glossary term, and grilling context from the kept original is allocated to the children and finalize-split runs
- **THEN** the command exits 0 and the original folder is deleted

### Requirement: Split input requires a responsibility for every child
`changeset create --replace-change` and `changeset update --split` SHALL require a non-empty `responsibility` for every child of the split in the `--plan` JSON, and SHALL exit non-zero before changing anything, naming each child whose responsibility is missing.

#### Scenario: Split without responsibilities
- **WHEN** `changeset create --replace-change mega --changes auth,billing` runs without a plan
- **THEN** the command exits non-zero with a message naming `auth` and `billing`, and no change set is created

### Requirement: check-split finds a deleted original through Split history
When the original folder no longer exists and `--commit` is omitted, `changeset check-split` SHALL read the original from the pre-split commit recorded for it in Split history.

#### Scenario: Deleted original without --commit
- **WHEN** the original was deleted by the split or by finalize-split and `changeset check-split --original <id> --children <a,b>` runs without `--commit`
- **THEN** check-split reads the original from the commit recorded in Split history and checks the allocation

### Requirement: Children table keeps sibling metadata after a nested split
The change-set README `## Children` table SHALL show every current member with its responsibility and dependencies after any nested split, reorder, or removal, including siblings the plan does not list.

#### Scenario: Nested split README
- **WHEN** a nested split's plan lists only the new children
- **THEN** the README Children table shows no "—" responsibility for an untouched sibling and lists its remapped dependencies

### Requirement: Split checks follow children that were split again
When a recorded child of a split was itself split later and no longer exists, `changeset check-split` and `changeset finalize-split` SHALL check the current descendants of that recorded child instead. `check-split` SHALL stay read-only, and `finalize-split` SHALL stay a separate step that deletes the retained original only after the check passes.

#### Scenario: Finalize the first original after its children were split again
- **WHEN** `lists-sharing` was split into `todo-lists` and `todo-list-sharing` and kept, both children were later split into new children, and `changeset finalize-split --original lists-sharing` runs without `--children`
- **THEN** the check uses the current descendants of the recorded children, and the original is deleted when those descendants hold its artifacts

#### Scenario: check-split after the original was deleted
- **WHEN** the original was deleted and `changeset check-split --original lists-sharing --children todo-lists,todo-list-sharing` names recorded children that were split again
- **THEN** the check reads the original from Split history, checks the current descendants, and writes nothing
