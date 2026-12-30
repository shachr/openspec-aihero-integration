# Tasks

## 1. Change-Set Support and Auto-Archive Trigger

- [x] 1.1 Update `schemas/aihero/schema.yaml` proposal instruction with Addy Osmani Phase 0 Scope Check and `x-change-set` guidance
- [x] 1.2 Implement `scripts/changeset.mjs` (`create` and `check-archive`)
- [x] 1.3 Wire `change.archive.completed` (`mode: auto`) in `templates/config.yaml` and verify with `openspec validate --all`
