#!/usr/bin/env bash
# ==============================================================================
# Twiggy Genie — Phase 12 · Step 12.2 Verified PostgreSQL Restore Script
# Usage:
#   DIRECT_URL="postgresql://...?sslmode=require" #   ./scripts/db/restore-postgres.sh backups/twiggy_genie_20261224T020000Z.dump --confirm-restore
# ==============================================================================
set -euo pipefail

: "${DIRECT_URL:?DIRECT_URL must be set to the target PostgreSQL connection string}"
DUMP_FILE="${1:-}"
CONFIRM_FLAG="${2:-}"

if [[ -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
  echo "[restore] ERROR: Dump file not found: ${DUMP_FILE}" >&2
  exit 1
fi

if [[ "${CONFIRM_FLAG}" != "--confirm-restore" ]]; then
  echo "[restore] SAFETY ABORT: Pass --confirm-restore to acknowledge overwriting target database." >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "[restore] Verifying SHA-256 integrity..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

echo "[restore] Restoring ${DUMP_FILE} into target PostgreSQL..."
pg_restore   --clean   --if-exists   --no-owner   --no-acl   --dbname="${DIRECT_URL}"   "${DUMP_FILE}"

echo "[restore] Database restore succeeded."
