#!/bin/bash
# Screenshot each mockup page with headless Chrome so Claude can review them.
# Writes mockups/shots/*.png and mockups/shots/console.log (browser console messages and errors).
# Usage: bash mockups/screenshot.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/shots"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROFILE="$(mktemp -d)"
mkdir -p "$OUT"
: >> "$OUT/console.log"

ONLY=" $* "   # optional: names of shots to take, e.g. `bash screenshot.sh search-mobile flows`

shot() {  # name, page-with-query, width, height
  local name="$1" page="$2" w="$3" h="$4"
  if [ "$ONLY" != "  " ] && [[ "$ONLY" != *" $name "* ]]; then return; fi
  if [ "$w" -lt 500 ]; then
    # Desktop Chrome won't make a window narrower than about 500 px, so frame the page instead.
    printf '<!doctype html><body style="margin:0"><iframe src="%s" style="border:0;width:%spx;height:%spx"></iframe>' \
      "$page" "$w" "$h" > "$HERE/.frame-$name.html"
    page=".frame-$name.html"
  fi
  echo "== $name ($page)" >> "$OUT/console.log"
  "$CHROME" --headless=new --disable-gpu --no-first-run --hide-scrollbars \
    --user-data-dir="$PROFILE" --window-size="$w,$h" --virtual-time-budget=10000 \
    --enable-logging=stderr --v=0 \
    --screenshot="$OUT/$name.png" "file://$HERE/$page" 2>&1 \
    | grep -E "CONSOLE|Uncaught|ERROR:.*(js|script)" >> "$OUT/console.log"
  echo "saved $OUT/$name.png"
}

shot search        "index.html"                                1440 2000
shot search-water  "index.html?topic=Water&method=Hydro%20Analysis" 1440 1400
shot search-map    "index.html?view=map&topic=Health"          1440 1500
shot search-mobile "index.html"                                390  1600
shot map-boston    "map.html#boston"                           1440 1000
shot trends-methods "trends.html#methods"                      1440 1400
shot poster        "poster.html"                               1440 1700
shot map           "map.html"                                  1440 1000
shot trends        "trends.html"                               1440 2000
shot flows         "flows.html"                                1440 1350
shot matrix        "matrix.html"                               1440 1250
shot lab           "lab.html"                                  1440 1300

rm -rf "$PROFILE"
rm -f "$HERE"/.frame-*.html
echo "Done. Console messages: $OUT/console.log"
