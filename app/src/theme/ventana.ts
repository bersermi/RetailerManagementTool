// ============================================================================
// ONE RULE FOR THE WIDTH OF A WINDOW, and every size a computer's screen takes from it.
// Pure, so `test/ventana-ancha.test.ts` reads it.
//
// ⚠️ IT READS THE WINDOW, NEVER THE DEVICE: from `MENU_DESDE` points the menu stands at
// the left and a sheet is a box in the middle; narrower, the app is the phone's. A window
// made narrow on a computer is the phone's app too, with its bar at the foot.
//
// ⚠️ ONLY A BROWSER ASKS IT TODAY (`useAncha.web.ts`). A tablet lying flat would pass the
// same number, and an update would hand it a frame nobody has looked at there: a phone's
// and a tablet's build answer *no* (`useAncha.ts`) until somebody does.
// ============================================================================

import type { DensityMode } from '@/theme/density';

/** The narrowest window with a menu at its left. */
export const MENU_DESDE = 900;
/** The menu's own width. */
export const MENU_ANCHO = 240;
/** A box that opens over the screen: wide enough to read, never the whole window. */
export const HOJA_ANCHO = 520;

export function esAncha(ventana: number): boolean {
  return ventana >= MENU_DESDE;
}

/** Where a sheet stands in a wide window: its room below, a fifth of the height. */
export function aireBajoLaHoja(alto: number): number {
  return Math.round(alto / 5);
}

/** The cart that stands open at the right of Vender, Comprar and Merma. */
export const CARRITO_ANCHO = 340;

/** The narrowest a product's tile is drawn: its price tag and two lines of its name. */
const BALDOSA_MINIMA = { normal: 150, elder: 200 } as const;

/** Tiles across, beside the menu and the cart. Never fewer than the phone's. */
export function columnasAnchas(ventana: number, mode: DensityMode, telefono: number): number {
  const sitio = ventana - MENU_ANCHO - CARRITO_ANCHO;
  return Math.max(telefono, Math.floor(sitio / BALDOSA_MINIMA[mode]));
}

/** The three counters use the whole window; everything else is read, in a column. */
const DE_LADO_A_LADO: readonly string[] = ['/vender', '/comprar', '/desperdicio'];
const COLUMNA = { inicio: 1040, tabla: 1240, lectura: 760 } as const;
/** What is worked on in a table. */
const EN_TABLA: readonly string[] = ['/productos'];

/** Her own list being brought in: the text beside how it stays. */
export const LISTA_ANCHO = 1040;

/** What she only reads, at the right of Inicio. */
export const LADO_DE_INICIO = 320;

/** One product's page, open beside the table of all of them. */
export const FICHA_ANCHO = 320;

/** The table's last column goes first when the names have no room. */
export function cabeLaSemana(ventana: number): boolean {
  return ventana >= MENU_ANCHO + 760;
}

/** Does the product's page fit beside the table? Narrower, a row opens it over the screen. */
export function cabeLaFicha(ventana: number): boolean {
  return ventana >= MENU_ANCHO + 720 + FICHA_ANCHO;
}

/** What the delivery's sum stands on, at the right of the note. */
export const NOTA_LADO = 290;

/** Does the delivery's table fit, with its boxes and its sum beside it? Narrower, Comprar is tiles and the cart. */
export function cabeLaNota(ventana: number, mode: DensityMode): boolean {
  return ventana >= MENU_ANCHO + NOTA_LADO + (mode === 'elder' ? 1000 : 740);
}

/** And the products' photos, which go before a name is cut. */
export function cabeLaFotoEnNota(ventana: number, mode: DensityMode): boolean {
  return cabeLaNota(ventana - (mode === 'elder' ? 90 : 60), mode);
}

/** The widest a screen is drawn, or `null` for all there is. */
export function columnaDe(ruta: string): number | null {
  if (DE_LADO_A_LADO.includes(ruta)) return null;
  if (EN_TABLA.includes(ruta)) return COLUMNA.tabla;
  return ruta === '/' ? COLUMNA.inicio : COLUMNA.lectura;
}

/** The screens before there is a shop, with no menu beside them. */
export function columnaSinMenu(ruta: string): number | null {
  if (ruta === '/entrar') return HOJA_ANCHO;
  return ruta === '/bienvenida' ? COLUMNA.inicio : null;
}

/** How wide the screen at `ruta` is drawn in this window, beside its menu or without one. */
export function anchoDeColumna(ventana: number, ruta: string, conMenu: boolean): number {
  const sitio = conMenu ? ventana - MENU_ANCHO : ventana;
  if (!esAncha(ventana)) return ventana;
  return Math.min(sitio, columnaDe(ruta) ?? sitio);
}
