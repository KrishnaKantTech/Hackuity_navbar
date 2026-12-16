#!/usr/bin/env bash
# Cut a release in one go: bump every version string, regenerate the files
# derived from nav.html, build the two Webflow embeds in dist/, commit, tag,
# push.
#
#   tools/release.sh v1.10.1 "Show the mobile bar from the top"
#   tools/release.sh v1.10.1 "Show the mobile bar from the top" "longer body…"
#
# The version bump touches only the header comments in nav.css / nav.js /
# nav.html. Historical mentions of an old version ("since v1.10.0 …") are left
# alone on purpose. tools/regen.py then runs tools/build.py (dist/) and rewrites
# embed.html, webflow/htmltoflow.html and the Designer paste payloads, so they
# cannot drift from it.
#
# Since v1.11.0 the site loads NOTHING from this repo: the push is for history
# only. After it finishes, paste the two printed files into the navbar's Code
# Embeds in Webflow and publish.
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
files=(nav.css nav.js nav.html)

# the header line   "HACKUITY NAVBAR  ·  nav.css  ·  v1.10.0"
perl -pi -e "s/(HACKUITY NAVBAR.*·\s+)\Q$old\E/\$1$new/" "${files[@]}"

# refuse to ship a half-bump
if grep -q -e "HACKUITY NAVBAR.*$old" "${files[@]}"; then
  echo "version bump missed something — old tag $old still present:" >&2
  grep -n -e "HACKUITY NAVBAR.*$old" "${files[@]}" >&2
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
echo "released $new  ($old → $new). Paste into Webflow, then publish:"
echo "  dist/nav-js.embed.html   → the navbar's nv-script Code Embed"
echo "  dist/nav-css.embed.html  → the navbar's nv-css Code Embed"
