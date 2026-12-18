#!/bin/zsh
# Builds DevTools for Mac: apps/mac/dist/DevTools.app and apps/mac/dist/DevTools-Mac.zip (Apple silicon).
#   apps/mac/build.sh             build only
#   apps/mac/build.sh --install   build, then put it in ~/Applications (replaces the copy there)
#   apps/mac/install.sh           put the last build in ~/Applications without building
# Version: apps/VERSION. The build number is minutes on the clock, so every build is newer than the last;
# apps/publish-update.sh passes the same number to every platform build through DEVTOOLS_BUILD.
# DEVTOOLS_SITE bakes another site in (testing); the default lives in Sources/DevTools/Config.swift.
set -euo pipefail
HERE="${0:A:h}"
APPS="${HERE:h}"
VERSION="${DEVTOOLS_VERSION:-$(tr -d ' \n' < "$APPS/VERSION")}"
BUILD="${DEVTOOLS_BUILD:-$(( $(date +%s) / 60 ))}"
SITE="${DEVTOOLS_SITE:-}"

cd "$HERE"
swift build -c release --arch arm64 2>&1 | grep -v "^\[" || true
BIN="$(swift build -c release --arch arm64 --show-bin-path)/DevTools"
[[ -x "$BIN" ]] || { echo "The Swift build failed."; exit 1; }
[[ -f "$APPS/icon/AppIcon.icns" ]] || swift "$APPS/icon/make-icon.swift" "$APPS/icon" >/dev/null

APP="$HERE/dist/DevTools.app"
rm -rf "$APP" "$HERE/dist/DevTools-Mac.zip"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/DevTools"
cp "$APPS/icon/AppIcon.icns" "$APP/Contents/Resources/AppIcon.icns"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>DevTools</string>
  <key>CFBundleDisplayName</key><string>DevTools</string>
  <key>CFBundleIdentifier</key><string>in.sudh.devtools</string>
  <key>CFBundleExecutable</key><string>DevTools</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$BUILD</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.developer-tools</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>in.sudh.devtools</string>
    <key>CFBundleURLSchemes</key><array><string>devtools</string></array>
  </dict></array>
  <key>DevToolsSiteURL</key><string>$SITE</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
# Ad-hoc signature: enough for macOS to run it and for the updater to check the new copy is whole.
codesign --force --sign - --identifier in.sudh.devtools "$APP" >/dev/null 2>&1
ditto -c -k --keepParent "$APP" "$HERE/dist/DevTools-Mac.zip"
echo "DevTools $VERSION ($BUILD): $APP"

[[ "${1:-}" == "--install" ]] && "$HERE/install.sh"
exit 0
