import { MARGEN_QR, matrizQR, tramosQR } from '@/lib/qr';
import { enFrase } from '@/lib/tarjeta';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';

// ============================================================================
// THE COUNTER POSTER — HER KITCHEN'S OWN, PRINTED OR SHARED AS A PDF (G35: *"minimize the exposure of
// Wera and maximize the Cocina identity, we should show ourselves as enablers rather than providers"*;
// the family-shell page's `cCartel`). Plan task `10.9e-ii`.
//
// ⚠️ ITS QR IS HER KITCHEN'S ADDRESS, NEVER *SELLAR*'S CODE: `https://tu-wera.com/cocina/?k=<her id>&n=<her
// name>` (`10.9c`'s ruling, binding every poster printed — `direccionDeCocina`, held to Itacate's reading
// of it, `itacate/src/lib/enlaces.ts`): with Itacate it opens her page, without it the site's page with the
// stores. A code that changes every minute cannot be printed.
// ⚠️ WHAT IT SAYS: her circle (her logo, else her initials) on her colour, her name large, *Junta 8 sellos y
// llévate una comida corrida* while her card is open (else *Mira lo que hay hoy*), the QR, *Escanéalo con
// tu cámara*, her address, and *en Itacate* small. The word *Wera* nowhere. ⚠️ `10.9m`: her condition, when she has
// one, is one small grey line under the offer (`.cond`) — never a colour, a tag or a box; with none, the page as before.
// ⚠️ HTML FOR `expo-print` (a WebView), SO THE QR IS SVG `<rect>`s — one per dark run of a row, the same grid
// `@/ui/CodigoQR` draws (`@/lib/qr`) — and nothing is fetched: the logo arrives as a data URI or not at all.
// ⚠️ TWO MORE SHEETS FROM THE SAME DESIGN (`I3-d`, card wera-mx/pendientes#77): `mesaHtml`, two table cards that fold into
// a tent, and `calcomaniaHtml`, six stickers. The same circle, colour, words and QR (`partes`), never another promise; her
// address stays on the poster alone, since whoever reads these is already there. All three are letter size, what a Mexican print shop has
// (his yes of 2026-12-26; the poster was A4 before): `CARTA`, 279 mm of its 279.4 so a rounded millimetre is never a second page.
// Pure: `test/tarjetaCocina.test.ts` reads the rectangles back into the grid, has a real reader decode them, and
// checks every word. ⚠️ `11.7-ii`: ITS TWO INKS ARE THE PALETTE'S `tinta` AND `tintaApagada` (direction A),
// read from `@/theme/palette`, never written here — the page is white paper, so both clear 4.5:1 on it.
// ============================================================================

/** The site's host and the kitchens' path — Itacate's `SITIO` and `RUTA_DE_COCINA`, held to them by the suite. */
export const SITIO = 'tu-wera.com';
export const RUTA_DE_COCINA = '/cocina/';

/** The site's page reads at most 60 characters of the name (`site/cocina/index.html`). */
export const NOMBRE_EN_ENLACE = 60;

/** Her kitchen's address on tu-wera.com — what the poster's QR holds. */
export function direccionDeCocina(id: string, nombre: string): string {
  return `https://${SITIO}${RUTA_DE_COCINA}?k=${encodeURIComponent(id)}&n=${encodeURIComponent(nombre.trim().slice(0, NOMBRE_EN_ENLACE))}`;
}

/** Text written into HTML, never markup. */
export function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The QR as SVG: the grid with its quiet zone, one `<rect>` per dark run. */
export function qrSvg(texto: string, lado: number): string {
  const matriz = matrizQR(texto);
  const n = matriz.length + MARGEN_QR * 2;
  const rects = tramosQR(matriz)
    .flatMap((tramos, fila) =>
      tramos.map((t) => `<rect x="${t.desde + MARGEN_QR}" y="${fila + MARGEN_QR}" width="${t.largo}" height="1"/>`),
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${lado}" height="${lado}" shape-rendering="crispEdges">` +
    `<rect width="${n}" height="${n}" fill="#fff"/><g fill="#000">${rects}</g></svg>`
  );
}

