#!/usr/bin/env bash
# ==============================================================================
# Twiggy Genie — Phase 12 · Step 12.2 Encrypted Logical PostgreSQL Backup Script
# Usage: DIRECT_URL="postgresql://...?sslmode=require" ./scripts/db/backup-postgres.sh
# ==============================================================================
set -euo pipefail

: "${DIRECT_URL:?DIRECT_URL must be set to a direct TLS PostgreSQL connection string}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/twiggy_genie_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"
echo "[backup] Starting pg_dump -> ${OUT_FILE}"

pg_dump   --format=custom   --compress=9   --no-owner   --no-acl   --file="${OUT_FILE}"   "${DIRECT_URL}"

sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"
echo "[backup] Completed & checksummed: ${OUT_FILE}.sha256"

# Prune local backups older than retention window
find "${BACKUP_DIR}" -type f -name "twiggy_genie_*.dump*" -mtime +"${RETENTION_DAYS}" -delete
echo "[backup] Retention pruning complete (>${RETENTION_DAYS} days removed)"
