# Disaster Recovery (DR) & Backup Procedures

## 1. Recovery Objectives
- **RPO (Recovery Point Objective):** 6 hours (frequency of automated `db-backup` runs).
- **RTO (Recovery Time Objective):** < 5 minutes (full database restore via `restore.sh`).
- **Retention Policy:** 7 days with automated cleanup of expired archives.

## 2. Automated Backups
The `db-backup` service (`ops/docker-compose.ops.yml`) runs a compressed `pg_dump` (`gzip`) of the PostgreSQL database every 6 hours and stores the archives in `ops/backups/`.

To trigger a manual backup before a risky operation or migration:
```bash
docker compose exec db-backup /usr/local/bin/backup.sh
````

# Incident Recovery Procedure

## Scenario A : Data Corruption or Accidental Deletion

1. Identify the backup archive to restore (```ls -lh ops/backups/```).
2. Run the restore script (default the most recent archive if no file is specified):
````
./ops/scripts/restore.sh
# Or specify a particular archive:
./ops/scripts/restore.sh ops/backups/db_transcendence_YYYYMMDD_HHMMSS.sql.gz
````
## Scenario B : Complete loss of the PostgreSQL Container or Volume
1. Recreate and start a fresh PostgreSQL instance
````
docker compose up -d db
````
2. Wait until db reaches the ```healthy``` state (```docker compose ps db```).
3. Run ```./ops/scripts/restore.sh```, then restart ```web``` and ```ws-server``` (```docker compose restart web ws-server```).