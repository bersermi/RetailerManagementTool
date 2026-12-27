import type { DeUnaCaja, Rechazo } from '@/api/cola';
import type { Caja, Cajas, Conteo, Movimiento } from '@/api/caja';
import { NO_ES_DE_SU_PUESTO } from '@/api/poderes';
import { enUso, type LoQueUsa } from '@/api/servicios';
import { formatMXN } from '@/format/mxn';
import { construidos, type Elegible, type EnVivo } from '@/lib/loQueUsas';
import { fecha } from '@/lib/pedidos';
import { readKey, writeKey, type DeviceStore } from '@/lib/store';
import { clockOf, momentOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *CAJA*, PURE: which tills are drawn, what waits laid over them, the bills counted, and what this phone keeps of them.
// Cards 156 and 157 of the board, on `0124` (`@/api/caja`). `test/caja.test.ts` pins it.
//
// ⚠️ NOTHING HERE ADDS UP WHAT SHOULD BE THERE: that is the database's, and only for who may see it. A count that waits
// on the phone has no difference yet, and the screen says so.
// ⚠️ SELLING NEVER WAITS FOR A TILL: with none open, *Vender* says it once a day and goes on.
// ============================================================================

/** Her kitchen uses it AND this build carries it: unread, no. */
export function usaCaja(loQueUsa: LoQueUsa | undefined, hechos: readonly Elegible[] = construidos()): boolean {
  return loQueUsa !== undefined && hechos.includes('caja') && enUso(loQueUsa).includes('caja');
}

/** Her tills with what waits on this phone laid over them. */
export function cajasConCola(leidas: Cajas, envios: readonly DeUnaCaja[]): Cajas {
  if (envios.length === 0) return leidas;
  return { ...leidas, cajas: envios.reduce(conEnvio, leidas.cajas) };
}

function conEnvio(cajas: readonly Caja[], e: DeUnaCaja): readonly Caja[] {
  const en = new Date(e.en);
  if (e.tipo === 'abre') {
    const { id, lugar, nombre, fondo } = e.nueva;
    if (cajas.some((c) => c.id === id)) return cajas;
    return [...cajas, { id, lugar, nombre: nombre ?? ES.caja.titulo, abiertaEn: en, cerradaEn: null, fondo, abrio: null, movimientos: [], conteos: [], debe: null }];
  }
  return cajas.map((c) => {
    if (c.id !== e.caja) return c;
    if (e.tipo === 'mueve') {
      const { id, que, monto, porque } = e.movimiento;
      if (c.movimientos.some((m) => m.id === id)) return c;
      return { ...c, movimientos: [...c.movimientos, { id, que, monto, porque, en, quien: null }], debe: c.debe === null ? null : c.debe + (que === 'entrada' ? monto : -monto) };
    }
    const { id, contado, cierra, nota } = e.conteo;
    if (c.conteos.some((x) => x.id === id)) return c;
    return { ...c, cerradaEn: cierra ? (c.cerradaEn ?? en) : c.cerradaEn, conteos: [...c.conteos, { id, cierra, contado, nota, en, quien: null, debia: null, diferencia: null, tarde: null }] };
  });
}

/** A till the database answered, in the place of the one read. */
export function conCaja(leidas: Cajas, caja: Caja): Cajas {
  const estaba = leidas.cajas.some((c) => c.id === caja.id);
  return { ...leidas, cajas: estaba ? leidas.cajas.map((c) => (c.id === caja.id ? caja : c)) : [...leidas.cajas, caja] };
}

export const abiertas = (cajas: Cajas): readonly Caja[] => cajas.cajas.filter((c) => c.cerradaEn === null);

/**
 * Those open at one place under one name, from the second on: two phones opened theirs with no signal. ⚠️ Nothing joins them —
 * each may be a drawer with its own cash — but nobody goes on without knowing. Empty, as it nearly always is.
 */
export function repetidas(cajas: Cajas): readonly Caja[] {
  const suyas = abiertas(cajas);
  const cual = (c: Caja) => `${c.lugar}:${c.nombre.trim().toLocaleLowerCase('es')}`;
  return suyas.filter((c) => suyas.filter((x) => cual(x) === cual(c)).length > 1);
}

/** *la de Ana, desde las 9:10; la de Luis, desde las 9:20*. */
export const cualesTexto = (varias: readonly Caja[], ahora: Date): string => varias.map((c) => ES.caja.laDe(c.abrio, desdeTexto(c, ahora))).join('; ');

/**
 * Its name; where another has the same, with whose it is and since when. ⚠️ TWO NEVER READ ALIKE: opened by one person in the
 * same minute, each says what it started with too, and at last its number.
 */
export function nombreDeCaja(c: Caja, varias: readonly Caja[], ahora: Date): string {
  if (!varias.some((x) => x.id === c.id)) return c.nombre;
  const suya = (x: Caja): string => {
    const dicha = x.abrio === null ? desdeTexto(x, ahora) : ES.caja.laDe(x.abrio, desdeTexto(x, ahora));
    return `${x.nombre} · ${dicha.charAt(0).toLocaleUpperCase('es')}${dicha.slice(1)}`;
  };
  const conFondo = (x: Caja): string => (x.fondo === null ? suya(x) : ES.caja.conSuFondo(suya(x), formatMXN(x.fondo)));
  const iguales = (dice: (x: Caja) => string) => varias.filter((x) => dice(x) === dice(c));
  if (iguales(suya).length < 2) return suya(c);
  const siguen = iguales(conFondo);
  // By their id, so each keeps its number on every phone.
  return siguen.length < 2 ? conFondo(c) : ES.caja.laEnesima(conFondo(c), siguen.map((x) => x.id).sort().indexOf(c.id) + 1);
}

/** Those closed today, the latest first. ⚠️ A copy read another day says nothing of today. */
export function cerradasHoy(cajas: Cajas, ahora: Date): readonly Caja[] {
  const hoy = fecha(ahora);
  return cajas.cajas.filter((c) => c.cerradaEn !== null && fecha(c.cerradaEn) === hoy).sort((a, b) => (b.cerradaEn as Date).getTime() - (a.cerradaEn as Date).getTime());
}

/** What happened in one, the latest first. */
export type Suceso = { readonly mueve: Movimiento } | { readonly cuenta: Conteo };
export function sucesosDe(caja: Caja): readonly Suceso[] {
  const en = (s: Suceso): number => ('mueve' in s ? s.mueve.en : s.cuenta.en).getTime();
  return [...caja.movimientos.map((mueve) => ({ mueve })), ...caja.conteos.map((cuenta) => ({ cuenta }))].sort((a, b) => en(b) - en(a));
}

/** The count that closed it. */
export const cierreDe = (caja: Caja): Conteo | null => caja.conteos.find((c) => c.cierra) ?? null;

/** *Cuadra*, *Faltan $20*, *Sobran $20*, or `null` where the difference is not hers to see or not known yet. */
export function diferenciaTexto(conteo: Pick<Conteo, 'diferencia'>): string | null {
  if (conteo.diferencia === null) return null;
  if (conteo.diferencia === 0) return ES.caja.cuadra;
  return conteo.diferencia < 0 ? ES.caja.faltan(formatMXN(-conteo.diferencia)) : ES.caja.sobran(formatMXN(conteo.diferencia));
}

/** *desde las 9:10*, with its day when it was not opened today. */
export const desdeTexto = (caja: Caja, ahora: Date): string => (fecha(caja.abiertaEn) === fecha(ahora) ? ES.caja.desdeLas(clockOf(caja.abiertaEn)) : ES.caja.desde(momentOf(caja.abiertaEn, ahora)));

/** Its tile on *Hoy*. */
export function cajaEnVivo(cajas: Cajas, ahora: Date): EnVivo {
  const suyas = abiertas(cajas);
  const una = suyas[0];
  if (una !== undefined) return { valor: suyas.length === 1 ? ES.caja.abierta : ES.caja.variasAbiertas(suyas.length), detalle: desdeTexto(una, ahora), porHacer: false };
  const ultima = cerradasHoy(cajas, ahora)[0];
  if (ultima !== undefined) return { valor: ES.caja.cerrada, detalle: ES.caja.aLas(clockOf(ultima.cerradaEn as Date)), porHacer: false };
  return { valor: ES.caja.sinAbrir, detalle: ES.caja.abreConFondo, porHacer: false };
}

/** What the database did not keep of what she did, said with its amount when it was money. */
export function rechazoTexto(r: Rechazo): string {
  if (r.codigo === NO_ES_DE_SU_PUESTO) return r.tipo === 'mueve' && r.monto !== undefined ? ES.caja.loAnotaQuienLleva(formatMXN(r.monto)) : ES.caja.loHaceQuienLleva;
  if (r.resultado === 'abierta') return ES.caja.yaHabia;
  if (r.resultado !== 'cerrada') return ES.caja.noSeGuardo;
  return r.tipo === 'mueve' ? ES.caja.yaCerradaMovimiento(r.monto === undefined ? '' : formatMXN(r.monto)) : ES.caja.yaCerradaConteo;
}

// ---- the count ----

/** Bills and coins, in centavos, as they are sorted on the table. */
export const BILLETES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50] as const;

