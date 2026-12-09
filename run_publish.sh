#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

cleanup_local_gh_pages() {
  local current_branch
  current_branch="$(git branch --show-current || true)"
  if [[ "$current_branch" != "gh-pages" ]] && git show-ref --verify --quiet refs/heads/gh-pages; then
    git branch -D gh-pages
  fi
}
trap cleanup_local_gh_pages EXIT

uv run mkdocs gh-deploy --force "$@"
