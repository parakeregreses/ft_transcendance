#!/bin/sh
set -eu

CERT_DIR="/etc/nginx/certs"
mkdir -p "${CERT_DIR}"

if [ ! -f "${CERT_DIR}/nginx.crt" ] || [ ! -f "${CERT_DIR}/nginx.key" ]; then
  echo "Generating auto-signed TLS certificate for Nginx..."
  openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout "${CERT_DIR}/nginx.key" \
    -out "${CERT_DIR}/nginx.crt" \
    -subj "/C=FR/ST=GrandEst/L=Mulhouse/O=42/OU=Transcendence/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
fi

exec nginx -g "daemon off;"