import type { AgotadoEnCola } from '@/api/cola';
import type { Grupo, Opcion, Platillo, Platillos, QueNoHay, Tamano } from '@/api/platillos';

// ============================================================================
// *HOY YA NO HAY*, PURE: what there is none of today, and why. Card 131 of the board, on `0113`.
// `test/agotados.test.ts` pins it, and holds `porqueNoHay` to the database's own `servicio.dish_out`.
//
// ⚠️ IT IS A DAY, NEVER A SWITCH: a thing is out while its date is today's, so tomorrow there is
// again without a tap, on a phone left open too (`hoyDe` takes the clock).
// ============================================================================

const dos = (n: number): string => String(n).padStart(2, '0');
const fecha = (at: Date): string => `${at.getFullYear()}-${dos(at.getMonth() + 1)}-${dos(at.getDate())}`;

/** Her kitchen's day now: what the read said, or this phone's once it is past it. */
export function hoyDe(menu: Platillos, ahora: Date): string {
  const aqui = fecha(ahora);
  return aqui > menu.hoy ? aqui : menu.hoy;
}

/** Her menu with one thing's day changed (`null`: there is). */
export function conNoHay(menu: Platillos, que: QueNoHay, id: string, noHay: string | null): Platillos {
  if (que === 'opcion') {
    return { ...menu, grupos: menu.grupos.map((g) => (g.opciones.some((o) => o.id === id) ? { ...g, opciones: g.opciones.map((o) => (o.id === id ? { ...o, noHay } : o)) } : g)) };
  }
  if (que === 'platillo') return { ...menu, platillos: menu.platillos.map((p) => (p.id === id ? { ...p, noHay } : p)) };
  return { ...menu, platillos: menu.platillos.map((p) => (p.tamanos.some((t) => t.id === id) ? { ...p, tamanos: p.tamanos.map((t) => (t.id === id ? { ...t, noHay } : t)) } : p)) };
}

/** Her menu with every tap still on the phone laid over it, each on the day it was made. */
export function menuConCola(menu: Platillos, envios: readonly AgotadoEnCola[]): Platillos {
  return envios.reduce((m, e) => conNoHay(m, e.que, e.cosa, e.noHay ? fecha(new Date(e.en)) : null), menu);
}

/** Why a dish is out today: she marked it; no size is left; or no option of a list they must choose from (`grupo`). */
export type Porque = { readonly kind: 'marcado' } | { readonly kind: 'tamanos' } | { readonly kind: 'opciones'; readonly grupo: Grupo };

/** `null` while there is some. ⚠️ `servicio.dish_out`'s rule, in its order. */
export function porqueNoHay(menu: Platillos, p: Platillo, hoy: string): Porque | null {
  if (p.noHay === hoy) return { kind: 'marcado' };
  const falta = (cosa: Tamano | Opcion) => cosa.noHay === hoy;
  if (p.tamanos.length > 0 && p.tamanos.every(falta)) return { kind: 'tamanos' };
  const grupo = menu.grupos.find((g) => g.minimo > 0 && p.grupos.includes(g.id) && g.opciones.every(falta));
  return grupo === undefined ? null : { kind: 'opciones', grupo };
}

/** How many of the dishes she sells are out today. */
export function cuantosNoHay(menu: Platillos, hoy: string): number {
  return menu.platillos.filter((p) => p.activo && porqueNoHay(menu, p, hoy) !== null).length;
}
