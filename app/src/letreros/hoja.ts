// ============================================================================
// THE PRICE SIGNS, AND THE SHEET THEY ARE CUT FROM (card wera-mx/pendientes#63, the page the owner
// approved on 2026-12-25). One drawing for all of it: the picture on the screen, the file for the
// stationer's and the page that is printed are this module on a canvas, so what she sees is what she
// gets. Pure but for the canvas it is handed: `test/letreros.test.ts` hands it one that writes down.
//
// ⚠️ THE LARGEST THING IS THE PRICE AS SHE TYPED IT, what a customer pays, with what it is for under
// it. ⚠️ The ink is black and the paper's colour is only shown, never printed: the sheet brings it.
// ============================================================================

import { SCALE, formatDecimal } from '@tienda/money';

import type { CatalogEntry } from '@/api/catalog';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';
import { FAMILIA_NUMERO, FAMILIA_TITULO } from '@/theme/letra';

/** Mansalva, by hand: `brand/letras/`. Loaded only where a sign is drawn (`./lamina.web`). */
export const FAMILIA_A_MANO = 'Mansalva-Regular';

export type Tamano = 'grande' | 'mediano' | 'chico' | 'anaquel' | 'lista';
export type Letra = 'mano' | 'mostrador' | 'lisa';
export type Papel = 'blanco' | 'amarillo' | 'naranja' | 'verde' | 'rosa';

export const TAMANOS: readonly Tamano[] = ['grande', 'mediano', 'chico', 'anaquel', 'lista'];
export const LETRAS: readonly Letra[] = ['mano', 'mostrador', 'lisa'];
export const PAPELES: readonly Papel[] = ['blanco', 'amarillo', 'naranja', 'verde', 'rosa'];

/** Signs across and down a letter sheet. A price list is one table, its rows counted. */
export const REJA: Readonly<Record<Tamano, { readonly columnas: number; readonly filas: number }>> = {
  grande: { columnas: 1, filas: 1 },
  mediano: { columnas: 2, filas: 2 },
  chico: { columnas: 2, filas: 5 },
  anaquel: { columnas: 3, filas: 8 },
  lista: { columnas: 2, filas: 17 },
};

export interface Letrero {
  readonly nombre: string;
  readonly centavos: number;
  readonly unidad: string;
}

export interface ComoSale {
  readonly tamano: Tamano;
  readonly letra: Letra;
  /** Wera's cow in the corner. */
  readonly vaquita: boolean;
}

/** A product with no price has no sign. */
export function letrerosDe(entries: readonly CatalogEntry[], ids: ReadonlySet<string>): readonly Letrero[] {
  return entries.flatMap((entry) =>
    ids.has(entry.id) && entry.centavos !== null ? [{ nombre: entry.name, centavos: entry.centavos, unidad: entry.priceUnit }] : [],
  );
}

export function porHoja(tamano: Tamano): number {
  return REJA[tamano].columnas * REJA[tamano].filas;
}

export function cuantasHojas(cuantos: number, tamano: Tamano): number {
  return Math.max(1, Math.ceil(cuantos / porHoja(tamano)));
}

/** The part of a canvas a sheet needs. */
export type Lienzo = Pick<
  CanvasRenderingContext2D,
  | 'font' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'textAlign' | 'textBaseline'
  | 'fillText' | 'fillRect' | 'strokeRect' | 'measureText' | 'beginPath' | 'moveTo' | 'lineTo'
  | 'bezierCurveTo' | 'stroke' | 'setLineDash' | 'save' | 'restore' | 'translate' | 'rotate' | 'drawImage'
>;

export interface Colores {
  readonly papel: string;
  readonly tinta: string;
  readonly corte: string;
}

const LISA = 'Arial, Helvetica, sans-serif';

function deTexto(letra: Letra, px: number): string {
  if (letra === 'mano') return `${px}px "${FAMILIA_A_MANO}"`;
  return letra === 'mostrador' ? `${px}px "${FAMILIA_TITULO}"` : `bold ${px}px ${LISA}`;
}

function dePrecio(letra: Letra, px: number): string {
  if (letra === 'mano') return `${px}px "${FAMILIA_A_MANO}"`;
  return letra === 'mostrador' ? `${px}px "${FAMILIA_NUMERO}"` : `bold ${px}px ${LISA}`;
}

function unidadDe(unidad: string): string {
  return ES.letreros.unidad[unidad as keyof typeof ES.letreros.unidad] ?? unidad;
}

