#!/usr/bin/env bash
# ============================================================================
# DRAW THE TWO NEW APPS' PLAY PICTURES, AND WERA COCINA'S OWN. Plan tasks `10.2b`
# and `10.4d-ii`. Run by hand, on this Mac:
#
#   bash store/cocina-itacate/render.sh
#
# Writes, beside this script, for Wera Cocina and Itacate: the 512 px listing icon
# and the 1024 × 500 feature graphic: Wera's mark (`brand/wera-mark.svg`) on each
# app's own ground — green `#1C6B4B` for Cocina, blue `#24476B` for Itacate, the
# colours its Android icon already carries (`10.2a`). Wera Cocina's is RULED (the
# owner, 2026-11-02: the cream cow on its green, on both platforms); Itacate's is
# still provisional, its owner's call before production.
#
# And into `cocina/assets/images/`, the two pictures Wera Cocina's builds carry
# (`10.4d-ii`): `icon.png`, the listing icon's drawing at 1024 with no alpha channel
# (App Store Connect refuses an icon with one) — the iPhone's icon, and the old
# Android phones' (Expo draws Android's pre-8 launcher icon from the same field);
# and `splash-icon.png`, the cow in Cocina's green on nothing, as the app opens —
# its cream is `cocina/app.json`'s `backgroundColor`, the app's own `fondo` (the
# owner's ruling of the same evening). `cocina/test/icon.test.ts` holds both.
#
# ⚠️ THOSE TWO ARE PART OF THE NATIVE BUILD. Re-drawing either moves Wera Cocina's
# runtime on both platforms: no update reaches a phone until it installs a new build.
#
# The screenshots are not drawn here: they are the apps themselves, taken on the
# Android emulator from a `preview` build (`store/cocina-itacate.md`).
#
# Needs Google Chrome (it draws the SVG). Wera's own pictures are
# `brand/render-icons.sh` and `store/google-play/grafico.html`; this touches neither.
#
# AND, ON ITS OWN, ITACATE'S IPHONE ICON (`10.5-iv-b-i`, the owner's ruling of 2026-11-05 — the
# family-shell page's call 6: the cow on Itacate's blue, on both phones, in its first iPhone build):
#
#   bash store/cocina-itacate/render.sh itacate-icono
#
# writes `itacate/assets/images/icon.png` — the 512 listing icon's drawing at 1024, no alpha
# channel — and NOTHING ELSE. It is `ios.icon` alone in `itacate/app.json`: Android 8 and later
# already draw the cow on the blue (the adaptive icon), and the top-level `icon` — Android's
# pre-8 launcher icon — stays Wera's, so Itacate's Android runtime does not move. ⚠️ Native on
# the iPhone: re-drawing it moves Itacate's iPhone runtime.
#
# AND, ON ITS OWN, THE NEIGHBOURS' LAUNCH SCREEN (the owner's word of 2026-12-07: *"the cow is
# orange, not blue"*) — until it, every build of the neighbours' app drew Wera Tienda's rust cow as it
# opened (`../app/assets/images/splash-icon.png`):
#
#   bash store/cocina-itacate/render.sh itacate-splash
#
# writes `itacate/assets/images/splash-icon.png` — the cow in the neighbours' blue on nothing, from the
# same view box as Wera Cocina's — and NOTHING ELSE. ⚠️ Native on both phones: re-drawing it moves
# the neighbours' runtime, and its opening's first colour (`itacate/src/theme/apertura.ts`,
# `VACA_DEL_SPLASH`) changes in the same commit — `itacate/test/primera.test.ts` reads it off this file.
#
# AND, ON ITS OWN, THE NINE TRADES' FLAT DRAWINGS (`10.5-ii`) — since `11.10-ii` only the
# neighbours' map pins draw them (a cover or a dish without a photo wears `brand/dibujos/`'s
# line drawing instead, and at 20 points a line is a smudge):
#
#   bash store/cocina-itacate/render.sh giros
#
# draws each `<symbol>` of `brand/giros.svg` white on nothing, 512 px square, into
# `itacate/src/marca/giros/<name>.png` (no app has SVG), and NOTHING ELSE: run with no
# argument this script re-draws the icon and the launch screen too, which are part of
# the native build. The drawings are JavaScript assets and move no runtime.
#
# AND, ON ITS OWN, THE FOUR LISTING PICTURES (`13.3`, the owner's naming ruling of 2026-11-22 —
# Itacate becomes Wera, so its feature graphic says *Wera*):
#
#   bash store/cocina-itacate/render.sh listado
#
# draws the two 512 px listing icons and the two feature graphics beside this script, and NOTHING
# ELSE — no app's icon or launch screen, so no runtime moves. The folder and the file names keep
# *itacate* (the plan's Step 13: no id or path changes).
#
# AND, ON THEIR OWN, THE TWO FEATURE GRAPHICS (`10.5b-vi-b`, 2026-11-30 — Step 11's look, for the public listings):
#
#   bash store/cocina-itacate/render.sh graficos
#
# The framed screenshots are `store/marcos.py`'s, from the captures beside this script.
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")"
REPO="$(cd ../.. && pwd)"

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[[ -x "$CHROME" ]] || { echo "FAIL: Google Chrome is not at $CHROME"; exit 1; }
CREAM="#FFF8EC"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

