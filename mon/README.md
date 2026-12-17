## Monitoring & Alerting (Prometheus + Grafana)

The monitoring stack continuously collects host, PostgreSQL, Nginx, and Node.js application metrics (`web` and `ws-server` instrumented with `prom-client`), with automated provisioning of datasources, dashboards, and alerting rules on startup.

### Access
* **Grafana:** `https://localhost:8443/grafana/` (credentials defined via `GRAF_ADMIN_USER` / `GRAF_ADMIN_PASSWORD` in `.env`; public sign-ups are disabled).
* **Prometheus:** `https://localhost:8443/prometheus/targets` (verify all targets are `UP`).

### Containers
* **`prometheus`**: Scrapes metrics every 15s (TSDB retention: `15d`).
* **`grafana`**: Visualization (*Transcendence* folder) and alerting engine connected to Mailpit. Served under `/grafana/` (`GF_SERVER_SERVE_FROM_SUB_PATH=true`).
* **`node-exporter`**: Host system metrics (CPU, RAM, disk, network).
* **`postgres-exporter`**: PostgreSQL metrics (active connections, queries, database size).
* **`nginx-exporter`**: Reverse proxy HTTP and connection metrics.

### Exposed Application Metrics
* **`web`** (`/api/metrics`): Default Node.js metrics + `http_requests_total` counter.
* **`ws-server`** (`/metrics`): Default Node.js metrics + real-time `ws_active_connections` gauge.

### Provisioned Alerting Rules
Configured in `monitoring/grafana/provisioning/alerting/rules.yml` (with `noDataState: OK` to prevent false positives):
* **Service Down:** Triggers when any Prometheus target reports `up < 1` for 30s.
* **PostgreSQL Unreachable:** Triggers when `pg_up < 1` for 30s.
* **High CPU Usage:** Triggers when host CPU utilization exceeds `80%` for 1m.
* **Abnormal WebSocket Traffic:** Triggers when `ws_active_connections > 100` for 30s.

### Structure
```text
monitoring/
├── docker-compose.monitoring.yml
├── prometheus/
│   └── prometheus.yml                   # Scrape jobs (prometheus, node, postgres, nginx, web, ws-server)
└── grafana/
    └── provisioning/
        ├── datasources/                 # Automated Prometheus datasource configuration
        ├── dashboards/                  # Pre-loaded JSON dashboards (Transcendence folder)
        └── alerting/
            └── rules.yml                # Automated alerting rules
```

### Useful Commands
```bash
# Check internal application metrics endpoints
docker compose exec web wget -qO- http://localhost:3000/api/metrics | head -n 20
docker compose exec ws-server wget -qO- http://localhost:3001/metrics | grep ws_active_connections

# Reload Grafana provisioning after editing rules or dashboards
docker compose restart grafana
```