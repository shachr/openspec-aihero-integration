# Grilling Context

## Session log

### Round 1 — Approved changes
- **Decision**: The user approved on 2026-12-31: run the membership check before missingResponsibilities and planChildrenError; and when a split plan gives no buildOrder and one new child depends on another, order the new children by their dependencies automatically, keeping children with no dependency on each other in the same parallel step.

### Round 2 — Confirmed ordering choices
- **Decision**: On 2026-12-31 the user confirmed: refuse dependency cycles and name the cycle; keep other members of a parallel step in the first new step; refuse a split plus --reorder that puts a new child before a new child it depends on; apply the same automatic ordering to changeset create --replace-change when no buildOrder is given. Errors explain how to fix the input and change nothing; successful splits report the resulting order.

### Round 3 — Edge-case sweep
- **Decision**: Cover repeated and nested splits, missing or empty dependencies, invalid separators, explicit build order, later updates, partial failure, and dependencies on siblings outside the split.