/** How many of each she typed, added up; `null` while one of them is not a number of pieces. */
export function sumaDe(piezas: Readonly<Partial<Record<number, string>>>): number | null {
  let suma = 0;
  for (const valor of BILLETES) {
    const dicho = (piezas[valor] ?? '').trim();
    if (dicho === '') continue;
    if (!/^\d{1,4}$/.test(dicho)) return null;
    suma += valor * Number(dicho);
  }
  return suma;
}

/** The database refuses a reason that holds a card's or an account's number (`servicio.order_reason`): said before it is sent. */
export const pareceCuenta = (porque: string): boolean => /\d{13}/.test(porque.replace(/[^0-9\p{L}]/gu, ''));

// ---- a count half done ----

/** What she had written of it. `total`: she went for one figure, and this is it. */
export interface Contando {
  readonly piezas: Readonly<Partial<Record<number, string>>>;
  readonly total: string | null;
  readonly nota: string;
}
export const SIN_CONTAR: Contando = { piezas: {}, total: null, nota: '' };

export const algoContado = (c: Contando): boolean => c.nota.trim() !== '' || (c.total ?? '').trim() !== '' || BILLETES.some((b) => (c.piezas[b] ?? '').trim() !== '');

/** Read back from the phone; anything that is not whole is nothing. */
export function contandoOf(v: unknown): Contando | null {
  if (typeof v !== 'object' || v === null) return null;
  const { piezas, total, nota } = v as Record<string, unknown>;
  if (typeof piezas !== 'object' || piezas === null || (total !== null && typeof total !== 'string') || typeof nota !== 'string') return null;
  const suyas = Object.fromEntries(BILLETES.map((b) => [b, (piezas as Record<string, unknown>)[b]]).filter(([, x]) => typeof x === 'string'));
  return { piezas: suyas, total, nota };
}