INNER="$(python3 - "$REPO/brand/wera-mark.svg" <<'PY'
import sys
s = open(sys.argv[1], encoding='utf-8').read()
print(s[s.index('<defs>'):s.rindex('</svg>')])
PY
)"

shoot() {   # shoot <html file> <png out> <width> <height>
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --window-size="$3,$4" \
    --screenshot="$2" "file://$1" >/dev/null 2>&1
  [[ -s "$2" ]] || { echo "FAIL: Chrome drew nothing for $2"; exit 1; }
}

icon() {    # icon <app> <ground>
  cat > "$WORK/$1-icon.html" <<HTML
<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:512px;height:512px;overflow:hidden;background:$2}svg{display:block;width:512px;height:512px;color:$CREAM}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -70 652 652">$INNER</svg>
HTML
  shoot "$WORK/$1-icon.html" "$1-icono-512.png" 512 512
}

graphic() { # graphic <app> <ground> <pale ink> <name> <line 1> <line 2> <six of brand/dibujos/, three a side>
  # `10.5b-vi-b` (2026-11-30), in Step 11's look: a white ticket on the app's colour, its line in Archivo, the
  # app's name and the card's cow stamp on its stub, and six drawings at the edges. Everything that must be
  # read is inside x 154-870, y 76-424: Play's cut-off zones are 15% at each edge (Play Console Help 9866151
  # and its diagram, read 2026-11-30). No price, no *Versión de prueba*, no phone, and a small cow: Play asks
  # for no branding like the icon's. `sips` through BMP drops the alpha channel Play refuses. The line is 58 px
  # unless it is wider than the ticket's margins (44 px each side, 612 px between): then it shrinks until it fits
  # (2026-12-02: *Los mejores sabores* was 16 px past the ticket and outside the safe area at 58).
  python3 - "$REPO" "$WORK/$1-grafico.html" "${@:2}" <<'PAGE'
import base64, pathlib, sys
from html import escape
repo, out, ground, pale, name, l1, l2 = sys.argv[1:8]
repo = pathlib.Path(repo)
def uri(p): return (repo / p).as_uri()
spots = [(26, 34, -8), (-22, 196, 6), (30, 356, -5), (890, 34, 7), (938, 196, -6), (886, 356, 5)]
sello = "data:image/png;base64," + base64.b64encode((repo / "brand/mostrador/png/sello-vaca@3x.png").read_bytes()).decode()
def drawing(name):  # inlined, its ink the pale one: Chrome will not mask with a file:// picture
    svg = (repo / "brand/dibujos" / (name + ".svg")).read_text(encoding="utf-8")
    return svg[svg.index("<svg"):].replace("#000", pale)
draw = "".join(f'<i style="left:{x}px;top:{y}px;transform:rotate({r}deg)">{drawing(d)}</i>'
               for d, (x, y, r) in zip(sys.argv[8:], spots))
pathlib.Path(out).write_text(f"""<!doctype html><html lang="es"><meta charset="utf-8"><style>
@font-face{{font-family:A;src:url("{uri('app/src/marca/letras/ArchivoSemiExpanded-ExtraBold.ttf')}")}}
html,body{{margin:0;width:1024px;height:500px;overflow:hidden;background:{ground}}}
i{{position:absolute;width:108px;height:108px;opacity:.5}} i svg{{width:100%;height:100%;color:{pale}}}
#b{{position:absolute;left:162px;top:88px;width:700px;height:324px;background:#fff}}
.m{{position:absolute;top:200px;width:32px;height:32px;border-radius:50%;background:{ground}}}
#l{{position:absolute;left:44px;top:0;height:216px;display:flex;flex-direction:column;justify-content:center;
font:58px/1.16 A;color:#1D2230;white-space:nowrap}}
#p{{position:absolute;left:30px;right:30px;top:214px;height:4px;background:repeating-linear-gradient(90deg,#C4C2BA 0 11px,transparent 0 19px)}}
#n{{position:absolute;left:44px;top:216px;height:108px;display:flex;align-items:center;font:38px/1 A;color:{ground}}}
#v{{position:absolute;right:40px;top:226px;width:88px;height:88px;background:{ground};transform:rotate(-6deg);
-webkit-mask:url({sello}) center/100% 100% no-repeat}}
</style><body>{draw}<div id="b"><div class="m" style="left:-16px"></div><div class="m" style="right:-16px"></div>
<div id="l"><div>{escape(l1)}</div><div>{escape(l2)}</div></div><div id="p"></div>
<div id="n">{escape(name)}</div><div id="v"></div></div>
<script>document.fonts.load("58px A").then(()=>{{const l=document.getElementById("l");let s=58;
while(l.offsetWidth>612&&s>40){{s--;l.style.fontSize=s+"px";}}}})</script></body></html>""", encoding="utf-8")
PAGE
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
    --virtual-time-budget=4000 --window-size=1024,500 --screenshot="$WORK/$1-grafico.png" \
    "file://$WORK/$1-grafico.html" >/dev/null 2>&1
  [[ -s "$WORK/$1-grafico.png" ]] || { echo "FAIL: Chrome drew nothing for $1's feature graphic"; exit 1; }
  sips -s format bmp "$WORK/$1-grafico.png" --out "$WORK/$1-grafico.bmp" >/dev/null
  sips -s format png "$WORK/$1-grafico.bmp" --out "$1-grafico-1024x500.png" >/dev/null
  [[ "$(sips -g hasAlpha "$1-grafico-1024x500.png" | tail -1 | awk '{print $2}')" == "no" ]] \
    || { echo "FAIL: $1-grafico-1024x500.png has an alpha channel; Play refuses it"; exit 1; }
}

