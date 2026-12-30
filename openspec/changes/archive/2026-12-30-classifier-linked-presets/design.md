# Design: classifier-linked-presets

## Context

OpenSpec 2.5.0 reads presets from openspec/config.yaml (or config.yml). A link names either a local path, relative to the config file, or a git repo and a full sha. Each link lists its enabled presets in use. Each preset names a schema in its collection; if absent there, OpenSpec uses its own built-in schema.

## Decisions

- Run the public openspec lifecycle actions --json command in the repository. It validates and prepares all linked presets and downloads missing pinned commits into OpenSpec's cache. Its output names the linked presets but does not include schema descriptions or collection paths.
- Read the config links and locate each collection: resolve a relative path against the config folder, or find the repository hash and sha under OpenSpec's global data directory (XDG_DATA_HOME/openspec/presets, or the platform default). Then read presets/<name>.yaml and the schema that preset names.
- Ignore repo-local openspec/schemas. OpenSpec uses the preset collection's schema for a change created with a linked preset; a repo-local schema applies only to standalone schema lookup.
- Use the preset name as the selectable name, because switching writes that name into .openspec.yaml.
- Return errors from listing, switching, and promotion instead of throwing. Promotion determines golden-path status only from linked presets and requires aihero to be linked.
- Other commands do not read the bundled schemas for repository decisions. Leave them as they are to keep this change small.

## Alternatives rejected

- Fetching preset repositories in the integration CLI: duplicates OpenSpec's download behavior.
- Importing OpenSpec's internal modules: OpenSpec does not export them, and standalone installations may not expose them.
- Using only openspec schemas --json: that command lists standalone schemas and repo-local overrides, not the schemas of linked presets.

## Consequences

A repository must be set up with linked presets before classification. Each classification operation validates the links as OpenSpec does.
