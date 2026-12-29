#!/bin/sh
# sh test/smoke.sh <apk> <picture>: the very file that is released. It cannot be asked questions like the build that
# tests itself, so this only sees that it installs, starts, stays up and shows the list of games.
set -e
ID=io.github.daiyanze.browsiege
adb uninstall $ID >/dev/null 2>&1 || true
adb logcat -c
adb install "$1"
adb shell am start -W -n $ID/.MainActivity
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
  sleep 5
  adb shell uiautomator dump /sdcard/w.xml >/dev/null 2>&1 || continue
  if adb shell cat /sdcard/w.xml | grep -q 'Exit 404'; then seen=1; break; fi
done
adb exec-out screencap -p > "$2"
adb shell pidof $ID >/dev/null || { echo 'FAIL  the release is not running'; adb logcat -d -s AndroidRuntime | tail -40; exit 1; }
[ -n "$seen" ] || { echo 'FAIL  the release does not show the list of games'; adb shell cat /sdcard/w.xml | head -c 3000; exit 1; }
echo 'PASS  the release starts and shows the list of games'
