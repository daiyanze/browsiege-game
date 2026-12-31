#!/bin/sh
# sh test/upgrade.sh <apk that is out> <new apk> <folder for pictures>: a player's phone. The version that is out goes
# on first and is told to speak German, then the new one goes over it. It must install, start, and still speak German.
set -e
ID=io.github.daiyanze.browsiege pics=$3
# Waits for a word on the screen. The screen is in $w afterwards.
see() {
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    sleep 5
    adb shell uiautomator dump /sdcard/w.xml >/dev/null 2>&1 || continue
    w=$(adb shell cat /sdcard/w.xml | sed 's/></>\n</g')
    echo "$w" | grep -q "$1" && return 0
  done
  # What is on the screen, short enough for the log.
  echo "FAIL  $2"; echo "$w" | sed -n 's/.* text="\([^"]*\)".* class="\([^"]*\)".* content-desc="\([^"]*\)".* bounds="\([^"]*\)".*/\2 | \1 | \3 | \4/p'
  adb exec-out screencap -p > "$pics/upgrade-failed.png"; exit 1
}
# Taps the middle of the first thing on the screen that has this.
tap() { adb shell input tap $(echo "$w" | grep "$1" | head -1 | sed 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/' | awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }'); }

adb uninstall $ID >/dev/null 2>&1 || true
adb install "$1"
adb shell am start -W -n $ID/.MainActivity
# From 0.22.1 on the settings change with the language. The app opens on the title of the lobby. There one goes from English over French to German.
see '="Settings"' 'the version that is out has settings'; tap '="Settings"'
see '="Language: next"' 'the version that is out has a choice of languages'; tap '="Language: next"'
see '="Français"' 'the version that is out speaks French'; tap '="Langue: suivant"'
see '="Deutsch"' 'the version that is out speaks German'
# The browser writes what it keeps after a few seconds.
sleep 10; adb exec-out screencap -p > "$pics/upgrade-before.png"
adb shell am force-stop $ID
adb install -r "$2" || { echo 'FAIL  the new version does not go over the one that is out'; exit 1; }
adb shell am start -W -n $ID/.MainActivity
see 'In die Halle' 'the new version still speaks German'
adb exec-out screencap -p > "$pics/upgrade-after.png"
echo 'PASS  the new version goes over the one that is out and keeps what was saved'
