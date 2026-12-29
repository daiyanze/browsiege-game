#!/bin/sh
# sh test/android.sh <apk> <folder for pictures>: test/app.mjs on the emulator that is running. When it fails it says why,
# also when the emulator itself is gone: then adb would wait for it forever, so nothing here asks it without a limit.
adb install -r "$1" || exit 1
adb logcat > "$2/logcat.txt" 2>/dev/null &
log=$!
(while sleep 20; do echo "$(date +%T) $(free -m | awk '/^Mem/ { print "free " $7 " MB" }'), emulator $(ps -eo rss,comm | awk '/qemu/ { s += $1 } END { print int(s / 1024) }') MB"; done > "$2/memory.txt") &
mem=$!
node test/app.mjs android "$2"
bad=$?
kill $log $mem 2>/dev/null
echo "least memory left on this machine: $(sort -t' ' -k3n "$2/memory.txt" | head -1)"
[ $bad = 0 ] && exit 0
echo '--- memory of this machine'; tail -40 "$2/memory.txt"
echo '--- the machine itself'; sudo dmesg | grep -iE 'out of memory|oom|killed process|segfault|qemu|trap' | tail -20
timeout 20 adb shell true || echo 'the emulator is gone'
echo '--- the app'; grep -iE 'capacitor|capgo|chromium|AndroidRuntime|lowmemory|ANR in|Fatal signal' "$2/logcat.txt" | tail -150
timeout 20 adb root && sleep 3 && timeout 20 adb shell 'cat /data/anr/anr_* 2>/dev/null | grep -A45 "\"main\" prio" | head -120'
exit 1
