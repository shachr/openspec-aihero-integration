# Grilling Context

## Session log

### Round 1 — Doctor vanilla-drift lookup
- **Question**: Where should doctor look for the installed OpenSpec package?
- **Decision**: Resolve the `openspec` on PATH (or `--openspec-bin`) to its `@fission-ai/openspec` package root, fall back to `npm root -g`, warn only on a real hash mismatch, and say OpenSpec was not found when neither lookup finds it.
- **Recommended**: Approved by the user on 2026-12-31 (dogfood run 15, fix 3).

### Round 2 — Leftover review-gate wording
- **Question**: Which docs and specs still describe the removed review gate?
- **Decision**: Update `docs/dogfooding.md` to code review → `openspec-verify-change` → retro, and update `README.md`, `docs/capability-map.md`, `docs/todo.md`, and the `retro` and `review-gate` specs. Keep the historical branch name `slice/11-review-gate` in the merge-order table and archived changes unchanged.
- **Recommended**: Approved by the user on 2026-12-31 (dogfood run 15, fix 4b).

### Round 3 — Shared understanding confirmation
- **Summary**: Doctor finds the global OpenSpec install without false warnings, and no current doc or main spec describes the review gate as present.
- **Confirmed**: Yes — approved by the user on 2026-12-31.
