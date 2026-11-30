#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/opt/larktribe"
BRANCH="master"

exec 9>/tmp/larktribe-deploy.lock
if ! flock -n 9; then
    echo "Another deployment is already running."
    exit 1
fi

cd "$APP_DIR"

echo "========== FETCH LATEST SOURCE =========="
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "========== VALIDATE DOCKER COMPOSE =========="
docker compose config --quiet

echo "========== BUILD AND RESTART APPLICATION =========="
docker compose up -d --build --remove-orphans

echo "========== APPLY DATABASE MIGRATIONS =========="
docker compose exec -T backend python manage.py migrate --noinput

echo "========== COLLECT STATIC FILES =========="
docker compose exec -T backend python manage.py collectstatic --noinput

echo "========== VALIDATE NGINX =========="
docker compose exec -T nginx nginx -t

echo "========== RELOAD NGINX =========="
docker compose exec -T nginx nginx -s reload

echo "========== DEPLOYMENT COMPLETE =========="
docker compose ps
