// ============================================================================
// ONE RULE FOR THE WIDTH OF A WINDOW, and every size a computer's screen takes from it.
// Pure, so `test/ventanaAncha.test.ts` reads it.
//
// ⚠️ IT READS THE WINDOW, NEVER THE DEVICE: from `MENU_DESDE` points the menu stands at
// the left and a sheet is a box in the middle; narrower, the app is the phone's. A window
// made narrow on a computer is the phone's app too, with its bar at the foot.
//
// ⚠️ ONLY A BROWSER ASKS IT TODAY (`useAncha.web.ts`). A tablet lying flat would pass the
// same number, and an update would hand it a frame nobody has looked at there: a phone's
// and a tablet's build answer *no* (`useAncha.ts`) until somebody does.
// ============================================================================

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

const COLUMNA = { pestana: 900, lectura: 680, mostrador: 1240, comandas: 1900 } as const;
const PESTANAS: readonly string[] = ['/', '/apartados', '/mi-cocina'];
/** The rooms drawn in columns in a wide window. */
const MOSTRADOR: readonly string[] = ['/platillos', '/traer-menu', '/pedidos', '/vender', '/caja', '/equipo', '/insumos', '/que-lleva', '/plano', '/mesas'];

/** The widest a screen is drawn: her three tabs a little more than what is read or filled in. */
export function columnaDe(ruta: string): number {
  // The kitchen's screen is read from far, and each column more is an order more in sight.
  if (ruta === '/comandas') return COLUMNA.comandas;
  if (MOSTRADOR.includes(ruta)) return COLUMNA.mostrador;
  return PESTANAS.includes(ruta) ? COLUMNA.pestana : COLUMNA.lectura;
}

export const CAJA_ANCHO = 330;

/** How many columns of at least `minimo` fit in `ancho`, never fewer than one. */
export function columnasDe(ancho: number, minimo: number, hueco: number, maximo: number): number {
  return Math.max(1, Math.min(maximo, Math.floor((ancho + hueco) / (minimo + hueco))));
}
