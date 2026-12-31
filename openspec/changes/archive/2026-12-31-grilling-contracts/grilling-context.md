# Grilling Context

## Change Summary

- **Change ID**: grilling-contracts
- **Proposal**: `proposal.md`

The owner approved a detailed specification for this change. The decisions below come from that specification; no separate interview took place.

## Interview Q&A and Decisions

- Keep the stock AI Hero grilling mechanics: rounds over a design tree, numbered questions with recommended answers, facts looked up by the agent, and completion when the frontier is empty. The schema instruction only adds to them.
- The owner's efficiency rule: the authoring experience should be efficient, and many unrelated questions tire the human.
- Determine relevance from the proposal and code. Discuss touched surfaces as normal design-tree branches. Put all clearly untouched surfaces into one first-round question with a yes default. Record each as `N/A — confirmed with user: <reason>` on yes, and open a branch if the user corrects it.
- State existing facts from code, specs, glossary, and ADRs instead of asking.
- The owner approved moving the intent restatement to the proposal stage. Before writing the proposal, the agent judges whether the ask is underspecified. Only then it runs a short interview adapted from Addy Osmani's interview-me: a one-line hypothesis with confidence, questions with guesses, and stopping when it can predict the next answers. Clear asks skip the interview. Every new aihero proposal ends this step with a restatement (Outcome, User, Why now, Success, Constraint, mandatory Out of scope), requires explicit yes, and records Confirmed Intent in proposal.md before classification and the scope check.
- Bugfix and docs-only need neither interview nor restatement. Borrow only the method text.
- Grilling reads the proposal's intent and asks again only about a changed scope or out-of-scope list, in one question.

## API / Interface Shape & SLA

- CLI: `validate-grilling` requires five non-empty contract sections, and no template leftovers. It remains structural.
- The old `## API Shape & SLA` heading remains accepted so changes already in flight can keep that heading. Document this compatibility.
- Template sections: API / Interface Shape & SLA; Event Shape; DB Schema & Rollout/Migration; Behavior Contract; Observability Contract. The proposal template contains Confirmed Intent.

## Event Shape

N/A — confirmed as part of the approved scope: no events are added or changed.

## DB Schema & Rollout/Migration

N/A — confirmed as part of the approved scope: no database is involved.

## Behavior Contract

- API / Interface covers HTTP/RPC endpoints, a library's public functions, CLI flags, config and file formats, permissions, and the existing request/response, error, auth, and SLA details.
- Event Shape and DB Schema & Rollout/Migration keep their existing meaning.
- Behavior Contract covers observable behavior callers and users rely on, preserved and deliberately changed behavior, verification, and feature-flag/rollout planning.
- Observability Contract is vendor-neutral and uses OpenTelemetry terms: spans, metrics, log fields, names from semantic conventions, units, attributes and cardinality, existing signals that must remain stable, and post-release monitoring. Vendor specifics belong in a repository's `openspec/config.yaml` `rules`.
- Review-gate contract judgment and apply-stage override text cover all five surfaces.
- The five contract sections remain mandatory, including for in-flight changes; the old API heading is retained as an alias.
- validate-grilling checks that an aihero proposal.md has a non-empty Confirmed Intent with an Out of scope line. An in-flight change retaining the legacy API heading may omit Confirmed Intent. If the section exists, it is always checked. Deliver through one stacked PR without merging.

## Observability Contract

N/A — part of the approved scope: this change adds no telemetry.

## Testing Seams

- CLI `validate-grilling`, review gate, and OpenSpec instructions delivered by the schema and preset.