/** The name in one or two lines, as large as fits. */
function enRenglones(c: Lienzo, nombre: string, letra: Letra, ancho: number, alto: number, desde: number) {
  for (let px = desde; ; px *= 0.94) {
    c.font = deTexto(letra, px);
    const renglones: string[] = [''];
    for (const palabra of nombre.trim().split(/\s+/)) {
      const junto = `${renglones[renglones.length - 1]} ${palabra}`.trim();
      if (c.measureText(junto).width <= ancho || renglones[renglones.length - 1] === '') renglones[renglones.length - 1] = junto;
      else renglones.push(palabra);
    }
    const cabe = renglones.length <= 2 && renglones.every((uno) => c.measureText(uno).width <= ancho) && renglones.length * px * 1.05 <= alto;
    if (cabe || px < 5) return { px, renglones: renglones.slice(0, 2) };
  }
}

interface Caja {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

function dibujaLetrero(c: Lienzo, caja: Caja, uno: Letrero, como: ComoSale, tinta: string, vaca: CanvasImageSource | null) {
  const { x, y, w, h } = caja;
  const { letra } = como;
  const margen = Math.min(w, h) * 0.075;
  const centro = x + w / 2;
  const ancho = w - 2 * margen;
  c.fillStyle = tinta;
  c.strokeStyle = tinta;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';

  const { px, renglones } = enRenglones(c, uno.nombre, letra, ancho, h * 0.36, h * 0.24);
  const primero = y + margen + px * 0.86;
  renglones.forEach((texto, i) => c.fillText(texto, centro, primero + i * px * 1.05));
  const bajoNombre = primero + (renglones.length - 1) * px * 1.05 + px * 0.24;

  const pxUnidad = Math.min(h * 0.14, w * 0.09);
  const pieUnidad = y + h - margen;
  c.font = deTexto(letra, pxUnidad);
  c.fillText(unidadDe(uno.unidad), centro, pieUnidad);

  // The price takes all that is left: its sign and its cents small, and up.
  const [pesos = '', resto = ''] = formatDecimal(uno.centavos, SCALE.money).split('.');
  const centavos = Number(resto) === 0 ? '' : resto;
  const alto = pieUnidad - pxUnidad * 1.15 - bajoNombre;
  let grande = alto * 1.22;
  const mide = () => {
    c.font = dePrecio(letra, grande * 0.46);
    const signo = c.measureText('$').width;
    const cola = centavos === '' ? 0 : c.measureText(centavos).width;
    c.font = dePrecio(letra, grande);
    return { signo, cola, cifra: c.measureText(pesos).width };
  };
  let partes = mide();
  while (grande > 8 && (partes.signo + partes.cifra + partes.cola + grande * 0.1 > ancho || grande * 0.78 > alto)) {
    grande *= 0.96;
    partes = mide();
  }
  const total = partes.signo + partes.cifra + partes.cola + grande * 0.08;
  const base = bajoNombre + (alto + grande * 0.7) / 2;
  let en = centro - total / 2;
  c.textAlign = 'left';
  c.font = dePrecio(letra, grande * 0.46);
  c.fillText('$', en, base - grande * 0.34);
  en += partes.signo + grande * 0.03;
  c.font = dePrecio(letra, grande);
  c.fillText(pesos, en, base);
  en += partes.cifra + grande * 0.05;
  if (centavos !== '') {
    c.font = dePrecio(letra, grande * 0.46);
    c.fillText(centavos, en, base - grande * 0.34);
  }

  const raya = base + grande * 0.1;
  if (letra === 'mano' && raya < pieUnidad - pxUnidad) {
    const media = total * 0.52;
    c.beginPath();
    c.lineWidth = h * 0.012;
    c.lineCap = 'round';
    c.moveTo(centro - media, raya);
    c.bezierCurveTo(centro - media * 0.4, raya - h * 0.02, centro + media * 0.3, raya + h * 0.015, centro + media, raya - h * 0.012);
    c.stroke();
  }
  if (letra === 'mostrador') {
    c.lineWidth = h * 0.008;
    const aire = margen * 0.45;
    c.strokeRect(x + aire, y + aire, w - 2 * aire, h - 2 * aire);
  }
  if (como.vaquita && vaca !== null && como.tamano !== 'anaquel') {
    const lado = Math.min(h, w) * 0.09;
    c.drawImage(vaca, x + w - margen - lado, y + h - margen - lado * 0.8, lado, lado);
  }
}

function dibujaLista(c: Lienzo, ancho: number, alto: number, suyos: readonly Letrero[], como: ComoSale, colores: Colores, vaca: CanvasImageSource | null) {
  const { letra } = como;
  const margen = ancho * 0.06;
  const titulo = ancho * 0.062;
  c.fillStyle = colores.tinta;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = deTexto(letra, titulo);
  c.fillText(ES.letreros.lista, ancho / 2, margen + titulo);
  const columnas = suyos.length > REJA.lista.filas ? 2 : 1;
  const filas = Math.ceil(suyos.length / columnas);
  const arriba = margen + titulo * 1.9;
  const renglon = Math.min(ancho * 0.062, (alto - arriba - margen * 1.6) / Math.max(filas, 1));
  const suAncho = (ancho - margen * (columnas + 1)) / columnas;
  const px = Math.min(renglon * 0.56, suAncho * 0.058);
  suyos.forEach((uno, i) => {
    const x = margen + Math.floor(i / filas) * (suAncho + margen);
    const y = arriba + (i % filas) * renglon + renglon * 0.7;
    const unidad = ` /${ES.units[uno.unidad as keyof typeof ES.units] ?? uno.unidad}`;
    c.textAlign = 'right';
    c.font = `${px * 0.8}px ${LISA}`;
    const deUnidad = c.measureText(unidad).width;
    c.fillText(unidad, x + suAncho, y);
    c.font = dePrecio(letra, px * 1.15);
    const precio = formatMXN(uno.centavos);
    const dePrecioAncho = c.measureText(precio).width;
    c.fillText(precio, x + suAncho - deUnidad, y);
    c.textAlign = 'left';
    let suyo = px;
    c.font = deTexto(letra, suyo);
    while (suyo > 5 && c.measureText(uno.nombre).width > suAncho - dePrecioAncho - deUnidad - px) {
      suyo *= 0.95;
      c.font = deTexto(letra, suyo);
    }
    c.fillText(uno.nombre, x, y);
    c.beginPath();
    c.lineWidth = ancho * 0.001;
    c.strokeStyle = colores.corte;
    c.moveTo(x, y + renglon * 0.22);
    c.lineTo(x + suAncho, y + renglon * 0.22);
    c.stroke();
  });
  if (como.vaquita && vaca !== null) c.drawImage(vaca, ancho / 2 - ancho * 0.02, alto - margen - ancho * 0.03, ancho * 0.04, ancho * 0.04);
}

/** One letter sheet, with the lines to cut it by. */
export function dibujaHoja(
  c: Lienzo,
  ancho: number,
  alto: number,
  letreros: readonly Letrero[],
  hoja: number,
  como: ComoSale,
  colores: Colores,
  vaca: CanvasImageSource | null,
): void {
  const { columnas, filas } = REJA[como.tamano];
  const suyos = letreros.slice(hoja * porHoja(como.tamano), (hoja + 1) * porHoja(como.tamano));
  c.fillStyle = colores.papel;
  c.fillRect(0, 0, ancho, alto);
  if (suyos.length === 0) return;
  if (como.tamano === 'lista') return dibujaLista(c, ancho, alto, suyos, como, colores, vaca);
  // ⚠️ A shop's printer leaves about 6 mm of every edge blank: nothing is drawn nearer than 10.
  const margen = ancho * 0.045;
  if (como.tamano === 'grande') {
    c.save();
    c.translate(ancho, 0);
    c.rotate(Math.PI / 2);
    dibujaLetrero(c, { x: margen, y: margen, w: alto - 2 * margen, h: ancho - 2 * margen }, suyos[0]!, como, colores.tinta, vaca);
    c.restore();
    return;
  }
  const w = (ancho - 2 * margen) / columnas;
  const h = (alto - 2 * margen) / filas;
  c.setLineDash([ancho * 0.008, ancho * 0.008]);
  c.lineWidth = ancho * 0.0012;
  c.strokeStyle = colores.corte;
  const corta = (x1: number, y1: number, x2: number, y2: number) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  for (let i = 1; i < columnas; i += 1) corta(margen + i * w, margen * 0.4, margen + i * w, alto - margen * 0.4);
  for (let i = 1; i < filas; i += 1) corta(margen * 0.4, margen + i * h, ancho - margen * 0.4, margen + i * h);
  c.setLineDash([]);
  suyos.forEach((uno, i) => {
    dibujaLetrero(c, { x: margen + (i % columnas) * w, y: margen + Math.floor(i / columnas) * h, w, h }, uno, como, colores.tinta, vaca);
  });
}
