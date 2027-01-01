#!/bin/sh
# Web files and updates for test/app.mjs. Run in app/, before `bunx --bun cap sync` with the same APP_TEST and APP_KEY.
set -e
export APP_TEST=http://127.0.0.1:8123 APP_FEED=http://127.0.0.1:8123/latest.json
rm -rf test/updates test/keys && mkdir -p test/updates test/keys/other
bun tools/keys.mjs test/keys && bun tools/keys.mjs test/keys/other
make() { (cd .. && APP_VERSION=$1 APP_OUT=app/test/updates/www-$1 bun build.mjs --app >/dev/null); }
pack() { bun tools/pack.mjs "test/updates/www-$1" "test/updates/$2" "$1" "$3/update-private.pem"; }
make 0.1.1 && pack 0.1.1 good test/keys
make 0.1.2 && { echo "throw new Error('0.1.2')" | cat - test/updates/www-0.1.2/hall.js > test/updates/h.js; mv test/updates/h.js test/updates/www-0.1.2/hall.js; } && pack 0.1.2 broken test/keys
# Sixteen bytes, as a single one is now and then the same as before, and then nothing has changed.
make 0.1.3 && pack 0.1.3 changed test/keys && printf 'xxxxxxxxxxxxxxxx' | dd of=test/updates/changed/0.1.3.bin bs=1 seek=5000 conv=notrunc 2>/dev/null
make 0.1.4 && pack 0.1.4 stranger test/keys/other
make 0.1.5 && pack 0.1.5 shell test/keys && sed -i.bak 's/"shell": [0-9]*/"shell": 99/' test/updates/shell/latest.json
(cd .. && APP_VERSION=0.1.0 bun build.mjs --app)