graphics() {
  graphic cocina  "#1C6B4B" "#8DBDA4" "Wera Cocina" "Vende hasta" "el último plato" cazuela taco pollo concha elote taza
  graphic itacate "#24476B" "#8EA8C4" "Wera" "Los mejores sabores" "de cada colonia" taco plato taza mapa cazuela bolsa
}

appicon() { # appicon <folder> <ground> — the icon of `brand/render-icons.sh`, at 1024, with no alpha channel
  mkdir -p "$1"
  cat > "$WORK/app-icon.html" <<HTML
<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:1024px;height:1024px;overflow:hidden;background:$2}svg{display:block;width:1024px;height:1024px;color:$CREAM}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -70 652 652">$INNER</svg>
HTML
  shoot "$WORK/app-icon.html" "$WORK/app-icon.png" 1024 1024
  # through a format with no alpha channel, as Wera's icon goes
  sips -s format bmp "$WORK/app-icon.png" --out "$WORK/app-icon.bmp" >/dev/null
  sips -s format png "$WORK/app-icon.bmp" --out "$1/icon.png" >/dev/null
  [[ "$(sips -g hasAlpha "$1/icon.png" | tail -1 | awk '{print $2}')" == "no" ]] \
    || { echo "FAIL: $1/icon.png has an alpha channel; App Store Connect will refuse it"; exit 1; }
}

