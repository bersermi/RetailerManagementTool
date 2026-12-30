// ============================================================================
// WHAT IS STILL TO BE MADE, as the kitchen's screen draws it. Card 210 of the board. Pure: `test/comandas.test.ts`.
//
// ⚠️ THE CLOCK COUNTS FROM WHAT IS STILL TO MAKE, not from when they sat: a flan asked for after forty minutes is
// new. One for an hour of its own (*para las 14:15*) is late when that hour passes, not before.
// ⚠️ NOTHING IS LOST FOR WANT OF A STATION: a dish that belongs to none, or to one she took off, is at every one.
// ⚠️ WHAT WAS CANCELLED STAYS IN SIGHT, struck through, if it was not made: somebody may have it on the fire.
// ============================================================================

import type { Comandas } from '@/api/comandas';
import type { EnVivo } from '@/lib/loQueUsas';
import { diaConMes } from '@/format/dia';
import { clockOf } from '@/lib/ventana';
import { mesaDicha } from '@/lib/plano';
import { ES } from '@/strings';

export interface LineaDeComanda {
  readonly id: string;
  readonly nombre: string;
  readonly tamano: string | null;
  readonly cantidad: number;
  readonly nota: string | null;
  readonly opciones: readonly string[];
  readonly estacionId: string | null;
  readonly agregadaEn: Date;
  readonly hechaEn: Date | null;
  readonly canceladaEn: Date | null;
  readonly porque: string | null;
}

export interface Comanda {
  readonly id: string;
  readonly folio: string;
  readonly canal: string;
  readonly comer: string;
  readonly etiqueta: string | null;
  readonly nota: string | null;
  readonly mesas: readonly string[];
  /** Which of her places it is of (card 226). */
  readonly lugar?: string;
  readonly tomadaEn: Date;
  readonly paraLas: Date | null;
  readonly entregadaEn: Date | null;
  readonly canceladaEn: Date | null;
  readonly porque: string | null;
  readonly lineas: readonly LineaDeComanda[];
}

export interface Estacion {
  readonly id: string;
  readonly nombre: string;
  readonly categorias: readonly string[];
}

/** One tap: these lines of this order are made, or are not. */
export interface Marca {
  readonly pedido: string;
  readonly lineas: readonly string[];
  readonly hecho: boolean;
}

/** After this it is late; and in the last of it, close to. */
export const TARDE_MIN = 10;
export const PRONTO_MIN = 5;
/** How long a whole order cancelled stays in sight. */
export const CANCELADA_MIN = 10;

const MIN = 60_000;

// ---- which lines, at which station ----

/** `null`: every one. */
export function lineasEn(c: Comanda, estacion: string | null, estaciones: readonly Estacion[]): readonly LineaDeComanda[] {
  if (estacion === null) return c.lineas;
  return c.lineas.filter((l) => l.estacionId === null || l.estacionId === estacion || !estaciones.some((e) => e.id === l.estacionId));
}

const igual = (a: LineaDeComanda, b: LineaDeComanda) =>
  a.nombre === b.nombre && a.tamano === b.tamano && a.nota === b.nota && a.opciones.join('|') === b.opciones.join('|');

/** What is drawn of it: ⚠️ one whose price was put right, or one less of it, is the same food and is not struck through. */
export function lineasVisibles(lineas: readonly LineaDeComanda[]): readonly LineaDeComanda[] {
  const vivas = lineas.filter((l) => l.canceladaEn === null);
  return lineas.filter((l) => l.canceladaEn === null || (l.hechaEn === null && !(l.porque === null && vivas.some((v) => igual(v, l)))));
}

export const porHacer = (lineas: readonly LineaDeComanda[]): readonly LineaDeComanda[] => lineas.filter((l) => l.canceladaEn === null && l.hechaEn === null);
export const hechas = (lineas: readonly LineaDeComanda[]): readonly LineaDeComanda[] => lineas.filter((l) => l.canceladaEn === null && l.hechaEn !== null);

// ---- the clock ----

export type Prisa = 'bien' | 'pronto' | 'tarde';
export interface Reloj {
  readonly minutos: number;
  readonly limite: Date;
  readonly prisa: Prisa;
}

export function relojDe(c: Comanda, lineas: readonly LineaDeComanda[], ahora: Date): Reloj {
  const faltan = porHacer(lineas);
  const desde = Math.min(...(faltan.length === 0 ? lineas : faltan).map((l) => l.agregadaEn.getTime()), Number.MAX_SAFE_INTEGER);
  const inicio = desde === Number.MAX_SAFE_INTEGER ? c.tomadaEn.getTime() : desde;
  // ⚠️ What was asked for after that hour had passed has a clock of its own.
  const limite = c.paraLas !== null && inicio < c.paraLas.getTime() ? c.paraLas.getTime() : inicio + TARDE_MIN * MIN;
  const falta = limite - ahora.getTime();
  return {
    minutos: Math.max(0, Math.floor((ahora.getTime() - inicio) / MIN)),
    limite: new Date(limite),
    prisa: falta <= 0 ? 'tarde' : falta <= PRONTO_MIN * MIN ? 'pronto' : 'bien',
  };
}

// ---- the board ----

export interface EnPantalla {
  readonly comanda: Comanda;
  readonly lineas: readonly LineaDeComanda[];
  readonly reloj: Reloj;
  /** Cancelled whole, with something of it still to make. */
  readonly cancelada: boolean;
}

