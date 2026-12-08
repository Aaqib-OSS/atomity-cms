#!/usr/bin/env bash
# CI-only startup check for the advisory "compose" job of .github/workflows/ci.yml.
#
# `make up` runs `docker compose up --build` in the foreground and never returns, so it is started in
# the background and the services are polled with bounded retries. `make demo` returns on its own (it
# starts the example website detached and runs the seed script, which exits non-zero on failure), so
# it runs as written. The workflow collects logs and removes this job's Compose resources afterwards.
#
# Environment: RUN_DEMO=true also runs `make demo`. MAKE_UP_LOG is where `make up` output goes.
# Expects a .env copied from .env.example (README, Quick start); ports are its defaults.
set -euo pipefail

log=${MAKE_UP_LOG:-make-up.log}

make up >"$log" 2>&1 &
up_pid=$!
echo "make up started in the background (pid $up_pid, output in $log)"

# wait_for NAME URL ATTEMPTS: polls every 5 s; fails early if `make up` has exited.
wait_for() {
  local name=$1 url=$2 attempts=$3 i
  for ((i = 1; i <= attempts; i++)); do
    if curl -fsS -o /dev/null --max-time 5 "$url"; then
      echo "$name is up: $url (after ~$((i * 5)) s)"
      return 0
    fi
    if ! kill -0 "$up_pid" 2>/dev/null; then
      echo "::error::make up exited before $name became ready; see the logs step"
      return 1
    fi
    sleep 5
  done
  echo "::error::$name did not become ready within $((attempts * 5)) s: $url"
  return 1
}

# Builds three images on a cold runner first, so allow up to 15 minutes for the backend.
wait_for backend "http://localhost:8080/health/readiness" 180
wait_for frontend "http://localhost:3000/login" 60

if [[ ${RUN_DEMO:-false} == "true" ]]; then
  make demo
  wait_for "example website" "http://localhost:4000/healthz" 24
  curl -fsS -o /dev/null --max-time 10 "http://localhost:4000/news"
  echo "example website serves the seeded news page"
fi
