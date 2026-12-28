import type { DeUnaCaja, Rechazo } from '@/api/cola';
import { juntasDe, type Caja, type CajaJunta, type Cajas, type Conteo, type Movimiento } from '@/api/caja';
import { NO_ES_DE_SU_PUESTO } from '@/api/poderes';
import { enUso, type LoQueUsa } from '@/api/servicios';
import { formatMXN } from '@/format/mxn';
import { construidos, type Elegible, type EnVivo } from '@/lib/loQueUsas';
import { fecha } from '@/lib/pedidos';
import type { PorPedir } from '@/lib/porAutorizar';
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
    if (cajas.some((c) => esSuya(c, id))) return cajas;
    return [...cajas, { id, lugar, nombre: nombre ?? ES.caja.titulo, abiertaEn: en, cerradaEn: null, fondo, abrio: null, movimientos: [], conteos: [], debe: null, juntas: [] }];
  }
  return cajas.map((c) => {
    if (!esSuya(c, e.caja)) return c;
    if (e.tipo === 'mueve') {
      const { id, que, monto, porque } = e.movimiento;
      if (c.movimientos.some((m) => m.id === id)) return c;
      return { ...c, movimientos: [...c.movimientos, { id, que, monto, porque, en, quien: null }], debe: c.debe === null ? null : c.debe + (que === 'entrada' ? monto : -monto) };
    }
    const { id, contado, cierra, nota } = e.conteo;
    if (c.conteos.some((x) => x.id === id)) return c;
    // Counted before they were joined, it closed the one it says and not the two (`0147`).
    const cede = juntasDe(c).some((j) => (j.caja === e.caja || (c.id === e.caja && (contado === 0 || siguio(c, en)))) && en < j.en);
    if (cierra && cede) {
      return { ...c, conteos: [...c.conteos, { id, cierra: false, contado, nota, en, quien: null, debia: null, diferencia: null, tarde: null, cerroLaOtra: true }] };
    }
    return { ...c, cerradaEn: cierra ? (c.cerradaEn ?? en) : c.cerradaEn, conteos: [...c.conteos, { id, cierra, contado, nota, en, quien: null, debia: null, diferencia: null, tarde: null, cerroLaOtra: false }] };
  });
}

/** Whether anything is written in one after a moment; whose of the two it was, the phone does not know, and the database says when it is sent. */
const siguio = (c: Caja, en: Date): boolean => c.movimientos.some((m) => m.en > en) || c.conteos.some((x) => x.en > en);

/** Whether what says that till is of this one: itself, or one joined with it. */
export const esSuya = (c: Caja, caja: string): boolean => c.id === caja || juntasDe(c).some((j) => j.caja === caja);

/** A till the database answered, in the place of the one read, and of those joined with it. */
export function conCaja(leidas: Cajas, caja: Caja): Cajas {
  const quedan = leidas.cajas.filter((c) => c.id === caja.id || !esSuya(caja, c.id));
  const estaba = quedan.some((c) => c.id === caja.id);
  return { ...leidas, cajas: estaba ? quedan.map((c) => (c.id === caja.id ? caja : c)) : [...quedan, caja] };
}

export const abiertas = (cajas: Cajas): readonly Caja[] => cajas.cajas.filter((c) => c.cerradaEn === null);

const cual = (c: Caja): string => `${c.lugar}:${c.nombre.trim().toLocaleLowerCase('es')}`;

/**
 * Those open at one place under one name, from the second on: two phones opened theirs with no signal. ⚠️ Nothing joins them on
 * its own — each may be a drawer with its own cash — but nobody goes on without knowing. Empty, as it nearly always is.
 */
export function repetidas(cajas: Cajas): readonly Caja[] {
  const suyas = abiertas(cajas);
  return suyas.filter((c) => suyas.filter((x) => cual(x) === cual(c)).length > 1);
}

/** The database joins none that closed longer ago than this. */
export const SE_JUNTA_MS = 7 * 86_400_000;

/**
 * Card 211: those that may be one drawer opened twice: one place, one name, both open at once, neither closed over a week ago. The
 * one opened first, first. ⚠️ Whether they are is hers to say: asked, never done.
 */
export function parejas(cajas: readonly Caja[], ahora: Date): readonly (readonly [Caja, Caja])[] {
  const pueden = cajas.filter((c) => c.cerradaEn === null || ahora.getTime() - c.cerradaEn.getTime() < SE_JUNTA_MS).sort((a, b) => a.abiertaEn.getTime() - b.abiertaEn.getTime());
  return pueden.flatMap((a, i) => pueden.slice(i + 1).filter((b) => cual(a) === cual(b) && (a.cerradaEn === null || b.abiertaEn < a.cerradaEn)).map((b) => [a, b] as const));
}

const cualDe = (c: Caja, ahora: Date): string => (c.abrio === null ? ES.caja.laAbierta(desdeTexto(c, ahora)) : ES.caja.laDe(c.abrio, desdeTexto(c, ahora)));

/** *la de Ana, desde las 9:10, y la de Luis, desde las 9:20*. */
export const parejaTexto = ([a, b]: readonly [Caja, Caja], ahora: Date): string => ES.caja.laUnaYLaOtra(cualDe(a, ahora), cualDe(b, ahora));

/** *La de Ana, desde las 9:10*. */
export function suyaTexto(c: Caja, ahora: Date): string {
  const dicha = c.abrio === null ? desdeTexto(c, ahora) : ES.caja.laDe(c.abrio, desdeTexto(c, ahora));
  return `${dicha.charAt(0).toLocaleUpperCase('es')}${dicha.slice(1)}`;
}