/** What a station has to make: what is due first, first. */
export function tablero(comandas: readonly Comanda[], estacion: string | null, estaciones: readonly Estacion[], ahora: Date): readonly EnPantalla[] {
  return comandas
    .filter((c) => c.entregadaEn === null)
    .map((c): EnPantalla => {
      const suyas = lineasEn(c, estacion, estaciones);
      return { comanda: c, lineas: lineasVisibles(suyas), reloj: relojDe(c, suyas, ahora), cancelada: c.canceladaEn !== null };
    })
    .filter(({ comanda, lineas, cancelada }) =>
      porHacer(lineas).length === 0 ? false : !cancelada || ahora.getTime() - (comanda.canceladaEn as Date).getTime() < CANCELADA_MIN * MIN,
    )
    .sort((a, b) => a.reloj.limite.getTime() - b.reloj.limite.getTime() || a.comanda.tomadaEn.getTime() - b.comanda.tomadaEn.getTime() || (a.comanda.id < b.comanda.id ? -1 : 1));
}

/** What a station finished and is still here, the last first: to put one back. ⚠️ Handed over, it is not the kitchen's any more. */
export function terminadas(comandas: readonly Comanda[], estacion: string | null, estaciones: readonly Estacion[]): readonly EnPantalla[] {
  const ultima = (lineas: readonly LineaDeComanda[]) => Math.max(...hechas(lineas).map((l) => (l.hechaEn as Date).getTime()));
  return comandas
    .filter((c) => c.canceladaEn === null && c.entregadaEn === null)
    .map((c) => ({ c, lineas: lineasVisibles(lineasEn(c, estacion, estaciones)) }))
    .filter(({ lineas }) => porHacer(lineas).length === 0 && 0 < hechas(lineas).length)
    .sort((a, b) => ultima(b.lineas) - ultima(a.lineas))
    .map(({ c, lineas }) => ({ comanda: c, lineas, reloj: relojDe(c, lineas, new Date(ultima(lineas))), cancelada: false }));
}

/** ⚠️ Read from left to right, however long each one is: the first `columnas` on top. */
export function enColumnas<T>(cosas: readonly T[], columnas: number): readonly (readonly T[])[] {
  const n = Math.max(1, columnas);
  return Array.from({ length: n }, (_, i) => cosas.filter((__, j) => j % n === i));
}

// ---- what waits on this phone ----

/** The read with her taps laid over it, as the database will keep them. */
export function conMarcas(comandas: readonly Comanda[], marcas: readonly { readonly marca: Marca; readonly en: Date }[]): readonly Comanda[] {
  if (marcas.length === 0) return comandas;
  return comandas.map((c) => {
    const suyas = marcas.filter((m) => m.marca.pedido === c.id);
    if (suyas.length === 0 || c.canceladaEn !== null) return c;
    const lineas = suyas.reduce<readonly LineaDeComanda[]>(
      (ls, { marca, en }) => ls.map((l) => (l.canceladaEn !== null || !marca.lineas.includes(l.id) ? l : { ...l, hechaEn: marca.hecho ? (l.hechaEn ?? en) : null })),
      c.lineas,
    );
    return { ...c, lineas };
  });
}

// ---- the words ----

/** Asked for, for a day after this one. */
export const esOtroDia = (c: Pick<Comanda, 'paraLas'>, ahora: Date): boolean => c.paraLas !== null && c.paraLas.getTime() > ahora.getTime() && c.paraLas.toDateString() !== ahora.toDateString();

/** *Mesa 4*, *Para llevar*, *Recoger*; with whose it is. */
export function deQuien(c: Comanda): string {
  const t = ES.comandas;
  const donde = 0 < c.mesas.length ? c.mesas.map(mesaDicha).join(', ') : ((t.comer as Readonly<Record<string, string>>)[c.comer] ?? t.comer.llevar);
  const app = (t.app as Readonly<Record<string, string>>)[c.canal];
  return [donde, c.etiqueta, app].filter((x) => x !== null && x !== undefined && x !== '').join(' · ');
}

/** *12 min*, or *14:15* for one with its hour; ⚠️ one for another day says which, *Mié 6 de enero, 9:00*, or it would be made today. */
export function relojTexto(c: Comanda, reloj: Reloj, ahora: Date): string {
  if (c.paraLas !== null && c.paraLas.getTime() === reloj.limite.getTime()) return esOtroDia(c, ahora) ? ES.comandas.elDia(diaConMes(c.paraLas), clockOf(c.paraLas)) : clockOf(c.paraLas);
  if (reloj.minutos < 1) return ES.sala.ahora;
  return reloj.minutos < 60 ? ES.sala.minutos(reloj.minutos) : ES.sala.horas(Math.floor(reloj.minutos / 60), String(reloj.minutos % 60).padStart(2, '0'));
}

/** *Media orden · Tinga · sin cebolla*, or `null`. */
export function detalleDe(l: LineaDeComanda): string | null {
  const d = [l.tamano, ...l.opciones].filter((x): x is string => x !== null && x !== '').join(' · ');
  return d === '' ? null : d;
}

// ---- her stations ----

export interface EstacionEditada {
  readonly id: string;
  readonly nombre: string;
}

export type FallaDeEstaciones = 'faltaNombre' | 'repetida' | null;
export function revisarEstaciones(estaciones: readonly EstacionEditada[]): FallaDeEstaciones {
  const nombres = estaciones.map((e) => e.nombre.trim().toLowerCase());
  return nombres.includes('') ? 'faltaNombre' : new Set(nombres).size !== nombres.length ? 'repetida' : null;
}

/** Its tile on *Hoy*: how many are still to make. */
export function comandasEnVivo({ comandas, estaciones }: Comandas, ahora: Date): EnVivo {
  const faltan = tablero(comandas, null, estaciones, ahora).length;
  return { valor: faltan === 0 ? ES.comandas.nada : ES.comandas.faltan(faltan), detalle: ES.comandas.enHoy, porHacer: false };
}
