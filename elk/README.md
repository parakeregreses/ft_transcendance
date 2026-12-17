## Centralized Logging (ELK Stack)

The ELK stack (v8.17.4) centralizes, parses, and indexes application logs (`web`, `ws-server`) as well as infrastructure logs (`db`, `nginx`, `grafana`, `mailpit`), with internal TLS encryption, mandatory authentication, and automated Index Lifecycle Management (ILM).

### Access
* **Kibana:** `https://localhost:8443/kibana/` (username: `elastic`, password: `ELASTIC_PASSWORD` from `.env`).
* **Pre-imported Dashboard:** *Analytics → Dashboard → Transcendence - Logs Overview*.

### Containers
* **`elk-setup`** *(one-shot)*: Generates the Certificate Authority (CA) and shared TLS certificates in the `elk_certs` volume.
* **`elasticsearch`**: Stores and indexes logs (cluster `transcendence-elk`, HTTPS and authentication enabled).
* **`elk-init-kibana`** *(one-shot)*: Sets the `kibana_system` password, creates the `transcendence-logs-policy` ILM policy, and registers the `transcendence-logs-template` index template.
* **`logstash`**: Collects, filters, and ships logs to `transcendence-logs-YYYY.MM.DD`:
  * **TCP `5000`** (`json_lines`) & **HTTP `8080`** (`json`): Structured logs from `web` and `ws-server`.
  * **UDP `12201`** (`gelf`, bound to `127.0.0.1`): Container stdout/stderr logs (`db`, `nginx`, `mailpit`, `grafana`).
  * Automatically drops noisy `/metrics` and `/api/metrics` scrape requests.
* **`kibana`**: Log search (*Discover*) and dashboard UI, served under `/kibana` (`SERVER_BASEPATH=/kibana`).
* **`kibana-init`** *(one-shot)*: Waits for Kibana to be ready, then automatically imports the Data View, saved search, and dashboard from `transcendence-dashboard.ndjson`.

### Retention & Archiving Policy (ILM)
Automatically applied to all `transcendence-logs-*` indices (`1 shard`, `0 replicas`):
* **Hot (`0ms`):** Active indexing for current-day logs.
* **Warm (`1d`):** Automatically switches indices to `readonly` for archiving.
* **Delete (`7d`):** Automatically deletes expired indices to control disk usage.

### Structure
```text
elk/
├── docker-compose.elk.yml
├── logstash/
│   ├── config/
│   │   └── logstash.yml                 # Global Logstash configuration
│   └── pipeline/
│       └── logstash.conf                # Inputs (TCP/HTTP/GELF), filters, and HTTPS ES output
└── kibana/
    └── transcendence-dashboard.ndjson   # Exported Saved Objects (Data View + Dashboard)
```

### Useful Commands
```bash
# Check ILM policy status in Elasticsearch
docker compose exec elasticsearch bash -c \
  'curl -s --cacert /usr/share/elasticsearch/config/certs/ca/ca.crt -u "elastic:${ELASTIC_PASSWORD}" "https://localhost:9200/transcendence-logs-*/_ilm/explain?pretty"'

# Verify automated Kibana dashboard import
docker compose logs kibana-init
```