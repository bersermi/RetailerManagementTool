// ============================================================================
// ONE RULE FOR THE WIDTH OF A WINDOW, and every size a computer's screen takes from it.
// Pure, so `test/ventanaAncha.test.ts` reads it.
//
// ⚠️ IT READS THE WINDOW, NEVER THE DEVICE: from `MENU_DESDE` points the menu stands at
// the left and a sheet is a box in the middle; narrower, the app is the phone's. A window
// made narrow on a computer is the phone's app too, with its bar at the foot.
//
// ⚠️ A BROWSER ASKS IT (`useAncha.web.ts`) AND SO DOES AN ANDROID TABLET (`useAncha.ts`, card
// wera-mx/pendientes#215): lying down it passes the same number, standing up it is the phone's. A
// phone lying down is wide and low, and stays the phone's: `tabletaAncha`.
// ============================================================================

import { ESQUINA } from '@/theme/density';

/** The narrowest window with a menu at its left. */
export const MENU_DESDE = 900;
/** The menu's own width. */
export const MENU_ANCHO = 240;
/** A box that opens over the screen: wide enough to read, never the whole window. */
export const HOJA_ANCHO = 520;

export function esAncha(ventana: number): boolean {
  return ventana >= MENU_DESDE;
}

/** A tablet's shorter side, Android's own line between a phone and a tablet. */
const TABLETA_DESDE = 600;

/** A tablet, standing or lying down. */
export function esTableta(ancho: number, alto: number): boolean {
  return Math.min(ancho, alto) >= TABLETA_DESDE;
}

/** On a device: wide, and not a phone lying down. */
export function tabletaAncha(ancho: number, alto: number): boolean {
  return esAncha(ancho) && alto >= TABLETA_DESDE;
}

/** Where a sheet stands in a wide window: its room below, a fifth of the height. */
export function aireBajoLaHoja(alto: number): number {
  return Math.round(alto / 5);
}

/** What a sheet's box adds there. */
export function hojaAncha(alto: number) {
  return {
    alignSelf: 'center',
    width: '100%',
    maxWidth: HOJA_ANCHO,
    marginBottom: aireBajoLaHoja(alto),
    borderBottomLeftRadius: ESQUINA.hoja,
    borderBottomRightRadius: ESQUINA.hoja,
    overflow: 'hidden',
  } as const;
}

/** The window that faces the customers: whole, with no menu (`(cocina)/para-tus-clientes`). */
export const PARA_CLIENTES = '/para-tus-clientes';

/** The first thing a stranger sees: its drawing starts at the window's own middle. */
const APERTURA = '/hola';

const COLUMNA = { mostrador: 1240, lectura: 680, comandas: 1900 } as const;
/** The two that hold the code's box beside them (`@/ui/CajaDeEntrega`), and the rooms in columns (`@/ui/DosLados`, `@/ui/Rejilla`). */
const MOSTRADOR: readonly string[] = [
  '/',
  '/apartados',
  '/ofertas',
  '/platillos',
  '/traer-menu',
  '/pedidos',
  '/vender',
  '/caja',
  '/equipo',
  '/insumos',
  '/compras',
  '/merma',
  '/que-lleva',
  '/plano',
  '/mesas',
  '/publicar',
  '/pagina',
  '/numeros',
  '/tarjeta',
  '/preparar-tarjeta',
  '/sellar',
  '/cartel',
  '/mi-cocina',
  '/como-se-usa',
  '/mostrador',
  '/ubicacion',
  '/registro',
  '/ventas',
];

/** The code's box beside *Hoy* and *Apartados*, and the list of orders at the left of *Apartados*. */
export const CAJA_ANCHO = 330;
export const LISTA_ANCHO = 304;
/** From here the list, the order and the box stand side by side; narrower, the box is over the order. */
const TRES_DESDE = MENU_ANCHO + LISTA_ANCHO + CAJA_ANCHO + 400;

/**
 * The side of a row that takes what the others leave. ⚠️ NEVER `flex: 1` THERE: when a tablet is turned
 * React Native's layout can keep what the content measured as that side's basis, and the other side ends
 * off the screen. A width of its own is read again every time.
 */
export const EL_RESTO = { width: 0, flexGrow: 1, flexShrink: 1 } as const;

/** Half of a form's sheet: two photos, or a photo and its warnings, side by side only while each has this. */
export const MEDIA_HOJA = 340;

/** Her offers' table needs its seven columns; narrower, the phone's cards. */
const TABLA_DESDE = MENU_ANCHO + 860;

export function cabeLaTabla(ventana: number): boolean {
  return ventana >= TABLA_DESDE;
}

export function cabenTres(ventana: number): boolean {
  return ventana >= TRES_DESDE;
}

/** The widest a screen is drawn: what stands in columns more than one list or one form. */
export function columnaDe(ruta: string): number | undefined {
  if (ruta === PARA_CLIENTES || ruta === APERTURA) return undefined;
  // The kitchen's screen is read from far, and each column more is an order more in sight.
  if (ruta === '/comandas') return COLUMNA.comandas;
  return MOSTRADOR.includes(ruta) ? COLUMNA.mostrador : COLUMNA.lectura;
}

/** How many columns of at least `minimo` fit in `ancho`, never fewer than one. */
export function columnasDe(ancho: number, minimo: number, hueco: number, maximo: number): number {
  return Math.max(1, Math.min(maximo, Math.floor((ancho + hueco) / (minimo + hueco))));
}
