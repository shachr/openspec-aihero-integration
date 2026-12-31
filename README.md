# openspec-aihero-integration

OpenSpec + AI Hero (`github.com/mattpocock/skills`) integration repository.

This repository is built in stacked slices, one OpenSpec change and one pull request per capability-map slice. See the open PR stack for each slice's implementation and the final `integration-evals` PR for the full documentation and eval suite.

## Bumping vendored AI Hero skills

Vendored AI Hero skills and OpenSpec's own `openspec-*` skills and commands are never edited. Put every override in this project's OpenSpec schema, preset, CLI, or `openspec-aihero-setup` skill.

To move the vendored skills to a new upstream commit:

1. Run `npm run vendor:bump -- <full-40-character-commit-sha>`. The script fetches that commit from `github.com/mattpocock/skills`, copies the same skill directories byte-for-byte, and regenerates `vendor/mattpocock-skills/MANIFEST.json` and `src/upstream-pin.mjs` (the pin used by doctor). It also updates the commit reference in the README. Pass `--source <git-url-or-path>` to use a local clone or mirror.
2. Run `npm run vendor:check` to verify the vendored files against the pinned upstream commit. It fails if any file is missing, extra, or different.
3. Review `git diff`, including any upstream changes that conflict with this project's overrides, then run `npm test` and `openspec validate --all --strict`.
4. Commit the result in a pull request. Users receive the new skills after upgrading the CLI and running `openspec-aihero update`.
