#!/bin/sh
# Starts a clean PrestaShop with invented products and one key that can only read.
set -e
cd "$(dirname "$0")"
docker compose down -v >/dev/null 2>&1 || true
docker compose up -d --quiet-pull
n=0
until curl -fso /dev/null http://127.0.0.1:5699/; do
  n=$((n + 1)); [ $n -lt 120 ] || { docker compose logs --tail 40 shop; exit 1; }
  sleep 3
done
docker compose exec -T -u www-data shop php /seed/seed.php
echo ready
