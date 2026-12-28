import type { LoQueDejo, Margen, Precios } from '@/api/costos';
import type { Insumos } from '@/api/insumos';
import type { Platillo, Platillos } from '@/api/platillos';
import type { LoQueLleva, Recetas } from '@/api/recetas';
import { formatMXN } from '@/format/mxn';
import { enUnidad } from '@/lib/insumos';
import { cifra } from '@/lib/numeros';
import { recetaDe } from '@/lib/recetas';
import { ES } from '@/strings';

// ============================================================================
// WHAT A DISH COSTS AND WHAT IT LEAVES, PURE. Card 185 of the board, on `0143` (`@/api/costos`). `test/costos.test.ts` pins it.
//
// ⚠️ TODAY'S COST OF A DISH IS WORKED OUT HERE, from what she wrote it takes and what she last paid; what the past days left is the
// database's, each at its own day's price.
// ⚠️ A COST WITH SOMETHING MISSING IS NEVER SAID AS IF IT WERE WHOLE: it says which supply has no price. What a recipe only names
// (*Sal*) is not in it, and that is always said beside it.
// ⚠️ ONLY SUPPLIES: gas, rent and wages are not in it, and that is said too.
// ============================================================================

/** The least and the most, in centavos and not rounded yet. */
export interface Rango {
  readonly de: number;
  readonly a: number;
}
/** One size of a dish, or the dish when it has none. */
export interface Cuesta {
  readonly tamano: string | null;
  readonly nombre: string | null;
  readonly precio: number;
  /** `null`: something of it has no price. */
  readonly costo: Rango | null;
  readonly deja: Rango | null;
}
export interface CostoDePlatillo {
  readonly porTamano: readonly Cuesta[];
  readonly faltan: readonly string[];
  readonly aparte: readonly string[];
}

/** The least and the most that choosing among these may add: at least `minimo` of them, at most `maximo`. */
export function rangoDe(valores: readonly number[], minimo: number, maximo: number | null): Rango {
  const tope = Math.min(maximo ?? valores.length, valores.length);
  const piso = Math.min(minimo, tope);
  // What she has to choose, whatever it adds; what she may, only while it takes it further that way.
  const suma = (orden: readonly number[], sigue: (n: number) => boolean) => orden.slice(0, tope).reduce((s, n, k) => (k < piso || sigue(n) ? s + n : s), 0);
  const orden = [...valores].sort((x, y) => x - y);
  return { de: suma(orden, (n) => n < 0), a: suma([...orden].reverse(), (n) => n > 0) };
}

/** What a dish costs now, by size; `null` when nothing of it says how much it takes. */
export function costoDe(p: Platillo, menu: Platillos, recetas: Recetas, insumos: Insumos, precios: Precios): CostoDePlatillo | null {
  const faltan = new Set<string>();
  const aparte = new Set<string>();
  let algo = false;
  const cuestan = (lleva: readonly LoQueLleva[]): number =>
    lleva.reduce((suma, l) => {
      const nombre = insumos.insumos.find((i) => i.id === l.insumo)?.nombre;
      if (nombre === undefined) return suma;
      if (l.cantidad === null || l.unidad === null) {
        aparte.add(nombre);
        return suma;
      }
      algo = true;
      const precio = precios.precios.find((x) => x.insumo === l.insumo);
      const cuanto = l.otraMedida || precio === undefined ? null : enUnidad(l.cantidad, l.unidad, precio.unidad);
      if (precio === undefined || cuanto === null) {
        faltan.add(nombre);
        return suma;
      }
      return suma + (precio.pagado * cuanto) / precio.cantidad;
    }, 0);

  const base = cuestan(recetaDe(recetas, p.id));
  const elige = p.grupos
    .flatMap((id) => menu.grupos.filter((g) => g.id === id))
    .map((g) => {
      const opciones = g.opciones.map((o) => ({ costo: cuestan(recetaDe(recetas, o.id)), extra: o.extra }));
      return {
        costo: rangoDe(opciones.map((o) => o.costo), g.minimo, g.maximo),
        // What one of them adds to its price, less what it costs.
        deja: rangoDe(opciones.map((o) => o.extra - o.costo), g.minimo, g.maximo),
      };
    });
  const tamanos = p.tamanos.length > 0 ? p.tamanos.map((t) => ({ id: t.id, nombre: t.nombre, precio: t.precio })) : [{ id: null, nombre: null, precio: p.precio ?? 0 }];
  const suyos = tamanos.map((t) => ({ ...t, base: base + (t.id === null ? 0 : cuestan(recetaDe(recetas, t.id))) }));
  if (!algo) return null;
  const junta = (que: 'costo' | 'deja', desde: number): Rango => ({ de: elige.reduce((s, g) => s + g[que].de, desde), a: elige.reduce((s, g) => s + g[que].a, desde) });
  return {
    porTamano: suyos.map((t) => ({
      tamano: t.id,
      nombre: t.nombre,
      precio: t.precio,
      costo: faltan.size > 0 ? null : junta('costo', t.base),
      deja: faltan.size > 0 ? null : junta('deja', t.precio - t.base),
    })),
    faltan: enOrden(faltan),
    aparte: enOrden(aparte),
  };
}
const enOrden = (nombres: Iterable<string>): readonly string[] => [...nombres].sort((a, b) => a.localeCompare(b, 'es'));

