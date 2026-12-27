import type { CompraEnCola, Envio, InsumoEnCola, MermaEnCola, Rechazo } from '@/api/cola';
import type { RenglonDeCompra } from '@/api/compras';
import { UNIDADES, type Anotado, type Dicho, type EnLugar, type EstadoDeInsumo, type Insumo, type InsumoNuevo, type Insumos, type Unidad } from '@/api/insumos';
import type { Platillos, QueNoHay } from '@/api/platillos';
import { enUso, type LoQueUsa } from '@/api/servicios';
import { porqueNoHay } from '@/lib/agotados';
import { construidos, type Elegible, type EnVivo } from '@/lib/loQueUsas';
import { sinComas } from '@/format/escrita';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *INSUMOS*, PURE: what waits on this phone laid over what was read, what is missing and how it is sent, and what she typed.
// Cards 203 and 204 of the board, on `0131` (`@/api/insumos`). `test/insumos.test.ts` pins it.
//
// ⚠️ SHE IS NEVER ASKED FOR A NUMBER SHE DID NOT WANT TO KEEP: hay, poco and no hay are one tap each.
// ============================================================================

/** Her kitchen uses them AND this build carries them: unread, no. */
export function usaInsumos(loQueUsa: LoQueUsa | undefined, hechos: readonly Elegible[] = construidos()): boolean {
  return loQueUsa !== undefined && hechos.includes('insumos') && enUso(loQueUsa).includes('insumos');
}

/** Those on her list, in the order they were read. */
export const enSuLista = (insumos: Insumos): readonly Insumo[] => insumos.insumos.filter((i) => !i.guardado);

const NADA: Omit<EnLugar, 'lugar'> = { estado: null, en: null, quien: null, minimo: null, cantidad: null, real: null, faltaContar: false, antes: null, vendido: null, cancelado: null };

/** What there is of one at a place. */
export const aqui = (i: Insumo, lugar: string | null): EnLugar => i.lugares.find((l) => l.lugar === lugar) ?? { ...NADA, lugar: lugar ?? '', faltaContar: i.porCantidad };

// ----------------------------------------------------------------------------
// What waits, over what was read
// ----------------------------------------------------------------------------

const MEDIDA: Readonly<Record<Unidad, { readonly base: string; readonly por: number }>> = {
  kg: { base: 'g', por: 1000 },
  g: { base: 'g', por: 1 },
  l: { base: 'ml', por: 1000 },
  ml: { base: 'ml', por: 1 },
  pza: { base: 'pza', por: 1 },
};
const redondo = (n: number): number => Math.round(n * 1_000_000) / 1_000_000;

/** A quantity of one unit in another, or `null`: they do not measure the same. */
export function enUnidad(cantidad: number, de: Unidad, a: Unidad): number | null {
  return MEDIDA[de].base === MEDIDA[a].base ? redondo((cantidad * MEDIDA[de].por) / MEDIDA[a].por) : null;
}

/** What waits that says something of them. */
export type DeInsumos = InsumoEnCola | CompraEnCola | MermaEnCola;
export const deInsumos = (envios: readonly Envio[]): readonly DeInsumos[] => envios.filter((e): e is DeInsumos => e.tipo === 'insumo' || e.tipo === 'compra' || e.tipo === 'merma');

/** What was said of them, what was bought and what was thrown away: each in its turn. ⚠️ Of a dish thrown away, what it takes is the database's to say. */
export function insumosConCola(leidos: Insumos, envios: readonly DeInsumos[]): Insumos {
  if (envios.length === 0) return leidos;
  return {
    ...leidos,
    insumos: leidos.insumos.map((i) => {
      const suyos = envios.filter((e) => (e.tipo === 'insumo' ? e.marca.insumo === i.id : e.tipo === 'merma' ? e.merma.insumo === i.id : e.compra.renglones.some((r) => r.insumo === i.id)));
      return suyos.length === 0 ? i : { ...i, lugares: suyos.reduce((lugares, e) => (e.tipo === 'insumo' ? conMarca(i, lugares, e) : e.tipo === 'merma' ? conLoTirado(i, lugares, e) : conLoComprado(i, lugares, e)), i.lugares) };
    }),
  };
}

function conMarca(i: Insumo, lugares: readonly EnLugar[], { marca, en }: InsumoEnCola): readonly EnLugar[] {
  return lugares.map((l) => (l.lugar === marca.lugar ? { ...conDicho(i, l, marca.dicho), en: new Date(en), quien: null } : l));
}

