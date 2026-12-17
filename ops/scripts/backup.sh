#!/bin/sh
set -eu

BACKUP_DIR="/backups"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILENAME="${BACKUP_DIR}/db_${POSTGRES_DB}_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -Iseconds)] Backing up PostgreSQL (${POSTGRES_DB})..."
PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  -h db \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --clean --if-exists \
  | gzip > "${FILENAME}"

# Vérifie que l'archive n'est pas vide
if [ ! -s "${FILENAME}" ]; then
  echo "[$(date -Iseconds)] ERROR: Empty backup file" >&2
  rm -f "${FILENAME}"
  exit 1
fi

echo "[$(date -Iseconds)] Backup successfull : ${FILENAME} ($(du -h "${FILENAME}" | cut -f1))"

find "${BACKUP_DIR}" -type f -name "db_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] Rotation over (retention : ${RETENTION_DAYS} days)."