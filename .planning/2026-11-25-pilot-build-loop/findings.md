# Findings

- Phase 0 user interviews and named pilot school selection require real-world owner/user participation. No synthetic evidence should be added.
- Browser/device visual verification is possible only after safely starting local services and obtaining an account; real payment workflow must remain demo-only.
- `backend/apps/api/src/scripts/test-rls.ts` hard-codes `mandela_demo`; `seedFixture` commits rows; no cleanup follows. Running it could affect an existing local DB.
- Provisioner documentation is labeled historical and explicitly says infra steps have no-op code; do not interpret as ready onboarding.
