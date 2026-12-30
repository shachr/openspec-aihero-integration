# Design: retro

## Context

The vendored retro skill reviews a coding session and proposes environment improvements. It disables model invocation, so instructions tell the agent to read SKILL.md directly.

## Decision

The aihero review-gate lifecycle instruction and the apply review-gate override tell the agent to run /retro after verify passes. Findings go to openspec/changes/<id>/retro.md from schemas/aihero/templates/retro.md. They are proposals only.

archive-promote checks only whether retro.md exists for aihero changes and is the only source of the reminder. Both the terminal wrapper and the agent path run archive-promote before archiving, so each prints the reminder exactly once. A missing file prints a reminder and does not block. bugfix and docs-only skip it.

## Consequences

Retro content is judged by the agent. The script only checks file existence.