const pesos = (n: number): string => formatMXN(Math.round(n));
const esUno = (r: Rango): boolean => Math.round(r.de) === Math.round(r.a);

/** *$32.50*, or *de $30 a $38*. */
export const rangoTexto = (r: Rango): string => (esUno(r) ? pesos(r.de) : ES.costos.deA(pesos(r.de), pesos(r.a)));

/** *Deja $57.50 de $90*. ⚠️ Costing more than it is sold for is said, not drawn as a minus. */
export function dejaTexto(c: Cuesta): string | null {
  if (c.deja === null) return null;
  if (Math.round(c.deja.a) < 0) return ES.costos.pierdes(rangoTexto({ de: -c.deja.a, a: -c.deja.de }), formatMXN(c.precio));
  if (Math.round(c.deja.de) < 0) return ES.costos.aVecesPierdes(formatMXN(c.precio));
  return ES.costos.deja(rangoTexto(c.deja), formatMXN(c.precio));
}

/** *Queso, Sal y Aceite*; past four, how many more. */
export function nombresJuntos(nombres: readonly string[]): string {
  const dichos = nombres.length > 4 ? [...nombres.slice(0, 3), ES.costos.otros(nombres.length - 3)] : nombres;
  return dichos.length < 2 ? (dichos[0] ?? '') : ES.costos.y(dichos.slice(0, -1).join(', '), dichos[dichos.length - 1]);
}

/** What it costs, for its line in the dish; `null` when it is not known. */
export function costoCorto(c: CostoDePlatillo | null): string | null {
  const costos = c?.porTamano.map((t) => t.costo) ?? [];
  if (costos.length === 0 || costos.some((x) => x === null)) return null;
  const todos = costos as readonly Rango[];
  return ES.costos.cuestaCorto(rangoTexto({ de: Math.min(...todos.map((r) => r.de)), a: Math.max(...todos.map((r) => r.a)) }));
}

// ----------------------------------------------------------------------------
// What the past days left
// ----------------------------------------------------------------------------

/** Whether anything of what was sold has its whole cost. */
export const seSabeAlgo = (m: Margen): boolean => 0 < m.conocido.vendido || m.platillos.some((p) => p.costo !== null);
/** Sold with no cost known: it is not in what is left. */
export const sinSaber = (m: Margen): number => Math.max(0, m.vendido - m.conocido.vendido);

export const nombreDe = (p: LoQueDejo): string => (p.deTamano === null ? p.nombre : ES.costos.conTamano(p.nombre, p.deTamano));

/** On its right: what it left, or that it is not known. */
export function dejoTexto(p: LoQueDejo): string {
  if (p.costo === null) return ES.costos.noSeSabe;
  const deja = p.vendido - p.costo;
  return deja < 0 ? ES.costos.perdiste(formatMXN(-deja)) : formatMXN(deja);
}

/** Under its name: how many and for how much; then what it cost, or what is missing to know it. */
export function detalleDeLoQueDejo(p: LoQueDejo): readonly string[] {
  const porque = p.costo !== null ? null : p.faltan.length > 0 ? ES.costos.faltaPrecio(nombresJuntos(p.faltan)) : ES.costos.faltaReceta;
  return [
    ES.costos.vendidos(cifra(p.cuantos), formatMXN(p.vendido)),
    p.costo === null ? porque : ES.costos.enInsumos(formatMXN(p.costo)),
    p.costo !== null && p.aparte.length > 0 ? ES.costos.sinContar(nombresJuntos(p.aparte)) : null,
  ].filter((x) => x !== null);
}

/** What was made or bought for nothing, a line each. ⚠️ With a price missing it is *al menos*. */
export function perdidasDe(m: Margen): readonly { readonly nombre: string; readonly cuanto: string }[] {
  const uno = (nombre: string, p: Margen['tirado']) =>
    p.costo === 0 && p.entero ? [] : [{ nombre, cuanto: p.entero ? formatMXN(p.costo) : p.costo === 0 ? ES.costos.noSeSabe : ES.costos.alMenos(formatMXN(p.costo)) }];
  return [...uno(ES.costos.cancelado, m.cancelado), ...uno(ES.costos.tirado, m.tirado)];
}