appsplash() { # appsplash <folder> <colour> — the launch screen's cow, in the app's colour on nothing
  cat > "$WORK/app-splash.html" <<HTML
<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:600px;height:574px;overflow:hidden;background:transparent}svg{display:block;width:600px;height:574px;color:$2}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 40 452 432">$INNER</svg>
HTML
  shoot "$WORK/app-splash.html" "$1/splash-icon.png" 600 574
}

apppictures() { # apppictures <folder> <ground> — the icon above, and the launch screen's cow
  appicon "$1" "$2"
  appsplash "$1" "$2"
}

giros() { # each symbol of brand/giros.svg, white on nothing, 512 px, into itacate/src/marca/giros/ (the map's pins)
  local out="$REPO/itacate/src/marca/giros" id
  mkdir -p "$out"
  python3 - "$REPO/brand/giros.svg" "$WORK" > "$WORK/giros.txt" <<'PY'
import re, sys
svg, work = sys.argv[1], sys.argv[2]
text = open(svg, encoding="utf-8").read()
for name, inner in re.findall(r"<symbol id=\"([a-z]+)\" viewBox=\"0 0 64 64\">(.*?)</symbol>", text, re.S):
    page = ("<!doctype html><meta charset=\"utf-8\"><style>html,body{margin:0;width:512px;height:512px;"
            "overflow:hidden;background:transparent}svg{display:block;width:512px;height:512px;color:#FFFFFF}</style>"
            "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\">" + inner + "</svg>")
    open(work + "/giro-" + name + ".html", "w", encoding="utf-8").write(page)
    print(name)
PY
  [[ -s "$WORK/giros.txt" ]] || { echo "FAIL: no <symbol> found in brand/giros.svg"; exit 1; }
  while read -r id; do
    shoot "$WORK/giro-$id.html" "$out/$id.png" 512 512
    printf '  %-36s %s\n' "itacate/src/marca/giros/$id.png" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$out/$id.png" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
  done < "$WORK/giros.txt"
}

if [[ "${1:-}" == "giros" ]]; then
  giros
  exit 0
fi

if [[ "${1:-}" == "listado" ]]; then
  icon    cocina  "#1C6B4B"
  icon    itacate "#24476B"
  graphics
  for f in cocina-icono-512.png itacate-icono-512.png cocina-grafico-1024x500.png itacate-grafico-1024x500.png; do
    printf '  %-36s %s\n' "$f" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$f" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
  done
  exit 0
fi

if [[ "${1:-}" == "graficos" ]]; then
  graphics
  for f in cocina-grafico-1024x500.png itacate-grafico-1024x500.png; do
    printf '  %-36s %s\n' "$f" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$f" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
  done
  exit 0
fi

if [[ "${1:-}" == "itacate-splash" ]]; then
  appsplash "$REPO/itacate/assets/images" "#24476B"
  printf '  %-36s %s\n' "itacate/assets/images/splash-icon.png" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$REPO/itacate/assets/images/splash-icon.png" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
  exit 0
fi

if [[ "${1:-}" == "itacate-icono" ]]; then
  appicon "$REPO/itacate/assets/images" "#24476B"
  printf '  %-36s %s\n' "itacate/assets/images/icon.png" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$REPO/itacate/assets/images/icon.png" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
  exit 0
fi

icon    cocina  "#1C6B4B"
icon    itacate "#24476B"
graphics
apppictures "$REPO/cocina/assets/images" "#1C6B4B"

for f in cocina-icono-512.png itacate-icono-512.png cocina-grafico-1024x500.png itacate-grafico-1024x500.png \
         "$REPO/cocina/assets/images/icon.png" "$REPO/cocina/assets/images/splash-icon.png"; do
  printf '  %-36s %s\n' "${f#"$REPO"/}" "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$f" | tail -3 | awk '{print $2}' | tr '\n' ' ')"
done
