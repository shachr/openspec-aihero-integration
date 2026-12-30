# Design: retro

## Context

The vendored retro skill reviews a coding session and proposes environment improvements. It disables model invocation, so instructions tell the agent to read SKILL.md directly.

## Decision

The aihero review-gate lifecycle instruction and the apply review-gate override tell the agent to run /retro after verify passes. Findings go to openspec/changes/<id>/retro.md from schemas/aihero/templates/retro.md. They are proposals only.

archive-promote checks only whether retro.md exists for aihero changes and is the only source of the reminder. Both the terminal wrapper and the agent path run archive-promote before archiving, so each prints the reminder exactly once. A missing file prints a reminder and does not block. bugfix and docs-only skip it.

## Consequences

Retro content is judged by the agent. The script only checks file existence.

## Current session and file format

For now, the whole change is assumed to happen in a single session, so retro runs on the current session. Multi-session discovery is deferred. retro.md starts with a short Sources read: line naming only the sources the agent actually read, for example the current session, the git history of the change folder and touched code, and the verify report.

AI Hero's retro skill does not write a file, so this integration defines the retro.md format. The schema template retro.md gives each finding a category from the retro skill's step 3, a severity, evidence from the session, and the proposed change. Findings are ordered by severity as the skill's step 4 says, and only applicable categories are listed. If nothing qualifies, the agent writes a single "No findings: <reason>" line after Sources read. Findings remain proposals only.

The vendored writing-for-agents/SKILL.md does not set disable-model-invocation, so it is normally model-invocable. The retro instruction still tells the agent to read writing-for-agents/SKILL.md directly if the skill cannot be invoked.

## Deferred work documentation

The final slice records deferred work across the stack in docs/todo.md, linked from README.md. Each item is a separate section with the same fields, giving an agent without prior conversation enough context to pick it up. Owner follow-ups are listed separately from code work. This is documentation only and does not change workflow behavior.