export interface DatosDelCartel {
  readonly id: string;
  readonly nombre: string;
  readonly iniciales: string;
  /** Her colour's hue, `#RRGGBB`. */
  readonly color: string;
  /** Her logo as a data URI, or `null` — her initials then. */
  readonly logo: string | null;
  /** Her street and colonia, or `null`. */
  readonly direccion: string | null;
  /** Her card's terms while it is open, else `null` — with her condition since `10.9m` (`null` for none). */
  readonly tarjeta: { readonly sellos: number; readonly premio: string; readonly condicion: string | null } | null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const DATA_URI = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** What the three sheets share: her colour checked, her circle, what is offered, and its condition. */
function partes(d: DatosDelCartel): { color: string; circulo: string; titulo: string; cond: string } {
  const color = HEX.test(d.color) ? d.color : '#1C6B4B';
  const circulo =
    d.logo !== null && DATA_URI.test(d.logo)
      ? `<img class="logo" src="${d.logo}" alt=""/>`
      : `<div class="logo ini">${escapar(d.iniciales)}</div>`;
  const titulo = d.tarjeta === null ? ES.cartel.miraHoy : ES.cartel.junta(d.tarjeta.sellos, enFrase(d.tarjeta.premio));
  const cond = d.tarjeta === null || d.tarjeta.condicion === null ? '' : `<div class="cond">${escapar(d.tarjeta.condicion)}</div>`;
  return { color, circulo, titulo, cond };
}

/**
 * ⚠️ WITHOUT IT AN iPHONE PRINTS NO BACKGROUND: her band, her circle and the white initials on it go, on paper and in the
 * PDF. Seen on the simulator on 2026-12-26; a browser on a Mac prints them either way, so only the phone's own PDF says.
 */
const CON_COLOR = '-webkit-print-color-adjust: exact; print-color-adjust: exact;';

/** A letter page, in CSS: 8.5 × 11 in. */
const CARTA = 'width: 215.9mm; height: 279mm;';

/** Past this many letters her name is written smaller on the poster, so the page stays one. */
const NOMBRE_LARGO = 36;

/** The poster's HTML, one letter page. */
export function cartelHtml(d: DatosDelCartel): string {
  const { color, circulo, titulo, cond } = partes(d);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"/><title>${escapar(`${ES.cartel.archivo} · ${d.nombre}`)}</title>
<style>
@page { size: letter; margin: 0; }
* { box-sizing: border-box; ${CON_COLOR} }
html, body { margin: 0; padding: 0; font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: ${PALETTE.tinta}; }
.hoja { ${CARTA} display: flex; flex-direction: column; }
.banda { background: ${color}; height: 70mm; flex: none; display: flex; align-items: center; justify-content: center; }
.logo { width: 48mm; height: 48mm; border-radius: 50%; border: 2mm solid rgba(255,255,255,.7); object-fit: cover; background: ${color}; }
.ini { display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; font-size: 20mm; }
.cuerpo { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 9mm 18mm 10mm; gap: 5mm; }
.nombre { font-size: ${d.nombre.length > NOMBRE_LARGO ? 10 : 15}mm; font-weight: 800; line-height: 1.05; }
.titulo { font-size: 8mm; font-weight: 700; color: ${color}; line-height: 1.2; }
.cond { font-size: 5mm; color: ${PALETTE.tintaApagada}; margin-top: -3mm; }
.qr svg { width: 72mm; height: 72mm; }
.escanea { font-size: 6mm; font-weight: 600; }
.dir { font-size: 5mm; color: ${PALETTE.tintaApagada}; }
.itacate { margin-top: auto; font-size: 4mm; color: ${PALETTE.tintaApagada}; letter-spacing: .3mm; }
</style></head><body><div class="hoja">
<div class="banda">${circulo}</div>
<div class="cuerpo">
<div class="nombre">${escapar(d.nombre)}</div>
<div class="titulo">${escapar(titulo)}</div>
${cond}
<div class="qr">${qrSvg(direccionDeCocina(d.id, d.nombre), 288)}</div>
<div class="escanea">${escapar(ES.cartel.escanea)}</div>
${d.direccion === null ? '' : `<div class="dir">${escapar(d.direccion)}</div>`}
<div class="itacate">${escapar(ES.cartel.enItacate)}</div>
</div></div></body></html>`;
}

/** The styles the two small sheets share; each says its own sizes. */
function hojaChica(d: DatosDelCartel, titulo: string, estilo: string, cuerpo: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"/><title>${escapar(`${titulo} · ${d.nombre}`)}</title>
<style>
@page { size: letter; margin: 0; }
* { box-sizing: border-box; ${CON_COLOR} }
html, body { margin: 0; padding: 0; font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: ${PALETTE.tinta}; }
.ini { display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; }
.nombre { font-weight: 800; line-height: 1.1; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.titulo { font-weight: 700; line-height: 1.2; }
.cond, .itacate { color: ${PALETTE.tintaApagada}; }
.escanea { font-weight: 600; }
${estilo}
</style></head><body>${cuerpo}</body></html>`;
}

/**
 * Two table cards on one letter page: cut down the middle, each folds into a tent — two faces back to back, the upper one printed
 * upside down so both stand upright, and a flap at each end that overlaps under it.
 */
export function mesaHtml(d: DatosDelCartel): string {
  const { color, circulo, titulo, cond } = partes(d);
  const cara = `<div class="banda">${circulo}</div><div class="cuerpo">
<div class="nombre">${escapar(d.nombre)}</div>
<div class="titulo">${escapar(titulo)}</div>
${cond}
<div class="qr">${qrSvg(direccionDeCocina(d.id, d.nombre), 160)}</div>
<div class="escanea">${escapar(ES.cartel.escanea)}</div>
<div class="itacate">${escapar(ES.cartel.enItacate)}</div></div>`;
  const pestana = `<div class="pestana">${escapar(ES.cartel.mesa.pestana)}</div>`;
  const tarjeta = `<div class="tarjeta">${pestana}<div class="cara alreves">${cara}</div><div class="cara">${cara}</div>${pestana}</div>`;
  return hojaChica(
    d,
    ES.cartel.mesa.archivo,
    `.hoja { ${CARTA} display: flex; overflow: hidden; }
.tarjeta { width: 50%; height: 100%; }
.tarjeta + .tarjeta { border-left: .2mm dashed ${PALETTE.tintaApagada}; }
.pestana { height: 15.5mm; display: flex; align-items: center; justify-content: center; font-size: 3mm; color: ${PALETTE.tintaApagada}; }
.cara { height: 124mm; display: flex; flex-direction: column; overflow: hidden; border-bottom: .2mm dashed ${PALETTE.tintaApagada}; }
.alreves { transform: rotate(180deg); }
.banda { background: ${color}; height: 24mm; flex: none; display: flex; align-items: center; justify-content: center; }
.logo { width: 19mm; height: 19mm; border-radius: 50%; border: 1mm solid rgba(255,255,255,.7); object-fit: cover; background: ${color}; }
.ini { font-size: 8mm; }
.cuerpo { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 3.5mm 7mm 2.5mm; gap: 1.8mm; }
.nombre { font-size: 7mm; }
.titulo { font-size: 4.6mm; color: ${color}; }
.cond { font-size: 3.2mm; margin-top: -1mm; }
.qr svg { display: block; width: 41mm; height: 41mm; }
.escanea { font-size: 3.8mm; }
.itacate { font-size: 2.8mm; margin-top: auto; }`,
    `<div class="hoja">${tarjeta}${tarjeta}</div>`,
  );
}

/** How many stickers a sheet holds. */
export const CALCOMANIAS = 6;

/** Six stickers on one letter page, for adhesive paper: a door, the till, a bag. */
export function calcomaniaHtml(d: DatosDelCartel): string {
  const { color, circulo, titulo, cond } = partes(d);
  const una = `<div class="una"><div class="banda">${circulo}<div class="nombre">${escapar(d.nombre)}</div></div>
<div class="cuerpo"><div class="titulo">${escapar(titulo)}</div>
${cond}
<div class="qr">${qrSvg(direccionDeCocina(d.id, d.nombre), 150)}</div>
<div class="escanea">${escapar(ES.cartel.escanea)}</div>
<div class="itacate">${escapar(ES.cartel.enItacate)}</div></div></div>`;
  return hojaChica(
    d,
    ES.cartel.calcomania.archivo,
    `.hoja { ${CARTA} padding: 7mm 14.95mm; display: grid; grid-template-columns: 90mm 90mm; grid-auto-rows: 85mm; gap: 5mm 6mm; overflow: hidden; }
.una { border: .3mm solid ${color}; border-radius: 3mm; overflow: hidden; display: flex; flex-direction: column; }
.banda { background: ${color}; height: 17mm; flex: none; display: flex; align-items: center; gap: 3mm; padding: 0 4mm; }
.logo { width: 14mm; height: 14mm; flex: none; border-radius: 50%; border: .7mm solid rgba(255,255,255,.7); object-fit: cover; background: ${color}; }
.ini { font-size: 6mm; }
.nombre { font-size: 5mm; color: #fff; }
.cuerpo { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 2mm 4mm 1.5mm; gap: 1mm; }
.titulo { font-size: 3.8mm; color: ${color}; }
.cond { font-size: 2.6mm; }
.qr svg { display: block; width: 38mm; height: 38mm; }
.escanea { font-size: 3.2mm; }
.itacate { font-size: 2.4mm; margin-top: auto; }`,
    `<div class="hoja">${una.repeat(CALCOMANIAS)}</div>`,
  );
}
