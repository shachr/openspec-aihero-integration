# Grilling Context

## Session log

### Round 1 — Separate follow-up change
- **Decision**: After PR #42 reported that the `retro` main spec still described the previous backlog, the instructed follow-up on 2027-01-01 chose option 1: a separate OpenSpec change, in its own PR, using a schema that supports delta specs.
- **Decision**: Update "Deferred work is documented for future agents" so deferred work is recorded as GitHub issues labeled `backlog`, with the entry structure now in the `docs/todo.md` pointer.
- **Decision**: Include concrete scenarios, such as deferring an item by opening a labeled issue with the required sections, keeping `docs/todo.md` as a pointer, and adding `deferred-decision` when an item needs an owner decision. Fix any remaining integration instructions that still tell agents to write to `docs/todo.md`, without editing stock skills or vanilla templates.
- **Not affected**: CLI runtime behavior, the local markdown tracker for tickets inside a change, the existing GitHub issues' contents, archived changes, stock skills, and vanilla OpenSpec templates.
- **Testing**: Structural checks of the archived main spec and the existing pointer test, plain `npm test`, and strict OpenSpec validation with a temporary preset link.
