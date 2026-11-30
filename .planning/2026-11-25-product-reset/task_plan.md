# Product reset and launch readiness plan

## Goal
Replace conflicting product targets and overlapping phase plans with one evidence-led product target and one phase queue aimed at a supported January 2027 pilot, and update AI instructions so future work follows those decisions.

## Phases
1. Audit controlling documents, current implementation claims, existing planning context, and market/privacy evidence. Status: complete.
2. Write the canonical product target and AI operating rules. Status: complete.
3. Consolidate delivery phases and map/label superseded plans and status documents. Status: complete.
4. Update entry-point and supporting docs with canonical links and dated/current-state language. Status: complete.
5. Run consistency, link, diff, and requested verification checks; report remaining product/code gates honestly. Status: complete.

## Next Step
The documentation reset is complete. Implementation work starts only on Phase 0/1 evidence and after the phase gates in `docs/DELIVERY-PHASES.md`.

## Errors Encountered
| Error | Attempt | Resolution |
|---|---|---|
| Several bulk reads exceeded output budget | 1 | Read authoritative documents in smaller, focused slices |
| One multi-file patch did not match the README block | 1 | Applied the document edits in smaller independent patches |
| Prior plan log contains binary image content due wildcard read | 1 | Treat it as noise; do not rewrite or reuse it |

## Guardrails
- Keep changes to the product and operating documents; do not touch unrelated modified/untracked user files.
- Preserve technical design and test evidence as historical evidence; label stale status and defer sequencing to canonical target/queue.
- Never mark capability shipped from a spec, test fixture, schema, or old phase note alone.
- Do not implement product code in this documentation reset; new code must first be listed in the phase queue.
- Target date means pilot-ready gate, not a promise that a full ERP is complete.
