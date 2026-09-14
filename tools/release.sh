#!/usr/bin/env bash
# Cut a release in one go: bump every version string, regenerate the files
# derived from nav.html, commit, tag, push, print the new CDN URLs.
#
#   tools/release.sh v1.10.1 "Show the mobile bar from the top"
#   tools/release.sh v1.10.1 "Show the mobile bar from the top" "longer body…"
#
# The version bump touches only the header comments and the CDN sample URLs
# in nav.css / nav.js / nav.html / README.md. Historical mentions of an old
# version ("since v1.10.0 …") are left alone on purpose. tools/regen.py then
# reads the tag out of nav.html and rewrites embed.html, webflow/htmltoflow.html
# and the Designer paste payloads, so they cannot drift from it.
#
# jsDelivr serves a tag only once it is on GitHub, which is why this pushes.
# After it finishes, paste the two printed URLs into Webflow → Site Settings →
# Custom Code and publish.
set -euo pipefail
cd "$(dirname "$0")/.."

usage='usage: tools/release.sh vX.Y.Z "commit title" ["commit body"]'
new="${1:?$usage}"
title="${2:?$usage}"
body="${3:-}"

[[ "$new" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a version: $new" >&2; exit 1; }
git rev-parse -q --verify "refs/tags/$new" >/dev/null && { echo "tag $new already exists" >&2; exit 1; }
[[ -n "$(git status --porcelain)" ]] || { echo "nothing to release — the working tree is clean" >&2; exit 1; }

old="$(git describe --tags --abbrev=0)"
files=(nav.css nav.js nav.html README.md)

# 1. the header line   "HACKUITY NAVBAR  ·  nav.css  ·  v1.10.0"
# 2. the CDN sample    "…@v1.10.0/nav.css"  /  "…@v1.10.0/nav.js"
perl -pi -e "s/(HACKUITY NAVBAR.*·\s+)\Q$old\E/\$1$new/; s#\@\Q$old\E/nav\.#\@$new/nav.#g" "${files[@]}"

# refuse to ship a half-bump
if grep -q -e "HACKUITY NAVBAR.*$old" -e "@$old/nav\." "${files[@]}"; then
  echo "version bump missed something — old tag $old still present:" >&2
  grep -n -e "HACKUITY NAVBAR.*$old" -e "@$old/nav\." "${files[@]}" >&2
  exit 1
fi

python3 tools/regen.py

git add -A
if [[ -n "$body" ]]; then
  git commit -q -m "$new $title" -m "$body"
else
  git commit -q -m "$new $title"
fi
git tag "$new"
git push origin main --tags

echo
echo "released $new  ($old → $new)"
echo "https://cdn.jsdelivr.net/gh/KrishnaKantTech/Hackuity_navbar@$new/nav.css"
echo "https://cdn.jsdelivr.net/gh/KrishnaKantTech/Hackuity_navbar@$new/nav.js"
