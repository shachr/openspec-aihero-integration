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

1. **Proposal and classification:** Before writing the `aihero` proposal, try an underspecified ask and check that the agent runs the short interview; try a clear ask and check that it skips the interview. In both cases, confirm the restated intent with an explicit yes and check `## Confirmed Intent` in `proposal.md`, including Out of scope. Check that a vague reply does not count as confirmation. Then list the golden paths with `openspec-aihero classify-schema --repo .`. Record which path fits and why. Confirm that `bugfix` and `docs-only` changes need neither the interview nor the restate.
2. **Grilling:** Grill a full `aihero` feature, considering all five contract surfaces: API/interface, events, database, behavior, and observability. Check that existing facts are looked up rather than asked, touched surfaces are discussed in the usual rounds, and all untouched surfaces are confirmed together in one first-round question. In a separate case, correct that grouped answer and check that the corrected surface opens as a branch. Check that grilling uses the intent from `proposal.md` without asking for it again, and asks one question only if the scope changes. Add a glossary delta and an unnumbered ADR so archiving has something to promote.

3. **Design and specs:** Write the delta specs and design, and check that the design covers the requirements.
4. **Tickets:** Create tickets and validate them. On a separate feature or before applying this one, introduce a changed requirement and run `openspec-aihero update-regrill`; confirm that the design is regenerated and existing tickets are handled correctly.
5. **Apply:** Implement the tickets in the todo app and run the app or its tests.
6. **Verify and review gate:** Run OpenSpec verification and `openspec-aihero review-gate --repo . --change <id>`. Confirm that an incomplete change is blocked.
7. **Retro and archive:** Write the retro, then run `openspec-aihero archive --repo . --change <id>`. Check that accepted ADRs are numbered under `docs/adr/` and glossary terms are merged into `GLOSSARY.md`.
8. **Change sets:** Split a larger proposal with `openspec-aihero changeset create`, change its membership or order with `openspec-aihero changeset update`, check that a later member cannot start before an earlier one, and archive all members.
9. **Golden paths and promotion:** Complete a `bugfix` and a `docs-only` change, including their preflight checks. On another golden-path change, discover before implementation that it no longer fits and promote it with `openspec-aihero classify-schema --repo . --promote <id> --reason "<text>"`. Confirm that promotion is refused after implementation has started.
10. **Targeted cases:** Add cases for everything changed in the current round, including the failure or refusal behavior that the change is meant to provide.

## 3. Report

Start with the branch name and full commit SHA. Then include:

- **Score:** a score out of 5 for the overall experience, and what would make it a 5.
- **Clear bugs (quick-approve):** defects with an obvious fix, which the owner can approve as a group.
- **Judgment calls:** questions about intended behavior or trade-offs, to discuss with the owner one at a time.
- **Coverage:** what was exercised and anything that was skipped.

For every failure, give the exact command, the working directory when it matters, the actual output and exit status, and the expected result. Put findings that are deferred into [docs/todo.md](todo.md).

## 4. Known limits

- The same agent plays both the agent and the user, so it cannot reproduce real user misunderstandings or unexpected answers.
- There is no real Claude Code or Cursor session. The run follows their skill files manually and may miss differences in how those tools load skills or invoke commands.
- These runs have been performed on Linux only. See [verify installation on Windows and macOS](todo.md#verify-installation-on-windows-and-macos) for the remaining platform checks.
