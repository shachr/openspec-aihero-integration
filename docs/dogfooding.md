# Dogfooding the integration

After each round of changes, use the integration on a small throwaway todo application, acting as a user would. Automated tests check CLI mechanics and the presence of instructions; dogfooding checks whether an agent can follow those instructions through the whole workflow.

## 1. Set up an isolated run

Use a fresh todo-app repository for every run so that files left by an earlier run do not hide or cause problems. Push the branch under test first: setup downloads the preset collection from GitHub at the pinned commit. Set `INTEGRATION` to your local checkout of that branch.

```bash
export INTEGRATION=/absolute/path/to/openspec-aihero-integration
export SHA=$(git -C "$INTEGRATION" rev-parse HEAD)
export RUN=$(mktemp -d /tmp/aihero-dogfood-XXXXXX)
mkdir -p "$RUN/home" "$RUN/config" "$RUN/data" "$RUN/cache" "$RUN/prefix" "$RUN/todo-app"
export HOME="$RUN/home"
export XDG_CONFIG_HOME="$RUN/config"
export XDG_DATA_HOME="$RUN/data"
export XDG_CACHE_HOME="$RUN/cache"
export NPM_CONFIG_PREFIX="$RUN/prefix"
export NPM_CONFIG_CACHE="$RUN/cache/npm"
export OPENSPEC_TELEMETRY=0
unset OPENSPEC_AIHERO_CLAUDE_SKILLS_DIR OPENSPEC_AIHERO_CURSOR_SKILLS_DIR
export PATH="$RUN/prefix/bin:$PATH"

npm i -g @fission-ai/openspec@2.5.0
npm i -g "github:shachr/openspec-aihero-integration#$SHA"
command -v openspec-aihero openspec
openspec --version

cd "$RUN/todo-app"
git init
git config user.name "Dogfood"
git config user.email "dogfood@example.invalid"
printf '# Todo app\n\nA small disposable todo application.\n' > README.md
git add README.md
git commit -m "Start todo app"
openspec init --tools claude,cursor
openspec-aihero install
openspec-aihero setup --target . --sha "$SHA"
openspec-aihero doctor
openspec lifecycle actions
```

Pin setup with `--sha` to the exact head commit, not `--path`. This downloads the same presets that a user would get and confirms that the published commit contains what the branch does. Check that `openspec/config.yaml` records both that `sha` and the preset repository. If the isolated directory is later removed, npm's global installation in it goes with it, leaving the machine's normal installation untouched.

## 2. Exercise the full workflow

Follow the instructions that `openspec instructions <artifact> --change <id>` prints, and read the linked skills. Use several changes when needed. The [README workflow](../README.md#3-workflow-aihero-preset) describes each stage.

1. **Proposal and classification:** Write a vanilla proposal, list golden paths with `openspec-aihero classify-schema --repo .`, record which path fits and why, and run the Phase 0 scope check. Ask only when routing or a split hinges on something that cannot be inferred, or when proposing a split.
2. **Grilling:** Run grilling using Hyrum's Law observable contracts, record every round verbatim under `## Session log` with `Recommended:` answers and the closing shared-understanding confirmation, run the Phase 0 scope check again, and validate with `openspec-aihero validate-grilling`.

3. **Design and specs:** Write concrete delta specs with real values for observable decisions, then synthesize `design.md` using AI Hero's to-spec template verbatim (internal decisions under Implementation Decisions, post-release checks under Testing Decisions). Check that `validate-grilling --check-spec` requires the to-spec headings and at least one user story.
4. **Tickets:** Create vertical-slice tickets with observable acceptance criteria, and compare every delta-spec requirement against the tickets' `What to build` and acceptance criteria to fix any gap. On a separate feature or before applying this one, introduce a changed requirement and run `openspec-aihero update-regrill`; confirm that the design is regenerated and existing tickets are handled correctly.
5. **Apply:** Implement the tickets in the todo app and run the app or its tests.
6. **Code review, verify, and retro:** After implementation, run stock AI Hero `code-review` and fix its findings (draft PR only). Then run `openspec-verify-change`: fix code gaps and re-verify; if the spec or design is wrong, escalate to the user and update the change; if it still fails after one fix, escalate. Confirm that an incomplete change does not pass verify. Once verify passes, run `/retro` and write `openspec/changes/<id>/retro.md`.
7. **Archive:** Run `openspec-aihero archive --repo . --change <id>`. Check that accepted ADRs are numbered under `docs/adr/` and glossary terms are merged into `GLOSSARY.md`.
8. **Change sets:** Split a larger proposal with `openspec-aihero changeset create`, change its membership or order with `openspec-aihero changeset update`, check that a later member cannot start before an earlier one, and archive all members.
9. **Golden paths and promotion:** Complete a `bugfix` and a `docs-only` change, including their preflight checks. On another golden-path change, discover before implementation that it no longer fits and promote it with `openspec-aihero classify-schema --repo . --promote <id> --reason "<text>"`. Confirm that promotion is refused after implementation has started.
10. **Targeted cases:** Add cases for everything changed in the current round, including the failure or refusal behavior that the change is meant to provide.

## 3. Report

Start with the branch name and full commit SHA. Then include:

- **Score:** a score out of 5 for the overall experience, and what would make it a 5.
- **Clear bugs (quick-approve):** defects with an obvious fix, which the owner can approve as a group.
- **Judgment calls:** questions about intended behavior or trade-offs, to discuss with the owner one at a time.
- **Coverage:** what was exercised and anything that was skipped.

For every failure, give the exact command, the working directory when it matters, the actual output and exit status, and the expected result. For each finding that is deferred, open a GitHub issue labeled `backlog` using the guidance in [docs/todo.md](todo.md).

## 4. Known limits

- The same agent plays both the agent and the user, so it cannot reproduce real user misunderstandings or unexpected answers.
- There is no real Claude Code or Cursor session. The run follows their skill files manually and may miss differences in how those tools load skills or invoke commands.
- These runs have been performed on Linux only. See [verify installation on Windows and macOS](https://github.com/shachr/openspec-aihero-integration/issues/40) for the remaining platform checks.
