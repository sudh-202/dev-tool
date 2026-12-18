#!/bin/zsh
# Puts apps/mac/dist/DevTools.app in ~/Applications (quits the running copy first) and opens it.
# Do this once. After that the app updates itself from the site (apps/publish-update.sh).
set -euo pipefail
HERE="${0:A:h}"
APP="$HERE/dist/DevTools.app"
[[ -d "$APP" ]] || { echo "Build first: apps/mac/build.sh"; exit 1; }
if pgrep -xq DevTools; then
  osascript -e 'quit app "DevTools"' >/dev/null 2>&1 || true
  for _ in {1..20}; do pgrep -xq DevTools || break; sleep 0.3; done
fi
mkdir -p "$HOME/Applications"
rm -rf "$HOME/Applications/DevTools.app"
ditto "$APP" "$HOME/Applications/DevTools.app"
open "$HOME/Applications/DevTools.app"
echo "Installed: ~/Applications/DevTools.app"
