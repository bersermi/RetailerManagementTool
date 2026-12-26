#!/usr/bin/env python3
"""Frame the store captures: a ticket's stub with one short line, over the app's real screen.

    python3 store/marcos.py                 every app, every size
    python3 store/marcos.py itacate play    one app, one size

Plan `10.5b-vi-b` (2026-11-30); Wera Tienda's block since card wera-mx/pendientes#22 (2026-12-26), whose
captures are where its two stores' files keep them (`origen`).
Reads marcos.json (the lines, the colours, where each capture starts) and the captures as they
were taken; writes `<carpeta>/marcos/<size>/<same name>`, the files a person uploads. The
captures themselves are never written.

The look is Step 11's: the app's colour, the titles' face (Archivo), a ticket's perforation with
a half-round notch at each edge of the picture, so the store's row of pictures reads as a roll
of tickets, and the tab bar's marker stroke under the words that matter. No phone is drawn.

Before a picture is kept it must hold, or this exits 1: the stub is at most 20% of the height
(Google's limit for a line), the words fit the stub's width and height, and the file has the
exact size, no alpha, and weighs under 8 MB. Needs Google Chrome and `sips` (a Mac).
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
from html import escape

AQUI = pathlib.Path(__file__).resolve().parent
REPO = AQUI.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
LETRA = REPO / "app/src/marca/letras/ArchivoSemiExpanded-ExtraBold.ttf"
FONDO = "#E9E8E3"  # the counter's grey, the ground of every screen
TALON = 0.172  # the stub, of the height
LIMITE = 0.20


def chrome(*args):
    return subprocess.run(
        [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
         "--allow-file-access-from-files", "--force-device-scale-factor=1", *args],
        capture_output=True, text=True, check=True,
    ).stdout


def palabras(linea, trazo):
    """Escape the line; the part between asterisks takes the marker stroke (trazo-pestana.svg)."""
    svg = (
        "data:image/svg+xml,"
        "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 6' preserveAspectRatio='none'%3E"
        "%3Cpath d='M2 4 C10 1.5 22 1.5 38 3' fill='none' stroke='%23" + trazo.lstrip("#") +
        "' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E"
    )
    return re.sub(
        r"\*(.+?)\*",
        lambda m: f'<span class="t" style="background-image:url(&quot;{svg}&quot;)">{m.group(1)}</span>',
        escape(linea, quote=False),
    )


def pagina(app, captura, origen, tam, desde):
    w, h = tam["ancho"], tam["alto"]
    talon = round(h * TALON)
    margen = round(w * 0.06)
    ancho = w - 2 * margen
    escala = ancho / w
    arriba = talon + round(w * 0.034)
    muesca = round(w * 0.026)
    hasta = tam.get("hasta", h)
    lineas = "".join(f"<div>{palabras(l, app['trazo'])}</div>" for l in captura["linea"])
    return f"""<!doctype html><html lang="es"><meta charset="utf-8"><style>
