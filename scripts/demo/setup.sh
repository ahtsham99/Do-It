#!/bin/bash
# TEST BUILD ONLY: puts this branch's JavaScript into the last simulator build and starts it on an iPhone simulator.
set -e
cd "$(dirname "$0")/../.."
W=~/w; mkdir -p $W/out
SIM=$(xcrun simctl list devices available | grep -E "${DEVICE:-iPhone 18 Pro Max} \(" | head -1 | grep -oE '[0-9A-F-]{36}')
echo "$SIM" > $W/sim
xcrun simctl boot "$SIM" 2>/dev/null || true
(cd $W && [ -d DoIt.app ] || curl -fsSL "$APP_URL" | tar xz -C $W) &
(npm ci --no-audit --no-fund --loglevel=error > $W/npm.log 2>&1; echo "npm $?") &
wait
npx expo export:embed --platform ios --dev false --entry-file node_modules/expo-router/entry.js --bundle-output $W/js/main.jsbundle --assets-dest $W/js --bytecode true --minify false > $W/bundle.log 2>&1 || mkdir -p $W/js
[ -f $W/js/main.jsbundle ] || npx expo export:embed --platform ios --dev false --entry-file node_modules/expo-router/entry.js --bundle-output $W/js/main.jsbundle --assets-dest $W/js --bytecode true --minify false >> $W/bundle.log 2>&1
tail -2 $W/bundle.log
rsync -a $W/js/ $W/DoIt.app/
codesign --force --sign - --preserve-metadata=entitlements $W/DoIt.app 2>&1 | tail -1 || true
xcrun simctl bootstatus "$SIM" -b > /dev/null
xcrun simctl install "$SIM" $W/DoIt.app
applesimutils --byId "$SIM" --bundle app.doit.planner --setPermissions notifications=YES || true
echo READY
