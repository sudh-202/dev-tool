#!/bin/zsh
# Publishes a new version of the DevTools apps through the site.
# The installed apps read <site>/app/update.json, show "Update ready" on Home, and update themselves.
#
#   apps/publish-update.sh "What changed, in one plain line"
#       bumps apps/VERSION (1.0 → 1.1), builds the apps that exist (Mac now; Android/iOS when their
#       build.sh is added), writes public/app/, commits and pushes to main. Vercel deploys it; the Mac app
#       sees the update at its next launch (and every 6 hours; menu → Check for Updates… at once).
#   --keep-version   publish the version in apps/VERSION as it is (a rebuild)
#   --no-push        build and write public/app/ only, to try it against the local dev server
#   --site URL       bake another site into the apps (testing only)
set -euo pipefail
APPS="${0:A:h}"
ROOT="${APPS:h}"
KEEP=0; PUSH=1; NOTES=""; SITE=""
while (( $# )); do
  case "$1" in
    --keep-version) KEEP=1 ;;
    --no-push) PUSH=0 ;;
    --site) SITE="$2"; shift ;;
    *) NOTES="$1" ;;
  esac
  shift
done
[[ -n "$NOTES" ]] || { echo 'Say what changed, e.g. apps/publish-update.sh "Faster start and a new icon"'; exit 1; }
cd "$ROOT"
if (( PUSH )); then
  [[ "$(git branch --show-current)" == main ]] || { echo "Switch to main first: Vercel deploys main."; exit 1; }
  [[ -z "$(git diff --cached --name-only)" ]] || { echo "Something else is staged. Commit or unstage it first."; exit 1; }
fi

V="$(tr -d ' \n' < apps/VERSION)"
if (( ! KEEP )); then
  V="${V%.*}.$(( ${V##*.} + 1 ))"
  printf '%s\n' "$V" > apps/VERSION
fi
export DEVTOOLS_VERSION="$V"
export DEVTOOLS_BUILD="$(( $(date +%s) / 60 ))"
[[ -n "$SITE" ]] && export DEVTOOLS_SITE="$SITE"
apps/mac/build.sh
[[ -x apps/android/build.sh ]] && apps/android/build.sh

mkdir -p public/app
cp apps/mac/dist/DevTools-Mac.zip public/app/DevTools-Mac.zip
[[ -f apps/android/dist/DevTools.apk ]] && cp apps/android/dist/DevTools.apk public/app/DevTools.apk
python3 - "$V" "$DEVTOOLS_BUILD" "$NOTES" <<'PY'
import datetime, hashlib, json, os, sys
version, build, notes = sys.argv[1], int(sys.argv[2]), sys.argv[3]

def entry(path, url):
    data = open(path, "rb").read()
    return {"versionCode": build, "versionName": version, "url": url, "size": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "notes": notes}

manifest = {
    "publishedAt": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
    "mac": entry("public/app/DevTools-Mac.zip", "DevTools-Mac.zip"),
}
if os.path.exists("public/app/DevTools.apk"):
    manifest["android"] = entry("public/app/DevTools.apk", "DevTools.apk")
with open("public/app/update.json", "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
PY
echo "Wrote public/app/ for DevTools $V ($DEVTOOLS_BUILD)."

if (( PUSH )); then
  git add apps/VERSION public/app
  git commit -q -m "DevTools apps $V: $NOTES"
  # Personal repository: push with the personal GitHub account.
  GH_TOKEN="$(gh auth token -u sudh-202)" git push -q origin main
  echo "Pushed. Vercel deploys in about a minute; then the Mac app shows \"Update ready\" on Home."
fi
