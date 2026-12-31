# Working on openspec-aihero-integration

These rules apply to every contributor to this repository, whether an agent or a human. Read the [README](README.md) for how the integration works and [docs/capability-map.md](docs/capability-map.md) for the owner's original plan. The implemented slices are listed in [docs/todo.md](docs/todo.md#merge-the-stacked-pull-requests).

## Owner working rules

- **Use the OpenSpec flow for every change, including documentation.** Propose the change, complete the stages of its schema (choose `docs-only` for documentation-only changes), apply it, verify it, and archive it, so the intent and specifications are recorded with the result. Refresh change definitions with `npx openspec update` when OpenSpec's instruction files need refreshing.
- **One change, one small PR.** Each slice gets one OpenSpec change and one pull request, kept small enough to review on its own. Create a new branch stacked on the previous slice and open the PR against that previous branch. Agents never merge; only the owner merges. See [merging the stack](docs/todo.md#merge-the-stacked-pull-requests).
- **Never change stock skills.** Vendored AI Hero skills (`vendor/mattpocock-skills/`) and OpenSpec's own `openspec-*` skills and commands must stay identical to upstream so they can be upgraded predictably. Upgrade them only through the [vendor-bump flow](README.md#bumping-vendored-ai-hero-skills). Put overrides in schema instructions (`schemas/<name>/schema.yaml`) and preset instructions (`presets/<name>.yaml`).
- **Judgment is agentic.** Agents decide questions that require interpretation; scripts only check structure, such as files, fields, and links. See [deterministic vs agentic checks](README.md#deterministic-vs-agentic-checks).
- **Share reusable parts and pin managed presets.** Follow [reusable parts and managed presets](README.md#reusable-parts-and-managed-presets), including its temporary exception, so more than one skill pack can use the integration.
- **Free, open-source tools only.** Do not require paid services, paid accounts, or API keys. Contributors must be able to build, run, and test the project without them.
- **Dogfood after each round of changes.** Run the [full dogfooding procedure](docs/dogfooding.md). Report clear bugs to the owner in a separate list that the owner can approve quickly. Discuss judgment calls with the owner one at a time, since each depends on the intended behavior.
- **Record deferred work in [docs/todo.md](docs/todo.md).** Add postponed ideas there using its six subsections and enough context for a future agent, rather than dropping them. Update or remove an item when it is picked up.
- **Use the repository's OpenSpec.** Run `npx openspec` from this repository after installing dependencies (`npm ci`); it must be version 2.5.0 or later. An older global installation may not support the presets and workflows used here.

Before opening a PR, run the tests in an isolated environment as described in the [test guide](README.md#4-behavioral-tests--dogfooding-guide), run `npx openspec validate --all --strict`, and update the README and `docs/todo.md` if the change affects them.
