#!/usr/bin/env bash
# Pulls the latest main and restarts the app. Run on the server (GitHub Actions does this on every merge).
set -euo pipefail
cd /opt/yapsplain
git fetch --quiet origin main
git reset --quiet --hard origin/main
export APP_VERSION=$(git rev-parse --short HEAD)
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build --remove-orphans
docker image prune -f >/dev/null
# Wait for the new version to answer its health check
for i in $(seq 1 30); do
  if docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec -T web wget -qO- http://127.0.0.1:3000/api/health; then
    echo; echo "Deployed $APP_VERSION"; exit 0
  fi
  sleep 4
done
echo "Deployed $APP_VERSION but the health check did not pass"; exit 1