function conLoTirado(i: Insumo, lugares: readonly EnLugar[], { merma: { lugar, cantidad, unidad }, en }: MermaEnCola): readonly EnLugar[] {
  if (cantidad === null || unidad === null) return lugares;
  return lugares.map((l) => (l.lugar === lugar ? { ...conDicho(i, l, { que: 'salida', cantidad, unidad, porque: null }), en: new Date(en), quien: null } : l));
}

function conLoComprado(i: Insumo, lugares: readonly EnLugar[], { compra, en }: CompraEnCola): readonly EnLugar[] {
  const suyos = compra.renglones.filter((r) => r.insumo === i.id);
  return lugares.map((l) => (l.lugar === compra.lugar ? { ...suyos.reduce((x, r) => conRenglon(i, x, r), l), en: new Date(en), quien: null } : l));
}

/** As `0141` will: it adds to what was counted; and where nobody counted, or it is not said how much of what was low, there is. */
function conRenglon(i: Insumo, l: EnLugar, r: RenglonDeCompra): EnLugar {
  const cuanto = i.unidad === null || r.cantidad === null || r.unidad === null ? null : enUnidad(r.cantidad, r.unidad, i.unidad);
  if (cuanto !== null && l.real !== null) return conCantidad(l, Math.max(l.real, 0) + cuanto);
  return l.cantidad !== null && l.estado === 'hay' ? l : conDicho(i, l, { que: 'estado', estado: 'hay' });
}

/** As `0131`'s `supply_now` will say it once this lands. */
function conDicho(i: Insumo, l: EnLugar, d: Dicho): EnLugar {
  if (d.que === 'estado') return { ...l, estado: d.estado, cantidad: null, real: null, faltaContar: i.porCantidad, antes: l.cantidad ?? l.antes, vendido: null, cancelado: null };
  const cuanto = i.unidad === null ? null : enUnidad(d.cantidad, d.unidad, i.unidad);
  if (cuanto === null) return l;
  // Counted now, nothing has been sold since.
  if (d.que === 'conteo') return { ...conCantidad(l, cuanto), vendido: 0, cancelado: 0 };
  // ⚠️ What came in or went out of what nobody has counted says nothing of how much there is.
  return l.real === null ? l : conCantidad(l, d.que === 'entrada' ? Math.max(l.real, 0) + cuanto : l.real - cuanto);
}

function conCantidad(l: EnLugar, sin: number): EnLugar {
  const real = redondo(sin);
  const estado: EstadoDeInsumo = real <= 0 ? 'no_hay' : l.minimo !== null && real <= l.minimo ? 'poco' : 'hay';
  return { ...l, estado, real, cantidad: Math.max(real, 0), faltaContar: real < 0, antes: null };
}

/** A supply the database answered, in the place of the one read. */
export const conInsumo = (leidos: Insumos, i: Insumo): Insumos => ({ ...leidos, insumos: leidos.insumos.map((x) => (x.id === i.id ? i : x)) });

// ----------------------------------------------------------------------------
// What she reads
// ----------------------------------------------------------------------------

/** *3.5 kg*, *1 pieza*, *12 piezas*. */
export function cantidadTexto(cantidad: number, unidad: Unidad): string {
  return ES.insumos.cantidad[unidad](cantidad.toLocaleString('es-MX', { maximumFractionDigits: 3 }), cantidad === 1);
}

/** How it stands, in one line: who said it and when; *Contaste…* never, it is anybody's. */
export function dichoTexto(l: EnLugar, ahora: Date): string | null {
  if (l.en === null) return null;
  return [l.quien, momentOf(l.en, ahora)].filter((x) => x !== null).join(' · ');
}

/** Of one kept by quantity: *3.5 kg*, or that it is to be counted, and what there was before. */
export function cuantoTexto(i: Insumo, l: EnLugar): string {
  // ⚠️ Below nothing it is not 0: more went out than was written, and nobody knows how much there is.
  if (i.unidad === null || (l.real !== null && l.real < 0)) return ES.insumos.porContar;
  if (l.cantidad !== null) return cantidadTexto(l.cantidad, i.unidad);
  return l.antes === null ? ES.insumos.porContar : ES.insumos.antesHabia(cantidadTexto(l.antes, i.unidad));
}

/** One line of what was said of it. */
export function anotadoTexto(a: Anotado): string {
  if (a.estado !== null) return ES.insumos.estado[a.estado];
  if (a.cantidad === null || a.unidad === null) return '';
  const cuanto = cantidadTexto(a.cantidad, a.unidad);
  if (a.que === 'conteo') return ES.insumos.seConto(cuanto);
  return a.que === 'entrada' ? ES.insumos.entro(cuanto) : ES.insumos.salio(cuanto);
}

