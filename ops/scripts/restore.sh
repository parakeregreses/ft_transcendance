#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-$(ls -t ops/backups/db_*.sql.gz 2>/dev/null | head -n 1)}"

if [ -z "${BACKUP_FILE}" ] || [ ! -f "${BACKUP_FILE}" ]; then
  echo "ERROR: No backup file found. Usage : $0 [ops/backups/backup.sql.gz]" >&2
  exit 1
fi

if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

DB_USER="${POSTGRES_USER}"
DB_NAME="${POSTGRES_DB}"

echo "Restoring ${DB_NAME} from : ${BACKUP_FILE}..."
gunzip -c "${BACKUP_FILE}" | docker compose exec -T db psql -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1
echo "Restoration successfull"