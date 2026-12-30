# Design: golden-path-classification

## Decisions

### Classification and fit remain agent judgment
The agent judges the proposal against schema descriptions and selects a schema. classify-schema only lists schemas, records the chosen schema and reason, and performs promotion. Golden-path preflight runs the structural layout check and asks the agent to judge fit.

### Proposals avoid duplicate metadata
Proposal instructions tell the agent to make sure the metadata has the required key and not to add a second copy. Only the docs-only instruction says that classification normally sets skip_specs, because classify-schema writes skip_specs only for docs-only changes. The aihero and bugfix instructions tell the agent to check .openspec.yaml and edit an existing skip_specs entry if it is present.

## Instruction audit

- schemas/docs-only/schema.yaml: Set skip_specs: true. Changed; classify-schema already writes this key for docs-only.
- schemas/bugfix/schema.yaml: optionally set skip_specs: true. Changed to tell the agent to check the existing file and avoid a duplicate.
- schemas/aihero/schema.yaml: optionally set skip_specs: true. Changed the same way. This schema already tells the agent to use classify-schema to switch presets.
- schemas/aihero/schema.yaml: x-promoted-from mention only asks the agent to read existing metadata. No change.
- Later slices introduce the x-change-set instruction in slice 08; that slice owns its correction.
- presets for aihero, bugfix, and docs-only, and schema templates: no instruction tells the agent to set preset, schema, x-classification-reason, or config.yaml keys written by setup.
