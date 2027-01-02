## Context

`changeset create --replace-change` and `changeset update --split` create each child's folder with only `.openspec.yaml`. The child proposal is the agent's job.

## Decisions

Replace the passive sentence with an instruction to the agent, and say explicitly that the command does not create `proposal.md`. The same sentence appears nowhere else in the schemas, presets, README, or docs, so only Step 4 changes.
