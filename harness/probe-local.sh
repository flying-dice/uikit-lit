#!/bin/bash
# Local mirror of .github/workflows/probe.yml, minutes per round instead of ~20 on CI.
#   harness/probe-local.sh <out-dir> [probe|web|all]   (default: all)
# probe: build the app, run it on probe-pad / probe-phone (newest installed iOS 18.x runtime) in parallel
# web:   capture in WebKit + Chrome, compare both, write <out>/fidelity.json
# Needs Xcode, xcodegen and an iOS 18.x simulator runtime (`xcrun simctl runtime add <dmg>`). The probe built with
# Xcode 27.2 and run on an iOS 18.2 runtime produced dumps and snapshots identical to CI's (Xcode 16.4, iOS 18.6),
# apart from systemVersion.
# Generated tokens stay CI's: regenerate from probe-results, not from a local run.
set -uo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
[ -n "${1:-}" ] || { echo "usage: probe-local.sh <out-dir> [probe|web|all]"; exit 2; }
OUT=$(mkdir -p "$1" && cd "$1" && pwd)
MODE=${2:-all}
APP=$ROOT/probe/build/Debug-iphonesimulator/UIKitProbe.app

if [ "$MODE" = probe ] || [ "$MODE" = all ]; then
  (cd "$ROOT/probe" && xcodegen generate >/dev/null && \
   xcodebuild -project UIKitProbe.xcodeproj -target UIKitProbe -sdk iphonesimulator -arch arm64 \
     -configuration Debug SYMROOT="$PWD/build" CODE_SIGNING_ALLOWED=NO build > "$OUT/build.log" 2>&1) \
    || { grep -E "error:" "$OUT/build.log" | head -20; echo "BUILD FAILED"; exit 1; }
  SIMS=$(python3 "$(dirname "$0")/probe-sims.py") || { echo "$SIMS"; exit 1; }
  eval "$SIMS"
  echo "runtime iOS $RUNTIME_VERSION  pad=$PAD phone=$PHONE"
  echo "$RUNTIME_VERSION" > "$OUT/RUNTIME_VERSION"
  run() {
    local udid=$1 idiom=$2
    xcrun simctl boot "$udid" 2>/dev/null; xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 2>/dev/null
    xcrun simctl install "$udid" "$APP"
    rm -rf "$OUT/$idiom"; mkdir -p "$OUT/$idiom"
    SIMCTL_CHILD_PROBE_OUT="$OUT/$idiom" xcrun simctl launch --console-pty --terminate-running-process "$udid" dev.flyingdice.UIKitProbe > "$OUT/$idiom/console.log" 2>&1
    xcrun simctl shutdown "$udid" 2>/dev/null
    echo "[$idiom] done: $(ls "$OUT/$idiom" | wc -l | tr -d ' ') files, dump.json $( [ -f "$OUT/$idiom/dump.json" ] && echo ok || echo MISSING)"
  }
  run "$PAD" pad & run "$PHONE" phone & wait
fi

if [ "$MODE" = web ] || [ "$MODE" = all ]; then
  cd "$ROOT"
  npx tsx harness/capture-web.ts --out "$OUT/web" > "$OUT/web-capture.log" 2>&1
  npx tsx harness/capture-web.ts --browser chromium --out "$OUT/web-chromium" > "$OUT/web-chromium-capture.log" 2>&1
  npx tsx harness/compare.ts --uikit "$OUT" --web "$OUT/web" --report "$OUT/report" > "$OUT/compare.log" 2>&1
  npx tsx harness/compare.ts --uikit "$OUT" --web "$OUT/web-chromium" --report "$OUT/report-chromium" > "$OUT/compare-chromium.log" 2>&1
  npx tsx harness/fidelity-summary.ts "$OUT" "$OUT/fidelity.json" > /dev/null
  node -e '
    const f = require(process.argv[1]);
    for (const idiom of ["pad", "phone"]) {
      const rows = Object.values(f[idiom] ?? {}).map((r) => r.light).filter((v) => v != null).sort((a, b) => a - b);
      if (!rows.length) continue;
      const med = rows[Math.floor(rows.length / 2)];
      console.log(`${idiom}: median ${med}%, ${rows.filter((v) => v <= 1).length}/${rows.length} <= 1%, worst ${rows.at(-1)}%`);
    }' "$OUT/fidelity.json"
fi
