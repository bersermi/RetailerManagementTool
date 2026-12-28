import { LIMITES, type Platillo, type Platillos, type PrecioDeLugar } from '@/api/platillos';
import { parsePesos, pesosText } from '@/api/listing';
import type { Sucursal } from '@/api/sucursales';
import { ES } from '@/strings';

// ============================================================================
// WHAT A DISH COSTS AT EACH OF HER PLACES. Card 227 of the board, on `0145`.
// ⚠️ AN EMPTY BOX IS THE MENU'S PRICE, and so is the same price written again: that place follows the menu when it changes.
// ============================================================================

/** One box: a dish's price at one place, or one of its sizes'. */
export interface Casilla {
  readonly clave: string;
  readonly lugar: string;
  readonly que: 'platillo' | 'tamano';
  readonly id: string;
  /** The size's name; `null`, the dish's own price. */
  readonly tamano: string | null;
  /** What the menu says, centavos. */
  readonly general: number;
  /** What that place charges now; `null`, what the menu says. */
  readonly suyo: number | null;
}

export function casillasDe(p: Platillo, menu: Platillos, lugar: string): readonly Casilla[] {
  const de = (que: Casilla['que'], id: string, tamano: string | null, general: number): Casilla => ({
    clave: `${lugar}:${id}`,
    lugar,
    que,
    id,
    tamano,
    general,
    suyo: menu.lugares?.find((d) => d.lugar === lugar && d.que === que && d.id === id)?.precio ?? null,
  });
  return p.precio !== null ? [de('platillo', p.id, null, p.precio)] : p.tamanos.map((t) => de('tamano', t.id, t.nombre, t.precio));
}

export type Escrito = Readonly<Record<string, string>>;

/** What each box says when it opens. */
export const alAbrir = (casillas: readonly Casilla[]): Escrito => Object.fromEntries(casillas.map((c) => [c.clave, c.suyo === null ? '' : pesosText(c.suyo)]));

/** What a save sends, only what changed; or what is not right, in words. */
export function preciosDe(casillas: readonly Casilla[], escrito: Escrito, nombreDe: (lugar: string) => string): { readonly precios: readonly PrecioDeLugar[] } | { readonly falta: string } {
  const precios: PrecioDeLugar[] = [];
  for (const c of casillas) {
    const dicho = (escrito[c.clave] ?? '').trim();
    const centavos = dicho === '' ? null : parsePesos(dicho);
    if (dicho !== '' && (centavos === null || centavos <= 0 || centavos > LIMITES.precioCentavos)) return { falta: ES.preciosDeLugar.raro(nombreDe(c.lugar)) };
    const precio = centavos === c.general ? null : centavos;
    if (precio !== c.suyo) precios.push({ lugar: c.lugar, que: c.que, id: c.id, precio });
  }
  return { precios };
}

/** The open places where this dish costs something else, by name. */
export function dondeCuestaOtro(p: Platillo, menu: Platillos, abiertas: readonly Sucursal[]): readonly string[] {
  if (menu.lugares === undefined || abiertas.length < 2) return [];
  return abiertas.filter((s) => casillasDe(p, menu, s.id).some((c) => c.suyo !== null)).map((s) => s.nombre);
}
