# Design: global-installer

## Context

Copying AI Hero skills into every repository causes drift. The integration installs one global CLI and keeps upstream skills unchanged.

## Decision

`openspec-aihero` installs pinned AI Hero skills globally and records ownership in a manifest. Install refuses to overwrite unowned skills unless `--force` is used. Update replaces only owned files. Uninstall removes only manifest-owned files. Doctor checks installed files against the vendored manifest and pinned upstream commit.

Skills are vendored byte-for-byte from mattpocock/skills at the pinned commit. `npm run vendor:bump` re-vendors and fails if local files differ from upstream. OpenSpec-managed `openspec-*` skills are not modified.

`doctor --global` runs machine checks only.

## Alternatives rejected

- Copying skills and scripts into each target repository: causes version drift and extra files.
- Overwriting existing skills without ownership checks: can destroy user skills.

## Consequences

One global install serves every repository. Target repositories receive preset links and agent guidance, not copied skill files.

## Windows

Windows uses `USERPROFILE` for the home directory and `%LOCALAPPDATA%/openspec-aihero` for the manifest. Integrity hashes ignore CRLF versus LF. `.gitattributes` checks text files out with LF.