@font-face{{font-family:A;src:url("{LETRA.as_uri()}")}}
html,body{{margin:0;width:{w}px;height:{h}px;overflow:hidden;background:{app['color']}}}
#talon{{position:absolute;left:{margen}px;top:0;width:{ancho}px;height:{talon}px;display:flex;align-items:center}}
#l{{font:{round(w * 0.066)}px/1.2 A;color:#fff;white-space:nowrap}}
.t{{background-repeat:no-repeat;background-size:100% .2em;background-position:0 100%;padding-bottom:.06em}}
#p{{position:absolute;left:{muesca * 2}px;right:{muesca * 2}px;top:{talon - 2}px;height:{max(3, round(w * 0.004))}px;
background:repeating-linear-gradient(90deg,{app['perforacion']} 0 {round(w * 0.0105)}px,transparent 0 {round(w * 0.0185)}px)}}
.m{{position:absolute;top:{talon - muesca}px;width:{muesca * 2}px;height:{muesca * 2}px;border-radius:50%;background:{FONDO}}}
#s{{position:absolute;left:{margen}px;top:{arriba}px;width:{ancho}px;height:{h - arriba}px;overflow:hidden;
background:{FONDO};border-radius:{round(w * 0.008)}px {round(w * 0.008)}px 0 0}}
#r{{position:absolute;left:0;top:0;width:{ancho}px;height:{(hasta - desde) * escala:.2f}px;overflow:hidden}}
#r img{{position:absolute;left:0;top:{-desde * escala:.2f}px;width:{ancho}px;height:{h * escala:.2f}px}}
</style><body><div id="talon"><div id="l">{lineas}</div></div><div id="p"></div>
<div class="m" style="left:{-muesca}px"></div><div class="m" style="right:{-muesca}px"></div>
<div id="s"><div id="r"><img id="i" src="{origen.as_uri()}"></div></div>
<script>document.fonts.load("20px A").then(()=>{{const l=document.getElementById("l").getBoundingClientRect(),
i=document.getElementById("i");document.documentElement.dataset.m=[Math.ceil(l.width),Math.ceil(l.height),
document.fonts.check("20px A")?1:0,i.naturalWidth,i.naturalHeight].join(",")}})</script></body></html>"""


def main():
    datos = json.loads((AQUI / "marcos.json").read_text(encoding="utf-8"))
    quiere = set(sys.argv[1:])
    desconocidos = quiere - set(datos["apps"]) - set(datos["tamanos"])
    if desconocidos:
        sys.exit(f"FAIL: not an app or a size in marcos.json: {', '.join(sorted(desconocidos))}")
    apps = [a for a in datos["apps"] if a in quiere] or list(datos["apps"])
    tamanos = [t for t in datos["tamanos"] if t in quiere] or list(datos["tamanos"])
    hechas, fallas = 0, []
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        for nombre in apps:
            app = datos["apps"][nombre]
            base = AQUI / app["carpeta"]
            for t in tamanos:
                tam = datos["tamanos"][t]
                w, h = tam["ancho"], tam["alto"]
                salida = base / "marcos" / t
                salida.mkdir(parents=True, exist_ok=True)
                for captura in app["capturas"]:
                    origen = (AQUI / app["origen"][t] if "origen" in app
                              else base if t == "play" else base / "app-store" / t) / captura["archivo"]
                    quien = f"{t}/{captura['archivo']}"
                    if not origen.is_file():
                        fallas.append(f"{quien}: no capture at {origen.relative_to(REPO)}")
                        continue
                    desde = captura.get("desde", {}).get(t, tam["desde"])
                    html = tmp / "marco.html"
                    html.write_text(pagina(app, captura, origen, tam, desde), encoding="utf-8")
                    dom = chrome(f"--window-size={w},{h}", "--virtual-time-budget=4000", "--dump-dom", html.as_uri())
                    medida = re.search(r'data-m="(\d+),(\d+),(\d),(\d+),(\d+)"', dom)
                    if not medida:
                        fallas.append(f"{quien}: Chrome measured nothing")
                        continue
                    lw, lh, letra, iw, ih = map(int, medida.groups())
                    talon, ancho = round(h * TALON), w - 2 * round(w * 0.06)
                    mal = []
                    if talon > h * LIMITE:
                        mal.append(f"the stub is {talon / h:.1%} of the height")
                    if lw > ancho or lh > talon:
                        mal.append(f"the line is {lw}x{lh}, the stub {ancho}x{talon}")
                    if not letra:
                        mal.append("Archivo did not load")
                    if (iw, ih) != (w, h):
                        mal.append(f"the capture is {iw}x{ih}, not {w}x{h}")
                    if mal:
                        fallas.append(f"{quien}: " + "; ".join(mal))
                        continue
                    png = tmp / "marco.png"
                    chrome(f"--window-size={w},{h}", "--virtual-time-budget=4000", f"--screenshot={png}", html.as_uri())
                    jpg = salida / captura["archivo"]
                    subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "90", str(png), "--out", str(jpg)],
                                   check=True, capture_output=True)
                    leido = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", "-g", "hasAlpha", str(jpg)],
                                           check=True, capture_output=True, text=True).stdout.split()
                    tiene = (leido[leido.index("pixelWidth:") + 1], leido[leido.index("pixelHeight:") + 1],
                             leido[leido.index("hasAlpha:") + 1])
                    if tiene != (str(w), str(h), "no") or jpg.stat().st_size > 8_000_000:
                        fallas.append(f"{quien}: written as {tiene}, {jpg.stat().st_size} bytes")
                        continue
                    hechas += 1
                    print(f"ok   {quien:48} line {lw:4}x{lh:3} of {ancho}x{talon}, stub {talon / h:.1%}")
    for f in fallas:
        print(f"FAIL {f}")
    print(f"{hechas} framed, {len(fallas)} failed")
    sys.exit(1 if fallas or not hechas else 0)


main()
