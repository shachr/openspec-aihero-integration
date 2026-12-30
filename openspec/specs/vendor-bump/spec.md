# vendor-bump Specification

## Purpose

Keeps vendored AI Hero skills byte-identical to a pinned upstream commit and includes the retro skill and writing-for-agents.

## Requirements

### Requirement: Vendored skills match the pinned upstream commit
The vendored AI Hero skills SHALL be copied byte-for-byte by vendor:bump from the pinned mattpocock/skills commit. The vendored set SHALL include retro from skills/engineering/retro and writing-for-agents from skills/productivity/writing-for-agents. Install, update, and uninstall SHALL include those skills.

#### Scenario: New skills are vendored and installed
- **WHEN** the package is installed after the vendor bump
- **THEN** retro and writing-for-agents are present and match the pinned upstream files

### Requirement: Overrides that cite skill steps stay aligned
Schema and instruction overrides that cite a specific AI Hero skill step or section SHALL match the current upstream numbering.

#### Scenario: implement-spec step citations
- **WHEN** the aihero apply override cites implement-spec steps 3, 7, and 8
- **THEN** those steps still describe the draft PR, code review, and ready-for-review behavior
