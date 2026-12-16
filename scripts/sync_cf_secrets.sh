#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .dev.vars ]]; then
  echo "Error: .dev.vars not found in $(pwd)" >&2
  exit 1
fi

if [[ ! -f .cloudflare/output/v1/config.json ]]; then
  npx cf build
fi

echo "Syncing secrets from .dev.vars to Cloudflare Worker..."
npx cf deploy --prebuilt --secrets-file .dev.vars --force "$@"
