#!/usr/bin/env bash
# ============================================================================
# WHAT THE MONTH'S STATEMENT CARRIES INSIDE IT (card wera-mx/pendientes#90): the two
# Archivo cuts, the seven trades' drawings and the cow, as strings in one module.
#
#   bash brand/render-estado.sh
#
# Reads    brand/letras/*.ttf · brand/giros/*.svg · brand/wera-mark.svg
# Writes   app/src/export/estadoMarca.ts
#
# ⚠️ STRINGS AND NOT FILES, because the page is printed by a web view that may load
# nothing: no address, no asset path that differs between Android, iPhone and browser.
# ⚠️ THE FONTS ARE CUT TO LATIN AND THE FIGURES SET IN COLUMNS (`tnum`), as WOFF2.
# Archivo's licence (OFL 1.1, `brand/letras/OFL-Archivo.txt`) allows it and names no
# reserved font name.
#
# Run by hand, like the other render scripts; `app/test/estado.test.ts` holds the
# drawings to their sources. Needs Python with fonttools and brotli.
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."
"${PYTHON:-python3}" - <<'PY'
import base64, io, re
from fontTools import subset
from fontTools.ttLib import TTFont

def letra(name):
    font = TTFont(f'brand/letras/{name}.ttf', recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ['kern', 'mark', 'ccmp', 'tnum']
    options.flavor = 'woff2'
    cut = subset.Subsetter(options)
    cut.populate(unicodes=[*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2212])
    cut.subset(font)
    out = io.BytesIO()
    font.flavor = 'woff2'
    font.save(out)
    return base64.b64encode(out.getvalue()).decode()

def dibujo(path):
    text = open(path, encoding='utf-8').read()
    text = re.sub(r'<!--.*?-->|<title.*?</title>', '', text, flags=re.S)
    text = re.sub(r'\s*(role|aria-labelledby)="[^"]*"', '', text)
    # The page's palette gives the ink, so a drawing carries no colour of its own.
    text = text.replace('#A9501C', 'currentColor').replace('#fff', 'white').replace('#000', 'black')
    assert '#' not in text.replace('url(#', ''), path
    return re.sub(r'>\s+<', '><', text).strip()

giros = ['polleria', 'carniceria', 'verduleria', 'fruteria', 'abarrotes', 'cremeria', 'materias']
out = [
    '// ' + '=' * 76,
    '// WHAT THE MONTH\'S STATEMENT CARRIES INSIDE IT: letters and drawings, as strings.',
    '// ⚠️ WRITTEN BY `brand/render-estado.sh` — never by hand. Why they are strings: there.',
    '// ' + '=' * 76,
    "import type { Emblema } from '@/api/emblema';",
    '',
    f"export const LETRA_TITULO = '{letra('ArchivoSemiExpanded-ExtraBold')}';",
    f"export const LETRA_CIFRA = '{letra('ArchivoCondensed-Bold')}';",
    f"export const VACA = '{dibujo('brand/wera-mark.svg')}';",
    'export const GIRO_SVG: Readonly<Record<Emblema, string>> = {',
    *[f"  {g}: '{dibujo(f'brand/giros/{g}.svg')}'," for g in giros],
    '};',
    '',
]
assert not any("'" in dibujo(f'brand/giros/{g}.svg') for g in giros)
open('app/src/export/estadoMarca.ts', 'w', encoding='utf-8').write('\n'.join(out))
PY
echo "wrote app/src/export/estadoMarca.ts ($(wc -c < app/src/export/estadoMarca.ts) bytes)"
