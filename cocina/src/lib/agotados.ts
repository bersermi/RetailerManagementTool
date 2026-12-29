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

/** Her menu with one thing's day changed (`null`: there is): of the whole menu, or at one of her places alone (card 227). */
export function conNoHay(menu: Platillos, que: QueNoHay, id: string, noHay: string | null, lugar: string | null = null): Platillos {
  const lugares = menu.lugares ?? [];
  if (lugar !== null) {
    const suya = lugares.find((d) => d.lugar === lugar && d.que === que && d.id === id);
    return { ...menu, lugares: suya === undefined ? [...lugares, { lugar, que, id, precio: null, noHay }] : lugares.map((d) => (d === suya ? { ...d, noHay } : d)) };
  }
  // ⚠️ The last tap wins: said of the whole menu, it is so at every place.
  const todo = lugares.length === 0 ? menu : { ...menu, lugares: lugares.map((d) => (d.que === que && d.id === id ? { ...d, noHay } : d)) };
  return conCada(todo, que, (suId, cosa) => (suId === id ? { ...cosa, noHay } : cosa));
}

/** Every dish, size or option through `cambia`; what does not change stays the same object. */
function conCada(menu: Platillos, que: QueNoHay, cambia: <T extends { readonly noHay: string | null }>(id: string, cosa: T) => T): Platillos {
  const todas = <T extends { readonly id: string; readonly noHay: string | null }>(cosas: readonly T[]): readonly T[] => {
    const otras = cosas.map((c) => cambia(c.id, c));
    return otras.some((c, i) => c !== cosas[i]) ? otras : cosas;
  };
  if (que === 'opcion') {
    return { ...menu, grupos: menu.grupos.map((g) => { const opciones = todas(g.opciones); return opciones === g.opciones ? g : { ...g, opciones }; }) };
  }
  if (que === 'platillo') return { ...menu, platillos: todas(menu.platillos) };
  return { ...menu, platillos: menu.platillos.map((p) => { const tamanos = todas(p.tamanos); return tamanos === p.tamanos ? p : { ...p, tamanos }; }) };
}

/** Her menu with every tap still on the phone laid over it, each on the day it was made. */
export function menuConCola(menu: Platillos, envios: readonly AgotadoEnCola[]): Platillos {
  return envios.reduce((m, e) => conNoHay(m, e.que, e.cosa, e.noHay ? fecha(new Date(e.en)) : null, e.lugar ?? null), menu);
}

/** Card 227: what there is at the place this phone is at. ⚠️ THE PRICES STAY THE MENU'S: this is what she edits. */
export function menuDeAqui(menu: Platillos, aqui: string | null): Platillos {
  const suyas = aqui === null ? [] : (menu.lugares ?? []).filter((d) => d.lugar === aqui);
  if (suyas.length === 0) return menu;
  const QUE: readonly QueNoHay[] = ['platillo', 'tamano', 'opcion'];
  return QUE.reduce((m, que) => {
    const de = new Map(suyas.filter((d) => d.que === que).map((d) => [d.id, d.noHay]));
    return de.size === 0 ? m : conCada(m, que, (id, cosa) => (de.has(id) ? { ...cosa, noHay: de.get(id) ?? null } : cosa));
  }, menu);
}

/** Card 227: the menu as it is charged at the place this phone is at. ⚠️ For selling and for reading alone: saved from here, one place's price would be everybody's. */
export function menuParaVender(menu: Platillos, aqui: string | null): Platillos {
  const suyos = new Map((aqui === null ? [] : (menu.lugares ?? [])).flatMap((d) => (d.lugar === aqui && d.precio !== null ? [[`${d.que}:${d.id}`, d.precio] as const] : [])));
  if (suyos.size === 0) return menu;
  return {
    ...menu,
    platillos: menu.platillos.map((p) => ({
      ...p,
      precio: p.precio === null ? null : (suyos.get(`platillo:${p.id}`) ?? p.precio),
      tamanos: p.tamanos.map((t) => ({ ...t, precio: suyos.get(`tamano:${t.id}`) ?? t.precio })),
    })),
  };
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
