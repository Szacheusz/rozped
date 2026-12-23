#!/usr/bin/env bash
# Publikuje app/ na GitHub Pages: zawartość katalogu trafia na gałąź gh-pages jako nowy commit.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Są niezatwierdzone zmiany. Najpierw git commit." >&2
  exit 1
fi
npm test

POMOCNIK=(-c credential.helper= -c 'credential.helper=!gh auth git-credential')
RODZIC=()
if git "${POMOCNIK[@]}" fetch -q origin gh-pages 2>/dev/null; then
  RODZIC=(-p FETCH_HEAD)
  if [ "$(git rev-parse 'FETCH_HEAD^{tree}')" = "$(git rev-parse HEAD:app)" ]; then
    echo "Strona jest już aktualna."
    exit 0
  fi
fi
COMMIT=$(git commit-tree HEAD:app "${RODZIC[@]}" -m "Publikacja $(git rev-parse --short HEAD)")
git "${POMOCNIK[@]}" push origin "$COMMIT:refs/heads/gh-pages"
echo "Wysłane. Strona odświeży się w ciągu kilku minut."
