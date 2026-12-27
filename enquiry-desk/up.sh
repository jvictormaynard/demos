#!/bin/sh
# Starts a clean copy with the three workflows on. MODEL_URL picks the model (the stand-in by default).
set -e
cd "$(dirname "$0")"
MODEL_URL="${MODEL_URL:-http://model:8080}" OUT=.try node build.mjs
cp "${CREDENTIALS:-test/credentials.json}" .try/credentials.json
docker compose down -v >/dev/null 2>&1 || true
docker compose up -d --quiet-pull
until curl -sf http://127.0.0.1:5699/healthz/readiness >/dev/null; do sleep 1; done
# The command can print an error and still exit 0, so read what it says.
n8n() { docker compose exec -T n8n n8n "$@" >.try/log.txt 2>&1; grep -qiE "successfully|publish(ed|ing) workflow" .try/log.txt || { cat .try/log.txt; exit 1; }; }
n8n import:credentials --input=/try/credentials.json
for f in 1-intake 2-send 3-left-behind; do n8n import:workflow --input=/try/$f.json; done
for id in deskintake000001 desksend00000001 deskbehind000001; do n8n publish:workflow --id=$id; done
docker compose restart n8n >/dev/null 2>&1
until curl -sf http://127.0.0.1:5699/healthz/readiness >/dev/null; do sleep 1; done
until [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:5699/webhook/send)" != 404 ]; do sleep 1; done
echo ready
