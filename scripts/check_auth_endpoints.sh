#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8787}"
BASE_URL="${BASE_URL%/}"

curl -sS -o /dev/null -w "GET / -> %{http_code}\n" "${BASE_URL}/"
curl -sS -w "\nGET /api/auth/me -> %{http_code}\n" "${BASE_URL}/api/auth/me"
curl -sS -o /dev/null -w "GET /api/auth/login -> %{http_code} -> %{redirect_url}\n" "${BASE_URL}/api/auth/login"
