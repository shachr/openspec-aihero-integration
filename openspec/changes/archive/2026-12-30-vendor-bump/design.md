# Design: vendor-bump

## Context

Stock AI Hero skills are vendored byte-for-byte. The current upstream main commit is 558baad362af1352fb24c7998d758ba15ed8d581, which is already the pinned commit. The bump adds retro and writing-for-agents and leaves the previously vendored skills unchanged.

## Decision

Run vendor:bump for 558baad362af1352fb24c7998d758ba15ed8d581 after recording the upstream paths of retro and writing-for-agents in MANIFEST.json. The installer already installs every directory under vendor/mattpocock-skills, so the new skills are installed with the rest.

## Override audit

- schemas/aihero/schema.yaml cites implement-spec steps 3 and 8 for the draft-PR-only override. Step 3 still opens a draft PR, and step 8 still marks a draft PR ready for review. No change.
- schemas/aihero/schema.yaml cites implement-spec step 8 for never marking a draft PR ready. Step 8 is unchanged. No change.
- schemas/aihero/schema.yaml cites implement-spec step 7 for internal code-review authority. Step 7 still calls code-review. No change.
- README.md says the apply override overrides implement-spec step 8. Step 8 is unchanged. No change.
- schemas/aihero/schema.yaml grilling instructions cite grill-with-docs, grilling, and domain-modeling without a step number. Those skills remain present. No change.
- schemas/aihero/schema.yaml design instructions cite to-spec without a step number. to-spec remains present. No change.
- schemas/aihero/schema.yaml ticket instructions cite to-tickets without a step number. to-tickets remains present. No change.
- presets/aihero.yaml review-gate instructions mention internal code-review without a step number. No change.

## Consequences

The installed skill set includes retro and writing-for-agents. Existing vendored skill bytes are unchanged because upstream main is the previously pinned commit.
