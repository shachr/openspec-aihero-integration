## ADDED Requirements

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