// ---- what this phone keeps ----

export const CAJA_DE_AQUI = 'cocina.caja.';

interface DeAqui {
  /** Her place, so a till is opened with no signal after a restart. */
  readonly lugar: string | null;
  /** The till this phone charges to while more than one is open. */
  readonly elegida: string | null;
  /** The day *Vender* last said that none is open. */
  readonly avisado: string | null;
}

export function deAqui(store: DeviceStore | undefined, kitchenId: string): DeAqui {
  let o: Record<string, unknown> = {};
  try {
    const leido: unknown = JSON.parse(readKey(store, CAJA_DE_AQUI + kitchenId) ?? '{}');
    if (typeof leido === 'object' && leido !== null) o = leido as Record<string, unknown>;
  } catch {
    // Not readable: nothing kept.
  }
  const dicho = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null);
  return { lugar: dicho(o.lugar), elegida: dicho(o.elegida), avisado: dicho(o.avisado) };
}

export function guardarDeAqui(store: DeviceStore | undefined, kitchenId: string, algo: Partial<DeAqui>): void {
  writeKey(store, CAJA_DE_AQUI + kitchenId, JSON.stringify({ ...deAqui(store, kitchenId), ...algo }));
}

/**
 * The till this phone charges to: the only one open, or the one it chose. ⚠️ Said always, or a second opened meanwhile on another
 * phone would leave the sale with none. More than one and none chosen, nothing is said; `@/ui/AvisoDeCaja` asks.
 */
export function paraCobrar(cajas: Cajas | undefined, elegida: string | null): string | undefined {
  const suyas = cajas === undefined ? [] : abiertas(cajas);
  return (suyas.length > 1 ? suyas.find((c) => c.id === elegida) : suyas[0])?.id;
}

/** More than one is open and none is said: cash charged now would be of neither, and both counts would be off. */
export const faltaCual = (cajas: Cajas, elegida: string | null): boolean => abiertas(cajas).length > 1 && paraCobrar(cajas, elegida) === undefined;
