#!/usr/bin/env bash
# Phase 1 tenant-boundary lane — repeatable authenticated HTTP run.
#
# Boots one fresh embedded PostgreSQL cluster, provisions two synthetic
# schools, exercises real login tokens against the API routes, then deletes
# the cluster. No real school, learner, provider or hosted database is used.
#
# Usage (from the repo root):
#   bash .planning/2026-11-30-phase1-tenant-security/run-tenant-boundary.sh
set -o pipefail

REPO_ROOT=$(cd "$(dirname "$0")/../.." && pwd)
EVIDENCE_DIR="$(cd "$(dirname "$0")" && pwd)"
SUFFIX=$(node -e "console.log(require('crypto').randomBytes(6).toString('hex'))")
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
LOG="$EVIDENCE_DIR/tenant-boundary-$STAMP.log"

export NODE_ENV=test
export POSTGRES_HOST=""
export POSTGRES_USER=mandela
export POSTGRES_PASSWORD=mandela_p1tb_synthetic_pw
export POSTGRES_CONTROL_DB="mandela_p1tb_control_$SUFFIX"
export DEV_PG_DATA="$TEMP/mandela-p1tb-test-$SUFFIX"
export DEV_PG_PORT=55445
export PHASE1_TENANT_DISPOSABLE=yes
export WEB_DEFAULT_TENANT=demo
export WEB_SESSION_SECRET=synthetic_p1tb_session_secret_2026_11_30

cd "$REPO_ROOT" || exit 1
echo "evidence log: $LOG"
pnpm --filter @mandela/api test:tenant-boundary 2>&1 | tee "$LOG"
STATUS=${PIPESTATUS[0]}
echo "EXIT:$STATUS"
exit "$STATUS"
