#!/bin/zsh
# Installs an APK (default: the debug one, else the release one) on every phone/emulator adb sees, keeping data.
#   apps/android/install.sh [path/to.apk]
# Without a cable: open <site>/app/DevTools.apk on the phone and install it (allow "install unknown apps").
set -euo pipefail
HERE="${0:A:h}"
ADB="${ANDROID_HOME:-/Volumes/External Storage/AppData/android-sdk}/platform-tools/adb"
APK="${1:-$HERE/dist/DevTools-debug.apk}"
[[ -f "$APK" ]] || APK="$HERE/dist/DevTools.apk"
devices=("${(@f)$("$ADB" devices | awk 'NR>1 && $2=="device" {print $1}')}")
[[ -n "${devices[1]:-}" ]] || { echo "No device. Turn on USB debugging and plug it in, or start an emulator."; exit 1; }
for d in $devices; do
  echo "Installing $(basename "$APK") on $("$ADB" -s "$d" shell getprop ro.product.model | tr -d '\r') ($d)"
  "$ADB" -s "$d" install -r "$APK" | tail -1
done
