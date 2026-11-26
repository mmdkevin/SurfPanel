#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo 'Docker Engine and Docker Compose v2 are required. Install from https://docs.docker.com/engine/install/ubuntu/' >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo 'No Docker access. Run with an authorized Docker user or sudo bash install.sh.' >&2; exit 1
fi
umask 077
if [[ ! -f .env ]]; then
  password=$(python3 -c 'import secrets; print(secrets.token_hex(24))')
  printf 'PANEL_USER=admin\nPANEL_PASSWORD=%s\nPANEL_PORT=8080\n' "$password" > .env
fi
chmod 600 .env
docker compose up -d --build
echo 'Panel: http://127.0.0.1:8080 (or configured PANEL_PORT). SSH tunnel recommended.'
echo 'Login details are in .env (keep private).'
