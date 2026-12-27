#!/usr/bin/env python3
"""The outlines the ticket's image is drawn with, from Archivo's two cuts in brand/letras.

    python3 -m venv /tmp/v && /tmp/v/bin/pip install fonttools
    /tmp/v/bin/python scripts/letras-del-ticket.py      # writes cocina/src/lib/letrasDelTicket.json

`cocina/src/lib/ticket.ts` draws the picture itself: no phone's build carries a module that turns a screen into one.
"""
import json
import pathlib

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CORTES = {"texto": "ArchivoCondensed-Bold.ttf", "titulo": "ArchivoSemiExpanded-ExtraBold.ttf"}
LETRAS = [chr(n) for n in [*range(0x20, 0x7F), *range(0xC0, 0x100)]] + list("¡¿°ºª«»·½¼¾×€−–—‘’“”…•")
EM = 300  # units of the em in the file
PASOS = 2  # straight pieces for each curve


class Contornos(BasePen):
    def __init__(self, gs, escala):
        super().__init__(gs)
        self.escala, self.todos = escala, []

    def _pon(self, p):
        q = (round(p[0] * self.escala), round(p[1] * self.escala))
        if not self.todos[-1] or self.todos[-1][-1] != q:
            self.todos[-1].append(q)

    def _moveTo(self, p):
        self.todos.append([])
        self._pon(p)

    def _lineTo(self, p):
        self._pon(p)

    def _qCurveToOne(self, c, p):
        a = self._getCurrentPoint()
        for i in range(1, PASOS + 1):
            t = i / PASOS
            self._pon(tuple((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * p[k] for k in (0, 1)))


def contorno(t):
    """Where it starts, then each step from the last point."""
    return " ".join(f"{x - a} {y - b}" for (a, b), (x, y) in zip([(0, 0), *t], t))


sale = {"em": EM}
for corte, archivo in CORTES.items():
    f = TTFont(RAIZ / "brand/letras" / archivo)
    escala = EM / f["head"].unitsPerEm
    cmap, gs = f.getBestCmap(), f.getGlyphSet()
    letras = {}
    for c in LETRAS:
        if ord(c) not in cmap:
            continue
        pen = Contornos(gs, escala)
        gs[cmap[ord(c)]].draw(pen)
        letras[c] = [round(gs[cmap[ord(c)]].width * escala), "|".join(contorno(t) for t in pen.todos)]
    sale[corte] = letras
(RAIZ / "cocina/src/lib/letrasDelTicket.json").write_text(json.dumps(sale, ensure_ascii=False, separators=(",", ":")) + "\n")
