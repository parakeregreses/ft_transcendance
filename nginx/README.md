## Reverse Proxy & Security (Nginx)

Nginx serves as the single entry point for the entire stack. All internal service ports (application, database, monitoring, ELK) are closed on the host and communicate exclusively over the internal Docker network (`transcendence-net`).

### Access
| Entry Point | URL | Role |
| --- | --- | --- |
| **HTTP (Redirect)** | `http://localhost:8080/` | Automatically redirects (`301`) to `https://localhost:8443/` |
| **Application (Next.js)** | `https://localhost:8443/` | Frontend, API, and WebSockets (`/socket.io/`) |
| **API Healthcheck** | `https://localhost:8443/api/health` | Verifies `web` and PostgreSQL connectivity |
| **Internal Tools** | `https://localhost:8443/{grafana,kibana,prometheus,mailpit}/` | Observability UIs served over HTTPS sub-paths |
| **Status Page** | `https://localhost:8444/status/transcendence` | Dedicated HTTPS port for Uptime Kuma |

### Containers
* **`nginx`**: TLS reverse proxy (self-signed certificate), SSL termination, and internal service routing. Access and error logs are forwarded to Logstash via the Docker `gelf` logging driver.
* **`nginx-exporter`**: Exposes Nginx metrics (`stub_status`) for Prometheus scraping.

### Structure
```text
nginx/
├── Dockerfile
├── entrypoint.sh        # TLS certificate generation and Nginx startup
└── nginx.conf           # HTTPS routing rules (8443 / 8444) and proxy headers
```

### Useful Commands
```bash
# Test HTTP -> HTTPS redirect
curl -I http://localhost:8080/

# Follow Nginx logs
docker compose logs -f nginx
```