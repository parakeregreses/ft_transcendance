## Ops, Resilience & Disaster Recovery

This module handles real-time availability monitoring, centralized SMTP alert delivery, and automated PostgreSQL backups and recovery.

### Access
* **Public Status Page:** `https://localhost:8444/status/transcendence`
* **Uptime Kuma Admin:** `https://localhost:8444/`
* **Mailpit (SMTP Alert Inbox):** `https://localhost:8443/mailpit/`

### Containers
* **`kuma-init`** *(one-shot)*: Seeds the Uptime Kuma volume from `ops/uptime-kuma/seed/kuma.db` if no existing database is found.
* **`uptime-kuma`**: Monitors the health of `db`, `web`, and `ws-server` (starts only once all three services are `healthy` to avoid boot-time false positives) and sends alerts to Mailpit.
* **`mailpit`**: Local SMTP server capturing incident and recovery notifications from both Grafana and Uptime Kuma.
* **`db-backup`**: Automatically runs a compressed `pg_dump` (`gzip`) of PostgreSQL every 6 hours into `ops/backups/`, with automatic rotation after 7 days.

### Disaster Recovery (DR) Objectives
* **RPO (Recovery Point Objective):** 6 hours.
* **RTO (Recovery Time Objective):** < 5 minutes.
* **Full Runbook:** See `ops/DISASTER_RECOVERY.md`.

### Structure
```text
ops/
├── docker-compose.ops.yml
├── DISASTER_RECOVERY.md                 # Detailed incident recovery procedures
├── uptime-kuma/
│   └── seed/
│       └── kuma.db                      # Pre-configured monitors & Status Page
├── scripts/
│   ├── backup.sh                        # Automated pg_dump + gzip + retention script
│   └── restore.sh                       # PostgreSQL restore script
└── backups/                             # db_*.sql.gz archives (git-ignored)
```

### Useful Commands
```bash
# Trigger an immediate manual backup
docker compose exec db-backup /usr/local/bin/backup.sh

# List available backups
ls -lh ops/backups/

# Restore the latest backup (or pass a specific archive path)
./ops/scripts/restore.sh
./ops/scripts/restore.sh ops/backups/db_transcendence_YYYYMMDD_HHMMSS.sql.gz

# Simulate an outage to test the full observability chain (Prometheus, Grafana, Uptime Kuma, Mailpit, Kibana)
docker compose stop ws-server && curl -kI https://localhost:8443/socket.io/
# Restore the service
docker compose start ws-server
```