/** What waits for a PIN and touches the cash of these tills: money moved in one, or given back out of it. ⚠️ One that does not say its till is said too. */
export const esperanPin = (piden: readonly PorPedir[], cajas: readonly Caja[]): readonly PorPedir[] =>
  piden.filter((p) => p.permiso.que !== 'descuento' && p.envios.some((e) => !('caja' in e) || e.caja === undefined || cajas.some((c) => esSuya(c, e.caja as string))));

/** What a till comes to, for who may see it: its closing's difference; open, what should be there. */
export function resultadoTexto(c: Caja): string {
  const cierre = cierreDe(c);
  return (cierre === null ? null : diferenciaTexto(cierre)) ?? (c.debe === null ? ES.caja.sinEnviar : ES.caja.debeHaberTanto(formatMXN(c.debe)));
}

/** Its other counts, each with how far off it was: joining moves them too. */
export const conteosTexto = (c: Caja): readonly string[] =>
  c.conteos.filter((x) => !x.cierra).map((x) => [x.cerroLaOtra ? ES.caja.cerroLaOtra : ES.caja.conteoDeLas(clockOf(x.en)), ES.caja.contaste(formatMXN(x.contado)), diferenciaTexto(x)].filter((t) => t !== null).join(' · '));

/** *Se abrió dos veces: también Luis, a las 9:20, con $500*; then who joined them and when. */
export const juntaTexto = (j: CajaJunta, cuando: (en: Date) => string): readonly [string, string] => [
  ES.caja.tambienLaAbrio(j.abrio, cuando(j.abiertaEn), formatMXN(j.fondo)),
  ES.caja.lasJunto(j.quien, cuando(j.en)),
];

/** Joined one after another, only the last can be taken back; `null`, none. */
export const seSepara = (c: Caja): CajaJunta | null => juntasDe(c).find((j) => j.seSepara) ?? null;

/** *la de Ana, desde las 9:10; la de Luis, desde las 9:20*. */
export const cualesTexto = (varias: readonly Caja[], ahora: Date): string => varias.map((c) => ES.caja.laDe(c.abrio, desdeTexto(c, ahora))).join('; ');

/**
 * Its name; where another has the same, with whose it is and since when. ⚠️ TWO NEVER READ ALIKE: opened by one person in the
 * same minute, each says what it started with too, and at last its number.
 */
export function nombreDeCaja(c: Caja, varias: readonly Caja[], ahora: Date): string {
  if (!varias.some((x) => x.id === c.id)) return c.nombre;
  const suya = (x: Caja): string => `${x.nombre} · ${suyaTexto(x, ahora)}`;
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
  /** What had been charged with no till, that day, when this phone opened one at that place. */
  readonly fuera: { readonly dia: string; readonly monto: number; readonly lugar: string } | null;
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
  const f = typeof o.fuera === 'object' && o.fuera !== null ? (o.fuera as Record<string, unknown>) : {};
  const fuera = typeof f.dia === 'string' && typeof f.monto === 'number' && typeof f.lugar === 'string' ? { dia: f.dia, monto: f.monto, lugar: f.lugar } : null;
  return { lugar: dicho(o.lugar), elegida: dicho(o.elegida), avisado: dicho(o.avisado), fuera };
}

export function guardarDeAqui(store: DeviceStore | undefined, kitchenId: string, algo: Partial<DeAqui>): void {
  writeKey(store, CAJA_DE_AQUI + kitchenId, JSON.stringify({ ...deAqui(store, kitchenId), ...algo }));
}

/**
 * The cash of today that is in no till, to be said while none is open: with one open she counted it in, or it is in *Ventas*. ⚠️ Less what
 * there was when this phone opened one, which is not news after she closes it. ⚠️ Another place's is not taken off this one's.
 */
export function fueraDeCaja(cajas: Cajas, visto: DeAqui['fuera'], lugar: string | null): number | null {
  if (cajas.sinCaja === null || abiertas(cajas).length > 0) return null;
  const queda = cajas.sinCaja - (visto?.dia === cajas.dia && (lugar === null || visto.lugar === lugar) ? visto.monto : 0);
  return queda > 0 ? queda : null;
}

/**
 * The till this phone charges to: the only one open, or the one it chose. ⚠️ Said always, or a second opened meanwhile on another
 * phone would leave the sale with none. More than one and none chosen, nothing is said; `@/ui/AvisoDeCaja` asks.
 */
export function paraCobrar(cajas: Cajas | undefined, elegida: string | null): string | undefined {
  const suyas = cajas === undefined ? [] : abiertas(cajas);
  const suya = suyas.length > 1 ? suyas.find((c) => elegida !== null && esSuya(c, elegida)) : suyas[0];
  return suya === undefined ? undefined : laDeAqui(suya, elegida);
}

/**
 * The one this phone went by, though it is read inside another now (`0147`): what it charges and moves keeps saying which, so taking them
 * apart gives each its own.
 */
export const laDeAqui = (c: Caja, elegida: string | null): string => (elegida !== null && esSuya(c, elegida) ? elegida : c.id);

/** More than one is open and none is said: cash charged now would be of neither, and both counts would be off. */
export const faltaCual = (cajas: Cajas, elegida: string | null): boolean => abiertas(cajas).length > 1 && paraCobrar(cajas, elegida) === undefined;
