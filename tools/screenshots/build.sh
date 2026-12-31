#!/bin/bash
# Exports the app for the browser from a patched scratch copy (see fake-native.py). ~10 seconds.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../.." && pwd)
WORK=${SHOTS_WORK:-${TMPDIR:-/tmp}/hagobwa-shots}; APP=$WORK/app
mkdir -p "$APP" "$WORK/icons"
[ -d "$APP/node_modules" ] || cp -al "$REPO/mobile/node_modules" "$APP/node_modules" 2>/dev/null || cp -a "$REPO/mobile/node_modules" "$APP/node_modules"
find "$APP" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
tar -C "$REPO/mobile" --exclude=./node_modules --exclude=./.expo --exclude=./dist -cf - . | tar -C "$APP" -xf -
python3 "$HERE/fake-native.py" "$APP"
# SHOTS_BIG=1: as on a phone set to the largest text size (use a separate SHOTS_WORK).
[ -z "$SHOTS_BIG" ] || python3 "$HERE/big-text.py" "$APP"
(cd "$APP" && npx expo export -p web --output-dir "$WORK/web" > "$WORK/export.log" 2>&1) || { tail -20 "$WORK/export.log"; exit 1; }
# Icons of the apps shown as "locked": fetched from the App Store, not kept in the repo.
if [ ! -f "$WORK/icons/Netflix.jpg" ]; then
  curl -s "https://itunes.apple.com/lookup?id=544007664,389801252,1235601864,363590051&country=kr" -o "$WORK/icons/lookup.json"
  python3 - "$WORK/icons" <<'PY'
import json, subprocess, sys
names = {544007664: 'YouTube', 389801252: 'Instagram', 1235601864: 'TikTok', 363590051: 'Netflix'}
for r in json.load(open(sys.argv[1] + '/lookup.json'))['results']:
    subprocess.run(['curl', '-s', r['artworkUrl512'], '-o', f"{sys.argv[1]}/{names[r['trackId']]}.jpg"], check=True)
PY
fi
mkdir -p "$WORK/web/icons" "$WORK/pages"
cp "$WORK"/icons/*.jpg "$WORK/web/icons/"; cp "$HERE/photo.jpg" "$WORK/web/photo.jpg"
cp "$HERE"/*.html "$REPO/mobile/assets/images/shield-zero.png" "$WORK/pages/"
echo "built: $WORK/web"
