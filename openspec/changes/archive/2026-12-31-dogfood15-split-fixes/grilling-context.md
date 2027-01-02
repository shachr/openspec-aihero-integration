# Grilling Context

## Session log

### Round 1 — Keeping the original
- **Question**: When should a split delete the original?
- **Decision**: Keep the original whenever it holds anything beyond `.openspec.yaml` and `proposal.md`; delete it only after check-split passes; a proposal-end split with only a proposal may delete right away.
- **Recommended**: Approved by the user on 2026-12-31 (dogfood run 15, fix 1).

### Round 2 — How deletion after check-split is triggered
- **Question**: Should check-split delete on success, delete with a flag, or should a separate finalize step delete?
- **Decision**: Add `changeset finalize-split`, which runs check-split and deletes only on success. check-split stays a read-only check.
- **Recommended**: Separate finalize step. Pending user confirmation.

### Round 3 — check-split after deletion and responsibilities
- **Question**: How should check-split find a deleted original, and should responsibilities be required?
- **Decision**: Default to the pre-split commit in Split history. Require a non-empty responsibility for every split child in the `--plan` JSON and error clearly when missing.
- **Recommended**: Approved by the user on 2026-12-31 (dogfood run 15, fixes 2 and 4a).

### Round 4 — Shared understanding confirmation
- **Summary**: Grilled originals survive until their items are moved and check-split passes; finalize-split then deletes them; check-split finds deleted originals through Split history; split children always have responsibilities.
- **Confirmed**: Yes — fixes approved by the user on 2026-12-31; the finalize-step choice is pending.