/** Under a count: what there should have been, only when it was not that. */
export function debiaTexto(a: Anotado): string | null {
  if (a.debia === null || a.cantidad === null || a.unidad === null || redondo(a.debia - a.cantidad) === 0) return null;
  // ⚠️ Below nothing there should have been nothing at all: what came in was never written.
  return a.debia < 0 ? ES.insumos.faltabaAnotar : ES.insumos.debia(cantidadTexto(a.debia, a.unidad));
}

/** What the orders took of it, a line each; none where they took nothing. */
export function enVentasTexto(l: Pick<Anotado, 'vendido' | 'cancelado' | 'unidad'>): readonly string[] {
  const { unidad } = l;
  if (unidad === null) return [];
  const linea = (cuanto: number | null, dice: (c: string) => string) => (cuanto === null || cuanto <= 0 ? [] : [dice(cantidadTexto(cuanto, unidad))]);
  return [...linea(l.vendido, ES.insumos.enVentas), ...linea(l.cancelado, ES.insumos.enCancelados)];
}

// ----------------------------------------------------------------------------
// What is made with it, and what of that is still being sold
// ----------------------------------------------------------------------------

export interface LoLleva {
  readonly que: QueNoHay;
  readonly id: string;
  readonly nombre: string;
  /** Its own *Hoy ya no hay*. */
  readonly hay: boolean;
}

/**
 * What she sells that takes it, in the order of her menu: dishes, a size only where its dish does not take it whatever the size,
 * and options. ⚠️ Left out what is not on sale, and what is out because something else is: here it could not be changed.
 */
export function loLlevan(i: Insumo, menu: Platillos | undefined, hoy: string): readonly LoLleva[] {
  if (menu === undefined || i.usadoEn.length === 0) return [];
  const lleva = (que: QueNoHay, id: string) => i.usadoEn.some((u) => u.de === que && u.id === id);
  const seVenden = menu.platillos.filter((p) => p.activo);
  const platillos = seVenden.flatMap((p): LoLleva[] => {
    const porque = porqueNoHay(menu, p, hoy);
    if (porque !== null && porque.kind !== 'marcado') return [];
    if (lleva('platillo', p.id)) return [{ que: 'platillo', id: p.id, nombre: p.nombre, hay: porque === null }];
    if (porque !== null) return [];
    return p.tamanos.filter((t) => lleva('tamano', t.id)).map((t) => ({ que: 'tamano', id: t.id, nombre: `${p.nombre} ${t.nombre}`, hay: t.noHay !== hoy }));
  });
  const opciones = menu.grupos
    .filter((g) => seVenden.some((p) => p.grupos.includes(g.id)))
    .flatMap((g) => g.opciones.filter((o) => lleva('opcion', o.id)).map((o): LoLleva => ({ que: 'opcion', id: o.id, nombre: o.nombre, hay: o.noHay !== hoy })));
  return [...platillos, ...opciones];
}

/** Under its name in the list. `sigue`: there is none of it, and something made with it is still being sold. */
export function loLlevanTexto(estado: EstadoDeInsumo | null, llevan: readonly LoLleva[]): { readonly sigue: boolean; readonly texto: string } | null {
  if (llevan.length === 0) return null;
  const siguen = estado === 'no_hay' ? llevan.filter((x) => x.hay) : [];
  if (siguen.length > 0) return { sigue: true, texto: ES.insumos.siguen(nombres(siguen)) };
  return { sigue: false, texto: ES.insumos.loLlevan(nombres(llevan)) };
}

// ----------------------------------------------------------------------------
// What is missing
// ----------------------------------------------------------------------------

/** There is none, then there is little. */
export function loQueFalta(insumos: Insumos, lugar: string | null): { readonly noHay: readonly Insumo[]; readonly poco: readonly Insumo[] } {
  const de = (estado: EstadoDeInsumo) => enSuLista(insumos).filter((i) => aqui(i, lugar).estado === estado);
  return { noHay: de('no_hay'), poco: de('poco') };
}

export function cuantosFaltan(insumos: Insumos, lugar: string | null): number {
  const { noHay, poco } = loQueFalta(insumos, lugar);
  return noHay.length + poco.length;
}

