#!/bin/bash
# Publish the mockups to a new public GitHub repo, served by GitHub Pages from the gh-pages branch.
#   Repo: Tufts-Technology-Services/expoexplorer-mockups
#   Site: https://tufts-technology-services.github.io/expoexplorer-mockups/
# Output is also written to mockups/publish.log so Claude can read it.
# Usage: bash mockups/publish.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="Tufts-Technology-Services/expoexplorer-mockups"
cd "$HERE"
exec > >(tee "$HERE/publish.log") 2>&1

# A sandboxed `git init` left an incomplete .git (no config); start clean.
if [ -d .git ] && [ ! -f .git/config ]; then rm -rf .git; fi
if [ ! -d .git ]; then git init -q -b gh-pages; fi

branch="$(git branch --show-current)"
if [ "$branch" != "gh-pages" ]; then echo "Expected branch gh-pages, found '$branch'. Stopping."; exit 1; fi

git add -A
echo "== Files to commit:"
git status --short
if git diff --cached --name-only | grep -E '(^|/)(CLAUDE(\.local)?\.md|\.claude/)'; then
  echo "Claude files are staged. Stopping."; exit 1
fi

if git diff --cached --quiet; then
  echo "Nothing new to commit."
else
  git commit -q -F - <<'MSG'
Add ExpoExplorer redesign mockups

Static mockups of the search page, poster page, map and three candidate
visualizations, built with a snapshot of the public Expo data (no student names).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
  git log --oneline -1
fi

if ! git remote get-url origin >/dev/null 2>&1; then
  if gh repo view "$REPO" >/dev/null 2>&1; then
    echo "== Using the existing repo $REPO"
    git remote add origin "git@github.com:$REPO.git"
  else
    echo "== Creating public repo $REPO"
    gh repo create "$REPO" --public \
      --description "Mockups for the ExpoExplorer redesign (Tufts Student GIS Expo)" \
      --source . --remote origin
  fi
fi
gh repo view "$REPO" --json visibility,defaultBranchRef --jq '"Repo visibility: \(.visibility), default branch: \(.defaultBranchRef.name // "none yet")"'
echo "== Branches already on GitHub:"
git ls-remote --heads origin

echo "== Pushing gh-pages"
if git ls-remote --exit-code --heads origin gh-pages >/dev/null 2>&1; then
  echo "gh-pages already exists on GitHub. Stopping so nothing is overwritten; tell Claude what it holds."
  exit 1
fi
git push -u origin gh-pages
gh repo edit "$REPO" --homepage "https://tufts-technology-services.github.io/expoexplorer-mockups/" >/dev/null || true

echo "== Turning on GitHub Pages"
if gh api "repos/$REPO/pages" >/dev/null 2>&1; then
  echo "Pages is already on."
else
  gh api -X POST "repos/$REPO/pages" -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null
  echo "Pages turned on."
fi
gh api "repos/$REPO/pages" --jq '"Site: \(.html_url)  status: \(.status // "building")"'
echo "The first build usually takes a minute or two."
