#!/usr/bin/env bash
# Creates the labels, the milestones (one per release) and one issue per story in a GitHub repository.
# Requirements: gh signed in (gh auth login), jq. Free on a private repository.
# Usage: ./issues/import-github.sh sebastien30900/orla-hris            (dry run, writes nothing)
#        ./issues/import-github.sh sebastien30900/orla-hris --apply    (actually creates them)
# Idempotent: an issue whose title already exists is not created again.
set -euo pipefail
REPO=${1:?repository owner/name}
APPLY=${2:-}
cd "$(dirname "$0")"
run() { if [[ "$APPLY" == "--apply" ]]; then "$@"; else echo "[dry run] $*" | cut -c1-160; fi; }

color() { case "$1" in epic:*) echo 5319e7;; release:*) echo 0e8a16;; priority:P0) echo b60205;; priority:P1) echo d93f0b;;
          priority:*) echo fbca04;; *) echo c5def5;; esac; }

existing_labels=$(gh api "repos/$REPO/labels?per_page=100" --jq '.[].name' || true)
jq -r '.[].labels[]' issues.json | sort -u | while read -r l; do
  grep -qxF "$l" <<<"$existing_labels" || run gh api "repos/$REPO/labels" -f name="$l" -f color="$(color "$l")" >/dev/null
done

existing_ms=$(gh api "repos/$REPO/milestones?state=all&per_page=100" --jq '.[] | "\(.number)\t\(.title)"' || true)
jq -r '.[].milestone' issues.json | sort -u | while read -r m; do
  grep -qP "\t\Q$m\E$" <<<"$existing_ms" || run gh api "repos/$REPO/milestones" -f title="$m" >/dev/null
done
existing_ms=$(gh api "repos/$REPO/milestones?state=all&per_page=100" --jq '.[] | "\(.number)\t\(.title)"' || true)

existing_titles=""
for page in 1 2 3 4 5; do
  existing_titles+=$(gh api "repos/$REPO/issues?state=all&per_page=100&page=$page" --jq '.[].title' || true)$'\n'
done

jq -c '.[]' issues.json | while read -r issue; do
  title=$(jq -r .title <<<"$issue")
  if grep -qxF "$title" <<<"$existing_titles"; then echo "already exists: $title"; continue; fi
  ms_title=$(jq -r .milestone <<<"$issue")
  ms=$(awk -F'\t' -v t="$ms_title" '$2==t{print $1}' <<<"$existing_ms")
  args=(-f title="$title" -f body="$(jq -r .body <<<"$issue")")
  while read -r l; do args+=(-f "labels[]=$l"); done < <(jq -r '.labels[]' <<<"$issue")
  [[ -n "$ms" ]] && args+=(-F milestone="$ms")
  run gh api "repos/$REPO/issues" "${args[@]}" >/dev/null
  echo "created: $title"
  [[ "$APPLY" == "--apply" ]] && sleep 2   # stay within the API rate limits
done
