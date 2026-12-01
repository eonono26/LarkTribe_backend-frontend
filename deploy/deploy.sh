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

# Load production environment for Compose interpolation (including frontend build args).
COMPOSE=(docker compose --env-file /etc/larktribe/larktribe.env)

echo "========== FETCH LATEST SOURCE =========="
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "========== VALIDATE DOCKER COMPOSE =========="
"${COMPOSE[@]}" config --quiet

echo "========== BUILD AND RESTART APPLICATION =========="
"${COMPOSE[@]}" up -d --build --remove-orphans

echo "========== APPLY DATABASE MIGRATIONS =========="
"${COMPOSE[@]}" exec -T backend python manage.py migrate --noinput

echo "========== COLLECT STATIC FILES =========="
"${COMPOSE[@]}" exec -T backend python manage.py collectstatic --noinput

echo "========== VALIDATE NGINX =========="
"${COMPOSE[@]}" exec -T nginx nginx -t

echo "========== RELOAD NGINX =========="
"${COMPOSE[@]}" exec -T nginx nginx -s reload

echo "========== DEPLOYMENT COMPLETE =========="
"${COMPOSE[@]}" ps