/** The list as it is sent: plain words, one a line. ⚠️ Nobody's name in it: who marked what is the kitchen's. */
export function listaParaMandar(insumos: Insumos, lugar: string | null, cocina: string, ahora: Date, sin: ReadonlySet<string> = new Set()): string {
  const { noHay, poco } = loQueFalta(insumos, lugar);
  const linea = (i: Insumo): string => {
    const l = aqui(i, lugar);
    const queda = i.unidad !== null && l.cantidad !== null && l.cantidad > 0 ? ES.insumos.quedan(cantidadTexto(l.cantidad, i.unidad)) : null;
    return `- ${i.nombre}${queda === null ? '' : ` (${queda})`}`;
  };
  const parte = (titulo: string, de: readonly Insumo[]): readonly string[] => {
    const van = de.filter((i) => !sin.has(i.id));
    return van.length === 0 ? [] : [`${titulo}\n${van.map(linea).join('\n')}`];
  };
  const dia = ahora.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
  return [ES.insumos.encabezado(cocina, dia), ...parte(ES.insumos.yaNoHay, noHay), ...parte(ES.insumos.quedaPoco, poco)].join('\n\n');
}

/** Its tile on *Hoy*; `null` while her list is empty, which draws its first time. */
export function insumosEnVivo(insumos: Insumos, lugar: string | null): EnVivo | null {
  const suyos = enSuLista(insumos);
  if (suyos.length === 0) return null;
  const { noHay, poco } = loQueFalta(insumos, lugar);
  const faltan = [...noHay, ...poco];
  if (faltan.length > 0) return { valor: ES.insumos.faltan(faltan.length), detalle: nombres(faltan), porHacer: noHay.length > 0 };
  const sinDecir = suyos.filter((i) => aqui(i, lugar).estado === null).length;
  return sinDecir === suyos.length
    ? { valor: ES.insumos.cuantos(suyos.length), detalle: ES.insumos.diQueHay, porHacer: false }
    : { valor: ES.insumos.nadaFalta, detalle: ES.insumos.enTuLista(suyos.length), porHacer: false };
}

function nombres(de: readonly { readonly nombre: string }[]): string {
  const dos = de.slice(0, 2).map((i) => i.nombre).join(', ');
  return de.length > 2 ? ES.insumos.yMas(dos, de.length - 2) : dos;
}

// ----------------------------------------------------------------------------
// What she typed
// ----------------------------------------------------------------------------

/** `normalize_name` (`0002`). */
const llano = (x: string): string => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

/** What she wrote, one a line or between commas; each once. */
export function nombresDe(escrito: string): readonly string[] {
  const vistos = new Set<string>();
  return escrito
    .split(/[\n,;]+/)
    .map((x) => x.replace(/^[\s\-•*]+/, '').replace(/\s+/g, ' ').trim())
    .filter((x) => {
      const clave = llano(x);
      if (clave === '' || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });
}

/**
 * What to save so that those names are on her list. ⚠️ One she had taken off comes back, with all that was said of it; one
 * already there is left as it is.
 */
export function paraAgregar(insumos: Insumos, nombresNuevos: readonly string[], id: () => string): readonly InsumoNuevo[] {
  return nombresNuevos.flatMap((nombre): InsumoNuevo[] => {
    const suyos = insumos.insumos.filter((i) => llano(i.nombre) === llano(nombre));
    if (suyos.some((i) => !i.guardado)) return [];
    const estaba = suyos[0];
    if (estaba !== undefined) return [{ id: estaba.id, nombre: estaba.nombre, unidad: estaba.unidad, porCantidad: estaba.porCantidad, guardado: false }];
    return [{ id: id(), nombre, unidad: null, porCantidad: false, guardado: false }];
  });
}

/** How a box of so many of this is read: *1,250* is 1.250 in kilos and litres, and a thousand of anything else. */
export const mideDe = (unidad: Unidad | null): 'cantidad' | 'peso' => (unidad === 'kg' || unidad === 'l' ? 'peso' : 'cantidad');

/** *1.5* or *1,5*, or `null`: not a quantity the database takes. */
export function cuantoDice(escrito: string, unidad: Unidad | null): number | null {
  const partes = /^(\d{1,6})(?:\.(\d{1,3}))?$/.exec((/\d\s+\d|\$/.test(escrito) ? null : sinComas(escrito, 3, mideDe(unidad) === 'peso')) ?? '');
  return partes === null ? null : Number(`${partes[1]}.${partes[2] ?? '0'}`);
}

export const LAS_UNIDADES = UNIDADES;

/** What the database did not keep, by the supply's name. */
export function rechazoTexto(r: Rechazo, insumos: Insumos | undefined): string {
  const nombre = insumos?.insumos.find((i) => r.reserva.startsWith(`${i.id}:`))?.nombre;
  return ES.insumos.noSeGuardo(nombre ?? null);
}
