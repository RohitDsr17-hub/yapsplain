#!/usr/bin/env bash
# Updates the server to a commit of main (default: latest) and restarts the app.
# If the new version fails its health check, the previous version is put back.
# Run on the server; GitHub Actions does this after every merge whose checks pass.
set -euo pipefail
cd /opt/yapsplain
chmod 600 deploy/.env
COMPOSE=(docker compose -f deploy/docker-compose.yml --env-file deploy/.env)

healthy() {
  for _ in $(seq 1 30); do
    if "${COMPOSE[@]}" exec -T web wget -qO- http://127.0.0.1:3000/api/health; then echo; return 0; fi
    sleep 4
  done
  return 1
}

# Keep the running image so we can go back to it
if docker image inspect yapsplain-web:latest >/dev/null 2>&1; then
  docker tag yapsplain-web:latest yapsplain-web:previous
fi
PREVIOUS_COMMIT=$(git rev-parse HEAD)

git fetch --quiet origin main
git reset --quiet --hard "${1:-origin/main}"
export APP_VERSION=$(git rev-parse --short HEAD)
"${COMPOSE[@]}" up -d --build --remove-orphans

if healthy; then
  docker image prune -f >/dev/null
  echo "Deployed $APP_VERSION"
  exit 0
fi

echo "Version $APP_VERSION failed its health check. Rolling back."
"${COMPOSE[@]}" logs --tail 50 web || true
if docker image inspect yapsplain-web:previous >/dev/null 2>&1; then
  git reset --quiet --hard "$PREVIOUS_COMMIT"
  docker tag yapsplain-web:previous yapsplain-web:latest
  APP_VERSION=$(git rev-parse --short HEAD) "${COMPOSE[@]}" up -d --no-build web
  healthy && echo "Rolled back to $(git rev-parse --short HEAD)" || echo "Rollback is also unhealthy"
fi
exit 1
