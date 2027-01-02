## Context

OpenSpec renders templates only for artifacts, and remote presets cannot be located with `openspec schema which`.

## Decisions

Include the same six-field retro skeleton directly in both retro instructions, keeping their existing guidance about sources, severity, no findings, and proposals. The separate template's categories remain available in the stock retro skill. Match Step 4 by adding `--plan <plan.json>` to the other replace-change example.
