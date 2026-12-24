#!/bin/zsh
# Builds DevTools for Android.
#   apps/android/build.sh              debug APK   → apps/android/dist/DevTools-debug.apk
#   apps/android/build.sh --release    release APK → apps/android/dist/DevTools.apk (what the self-updater ships)
#   add --install to install the result on every device/emulator adb sees
# The site URL is baked in: DEVTOOL_SITE=http://10.0.2.2:7771 apps/android/build.sh   (emulator → Mac dev server)
# The SDK and the Gradle cache live on the external drive (shared with Agent House / Cinestream).
set -euo pipefail
HERE="${0:A:h}"
APPS="${HERE:h}"
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}"
export ANDROID_HOME="${ANDROID_HOME:-/Volumes/External Storage/AppData/android-sdk}"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-/Volumes/External Storage/AppData/gradle}"
VERSION="${DEVTOOL_VERSION:-$(tr -d ' \n' < "$APPS/VERSION")}"
BUILD="${DEVTOOL_BUILD:-$(( $(date +%s) / 60 ))}"
SITE="${DEVTOOL_SITE:-https://allinonedevtools.pages.dev}"
RELEASE=0; INSTALL=0
for a in "$@"; do case "$a" in --release) RELEASE=1 ;; --install) INSTALL=1 ;; esac; done
cd "$HERE"
mkdir -p dist
if (( RELEASE )); then
  ./gradlew --no-daemon -q -Pdevtool.build="$BUILD" -Pdevtool.version="$VERSION" -Pdevtool.site="$SITE" :app:assembleRelease
  cp -f app/build/outputs/apk/release/app-release.apk dist/DevTools.apk; OUT=dist/DevTools.apk
else
  ./gradlew --no-daemon -q -Pdevtool.build="$BUILD" -Pdevtool.version="$VERSION" -Pdevtool.site="$SITE" :app:assembleDebug
  cp -f app/build/outputs/apk/debug/app-debug.apk dist/DevTools-debug.apk; OUT=dist/DevTools-debug.apk
fi
echo "DevTools $VERSION ($BUILD) → $SITE: $HERE/$OUT ($(( $(stat -f %z "$OUT") / 1000 )) KB)"
(( INSTALL )) && "$HERE/install.sh" "$OUT"
exit 0
