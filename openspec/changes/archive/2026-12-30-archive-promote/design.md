# Design: archive-promote

## Context

Accepted ADRs and glossary deltas live in the change folder until archive. Humans archive from the terminal with one command, while agents may run lifecycle actions individually.

## Decision

The aihero preset declares lifecycle actions and auto triggers. `openspec-aihero archive` runs archive.before actions, then `openspec archive`, then completed actions. Before promotion it snapshots the change adrs folder, docs/adr, and GLOSSARY.md, and restores them if promotion or OpenSpec archive fails, whether the step reports a failure or throws. The rollback note is printed on its own line after the OpenSpec output.

An auto change.apply.before action tells the agent to run check-layout and spec coverage for aihero changes before implementation. Golden-path presets separately ask the agent to judge whether a change still fits their schema. The archive preflight also runs check-layout and spec coverage.

## Alternatives rejected

- Leaving promoted ADRs and glossary edits in place when archive fails: the repository would be partly archived.
- Relying on agents to run promotion manually: the terminal wrapper keeps the order consistent.

## Consequences

A failed archive leaves promotion paths unchanged. A successful archive promotes accepted ADRs and merges the glossary delta.

## Glossary delta merge

glossary-delta.md uses delta-spec sections: ADDED, MODIFIED, REMOVED, and RENAMED Terms. Term blocks use the AI Hero format. The merge edits GLOSSARY.md in place and does not rewrite untouched bytes. An ADDED term under a ### subheading in ## ADDED Terms goes into that subheading in GLOSSARY.md. An ungrouped ADDED term goes under ## Language, before the first subheading. Only a single root GLOSSARY.md is supported; GLOSSARY-MAP.md is refused. The archive preflight runs the same structural check before promotion. Glossary membership and cross-reference updates after a rename stay with the agent.

## Purpose length

Archive preflight and archive-promote refuse a new capability spec whose ## Purpose is shorter than 50 characters. The refusal names the spec and asks the agent to expand the Purpose. This is a character-count check. Whether the Purpose is good stays with the agent.

## Duplicate metadata diagnostics

OpenSpec reports duplicate YAML keys in preset metadata as a generic unreadable-preset error. The archive wrapper translates only that error, and only when parsing .openspec.yaml finds duplicate keys. The diagnostic names the keys and the file. Archive still fails and does not repair the file.

## Duplicate metadata check before promotion

archive-promote is the aihero change.archive.before action. After confirming the change directory exists, it runs the same structural duplicate-key check used to explain archive and review-gate errors, before checking Purpose or glossary content and before moving any files. A duplicate fails the command and the agent is told to stop and fix the metadata. The bugfix and docs-only presets do not declare archive-promote.
