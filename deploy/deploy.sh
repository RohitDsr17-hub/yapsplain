#!/usr/bin/env bash
# Updates the server to a commit of main (default: latest) and restarts the app.
# If the new version fails its health check, the previous version is put back.
# Run on the server; GitHub Actions does this after every merge whose checks pass.
set -euo pipefail
cd /opt/yapsplain
chmod 600 deploy/.env
COMPOSE=(docker compose -f deploy/docker-compose.yml --env-file deploy/.env)

worker_healthy() {
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$("${COMPOSE[@]}" ps -q worker)" 2>/dev/null)" = healthy ]
}

healthy() {
  for _ in $(seq 1 30); do
    if "${COMPOSE[@]}" exec -T web wget -qO- http://127.0.0.1:3000/api/health && worker_healthy; then
      echo; echo "Video maker: healthy"; return 0
    fi
    sleep 4
  done
  worker_healthy || echo "Video maker is not healthy"
  return 1
}

# Keep the running image so we can go back to it
for img in yapsplain-web yapsplain-worker; do
  if docker image inspect "$img:latest" >/dev/null 2>&1; then docker tag "$img:latest" "$img:previous"; fi
done
PREVIOUS_COMMIT=$(git rev-parse HEAD)

git fetch --quiet origin main
git reset --quiet --hard "${1:-origin/main}"
export APP_VERSION=$(git rev-parse --short HEAD)
LOG=/opt/yapsplain/deploy/last-failed-deploy.log
if ! "${COMPOSE[@]}" up -d --build --remove-orphans > /tmp/yapsplain-build.log 2>&1; then
  # Build failed: the old app is still running, so put the checkout back to match it.
  cp /tmp/yapsplain-build.log "$LOG"
  git reset --quiet --hard "$PREVIOUS_COMMIT"
  echo "Build of $APP_VERSION failed; the previous version keeps running. Details on the server: $LOG"
  exit 1
fi

if healthy; then
  docker image prune -f >/dev/null
  echo "Deployed $APP_VERSION"
  exit 0
fi

echo "Version $APP_VERSION failed its health check. Rolling back."
# App logs can hold private details and Actions logs are public, so keep them on the server.
"${COMPOSE[@]}" logs --tail 200 web worker > "$LOG" 2>&1 || true
echo "App logs saved on the server: $LOG"
if docker image inspect yapsplain-web:previous >/dev/null 2>&1; then
  git reset --quiet --hard "$PREVIOUS_COMMIT"
  docker tag yapsplain-web:previous yapsplain-web:latest
  docker image inspect yapsplain-worker:previous >/dev/null 2>&1 && docker tag yapsplain-worker:previous yapsplain-worker:latest
  APP_VERSION=$(git rev-parse --short HEAD) "${COMPOSE[@]}" up -d --no-build web worker
  healthy && echo "Rolled back to $(git rev-parse --short HEAD)" || echo "Rollback is also unhealthy"
fi
exit 1
