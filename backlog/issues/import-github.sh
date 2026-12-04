#!/usr/bin/env bash
# Crée dans un dépôt GitHub les labels, les jalons (un par lot) et une issue par story.
# Prérequis : gh connecté (gh auth login), jq. Gratuit sur un dépôt privé.
# Usage : ./issues/import-github.sh sebastien30900/vela-hris            (simulation, n'écrit rien)
#         ./issues/import-github.sh sebastien30900/vela-hris --apply    (création réelle)
# Rejouable : une issue dont le titre existe déjà n'est pas recréée.
set -euo pipefail
REPO=${1:?dépôt owner/nom}
APPLY=${2:-}
cd "$(dirname "$0")"
run() { if [[ "$APPLY" == "--apply" ]]; then "$@"; else echo "[simulation] $*" | cut -c1-160; fi; }

color() { case "$1" in epic:*) echo 5319e7;; lot:*) echo 0e8a16;; prio:P0) echo b60205;; prio:P1) echo d93f0b;;
          prio:*) echo fbca04;; *) echo c5def5;; esac; }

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
  if grep -qxF "$title" <<<"$existing_titles"; then echo "déjà présente : $title"; continue; fi
  ms_title=$(jq -r .milestone <<<"$issue")
  ms=$(awk -F'\t' -v t="$ms_title" '$2==t{print $1}' <<<"$existing_ms")
  args=(-f title="$title" -f body="$(jq -r .body <<<"$issue")")
  while read -r l; do args+=(-f "labels[]=$l"); done < <(jq -r '.labels[]' <<<"$issue")
  [[ -n "$ms" ]] && args+=(-F milestone="$ms")
  run gh api "repos/$REPO/issues" "${args[@]}" >/dev/null
  echo "créée : $title"
  [[ "$APPLY" == "--apply" ]] && sleep 1   # respecter les limites de l'API
done
