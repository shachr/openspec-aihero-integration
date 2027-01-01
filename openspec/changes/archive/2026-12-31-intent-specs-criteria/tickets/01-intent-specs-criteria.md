# 01: Apply revised stage instructions, structural checks, and vanilla drift checks

**What to build:** Restore vanilla OpenSpec text, switch grilling to Hyrum's Law Session log, use verbatim to-spec design with ticket coverage checks, remove review-gate, update archive message, and add doctor vanilla-drift warning.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Vanilla proposal, specs, and tasks instructions and templates are verbatim and hash-checked by npm test and doctor.
- [x] Grilling uses Hyrum's Law instruction with Session log only and inline glossary delta skeleton.
- [x] Design uses verbatim to-spec template, check-spec-coverage checks design headings, and ticket coverage is agentic with stock ticket template.
- [x] review-gate command, tests, and adversarial/non-binding wording are removed.
- [x] Out-of-order archive message does not suggest --yes.
- [x] Isolated npm test and npx openspec validate --all --strict pass.
