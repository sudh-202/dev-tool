#!/bin/zsh
# Publishes a new Android build of DevTools through the site, so the installed app can update itself.
# The app reads <site>/app/update.json (its "android" entry), shows "Update ready", downloads DevTools.apk,
# checks size + SHA-256 and hands it to Android to install.
#
#   apps/android/publish-update.sh "What changed, in one plain line"
#       bumps apps/VERSION (1.0 → 1.1), builds the release APK, writes public/app/DevTools.apk and the "android"
#       entry of public/app/update.json (other entries, e.g. "mac", are kept), commits those and pushes main.
#   --keep-version   publish the version in apps/VERSION as it is (a rebuild)
#   --no-push        build and write public/app/ only (no commit, no push)
#   --site URL       bake another site into the app (testing only)
# Commit app code changes as usual; the publish commit carries only apps/VERSION and public/app/.
set -euo pipefail
HERE="${0:A:h}"
APPS="${HERE:h}"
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
[[ -n "$NOTES" ]] || { echo 'Say what changed, e.g. apps/android/publish-update.sh "Faster start and a new icon"'; exit 1; }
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
export DEVTOOL_VERSION="$V"
export DEVTOOL_BUILD="$(( $(date +%s) / 60 ))"
[[ -n "$SITE" ]] && export DEVTOOL_SITE="$SITE"
apps/android/build.sh --release

mkdir -p public/app
cp apps/android/dist/DevTools.apk public/app/DevTools.apk
python3 - "$V" "$DEVTOOL_BUILD" "$NOTES" <<'PY'
import datetime, hashlib, json, os, sys
version, build, notes = sys.argv[1], int(sys.argv[2]), sys.argv[3]
path = "public/app/update.json"
manifest = json.load(open(path)) if os.path.exists(path) else {}
data = open("public/app/DevTools.apk", "rb").read()
manifest["publishedAt"] = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
manifest["android"] = {"versionCode": build, "versionName": version, "url": "DevTools.apk", "size": len(data),
                       "sha256": hashlib.sha256(data).hexdigest(), "notes": notes}
with open(path, "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
PY
echo "Wrote public/app/ for DevTools Android $V ($DEVTOOL_BUILD)."

if (( PUSH )); then
  git add apps/VERSION public/app/DevTools.apk public/app/update.json
  git commit -q -m "DevTools Android app $V: $NOTES"
  # Personal repository: push with the personal GitHub account.
  GH_TOKEN="$(gh auth token -u sudh-202)" git push -q origin main
  echo "Pushed. Vercel deploys in about a minute; then the app shows \"Update ready\"."
fi
