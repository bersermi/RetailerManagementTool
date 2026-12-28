// ============================================================================
// THE KITCHEN'S SCREEN, AS A CONTRACT WITH POSTGRES. Card 210 of the board, on `0136`. ⚠️ OFF FOR EVERYONE while
// Wera's switch `comandas` is off: `kitchen_tickets` then says `offered: false` and nothing of this is drawn.
// ⚠️ It is told no price and no total. Nothing here talks (`@/api/calls` does); what is drawn is `@/lib/comandas`'.
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { conMarcas, type Comanda, type Estacion, type LineaDeComanda, type Marca } from '@/lib/comandas';
import { ES } from '@/strings';

export const KITCHEN_TICKETS = 'kitchen_tickets';
export const MARK_LINES = 'mark_lines';
export const SAVE_STATIONS = 'save_stations';

export interface Comandas {
  readonly seOfrece: boolean;
  readonly estaciones: readonly Estacion[];
  readonly comandas: readonly Comanda[];
}

export const COMANDAS_KEY = ['cocina', 'comandas'] as const;
export function comandasKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...COMANDAS_KEY, userId ?? '', kitchenId ?? ''];
}

type Dicho = Record<string, unknown>;
function objeto(data: unknown): Dicho | null {
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Dicho) : null;
}
const palabra = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
/** `null` for none; `undefined` for one it cannot read. */
function momento(v: unknown): Date | null | undefined {
  if (v === null || v === undefined) return null;
  const d = typeof v === 'string' ? new Date(v) : null;
  return d === null || Number.isNaN(d.getTime()) ? undefined : d;
}
const palabras = (v: unknown): readonly string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function lineaFrom(data: unknown): LineaDeComanda | null {
  const l = objeto(data);
  if (l === null || typeof l.id !== 'string' || typeof l.name !== 'string' || typeof l.quantity !== 'number') return null;
  const [agregadaEn, hechaEn, canceladaEn] = [momento(l.added_at), momento(l.made_at), momento(l.cancelled_at)];
  if (agregadaEn === undefined || agregadaEn === null || hechaEn === undefined || canceladaEn === undefined) return null;
  return {
    id: l.id,
    nombre: l.name,
    tamano: palabra(l.size),
    cantidad: l.quantity,
    nota: palabra(l.note),
    opciones: palabras(l.choices),
    estacionId: palabra(l.station_id),
    agregadaEn,
    hechaEn,
    canceladaEn,
    porque: palabra(l.cancel_reason),
  };
}

/** ⚠️ One it cannot read is the whole answer unread: an order is never left out in silence. */
export function comandaFrom(data: unknown): Comanda | null {
  const c = objeto(data);
  if (c === null || typeof c.id !== 'string' || !Array.isArray(c.lines)) return null;
  const [tomadaEn, paraLas, entregadaEn, canceladaEn] = [momento(c.taken_at), momento(c.due_at), momento(c.delivered_at), momento(c.cancelled_at)];
  if (tomadaEn === undefined || tomadaEn === null || paraLas === undefined || entregadaEn === undefined || canceladaEn === undefined) return null;
  const lineas = c.lines.map(lineaFrom);
  if (lineas.some((l) => l === null)) return null;
  return {
    id: c.id,
    folio: palabra(c.folio) ?? '',
    canal: palabra(c.channel) ?? '',
    comer: palabra(c.eat) ?? '',
    etiqueta: palabra(c.label),
    nota: palabra(c.note),
    mesas: palabras(c.tables),
    ...(typeof c.location_id === 'string' ? { lugar: c.location_id } : null),
    tomadaEn,
    paraLas,
    entregadaEn,
    canceladaEn,
    porque: palabra(c.cancel_reason),
    lineas: lineas as LineaDeComanda[],
  };
}

export function estacionesFrom(data: unknown): readonly Estacion[] | undefined {
  if (!Array.isArray(data)) return undefined;
  const todas = data.map((x) => {
    const e = objeto(x);
    return e === null || typeof e.id !== 'string' || typeof e.name !== 'string' ? null : { id: e.id, nombre: e.name, categorias: palabras(e.categories) };
  });
  return todas.some((e) => e === null) ? undefined : (todas as Estacion[]);
}

export function comandasFrom(data: unknown): Comandas | undefined {
  const r = objeto(data);
  const estaciones = estacionesFrom(r?.stations);
  if (r === null || typeof r.offered !== 'boolean' || estaciones === undefined || !Array.isArray(r.tickets)) return undefined;
  const comandas = r.tickets.map(comandaFrom);
  return comandas.some((c) => c === null) ? undefined : { seOfrece: r.offered, estaciones, comandas: comandas as Comanda[] };
}

export interface MarkLinesArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_mark: { readonly lines: readonly string[]; readonly made: boolean; readonly at: string };
}
/** ⚠️ The lines she saw, by name, never *all*: one added while she tapped is not made. */
export function markLinesArgs(kitchenId: string, marca: Marca, at: string): MarkLinesArgs {
  return { p_workspace_id: kitchenId, p_order_id: marca.pedido, p_mark: { lines: marca.lineas, made: marca.hecho, at } };
}

/** A tap as the phone wrote it down, read back. */
export function marcaOf(data: unknown): Marca | null {
  const m = objeto(data);
  if (m === null || typeof m.pedido !== 'string' || typeof m.hecho !== 'boolean') return null;
  const lineas = palabras(m.lineas);
  return lineas.length === 0 ? null : { pedido: m.pedido, lineas, hecho: m.hecho };
}

/** The answer drawn before everything is read again. */
export function conComanda(comandas: Comandas | undefined, comanda: Comanda): Comandas | undefined {
  return comandas === undefined ? undefined : { ...comandas, comandas: comandas.comandas.map((c) => (c.id === comanda.id ? comanda : c)) };
}

/** The read with what waits on this phone laid over it. */
export function comandasConCola(comandas: Comandas, envios: readonly { readonly marca: Marca; readonly en: string }[]): Comandas {
  return envios.length === 0 ? comandas : { ...comandas, comandas: conMarcas(comandas.comandas, envios.map(({ marca, en }) => ({ marca, en: new Date(en) }))) };
}

export function estacionesPayload(estaciones: readonly Estacion[]): readonly Record<string, unknown>[] {
  return estaciones.map((e) => ({ id: e.id, name: e.nombre.trim(), categories: e.categorias }));
}

export function estacionesErrorMessage(thrown: unknown): string {
  const { code, message } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown; message?: unknown };
  if (code === 'TD024') return ES.comandas.apagado;
  if (code === '42501' && typeof message === 'string' && !/permission denied|authenticated caller/.test(message)) return ES.estaciones.noPuedes;
  return apiErrorKey(thrown) === 'revisar' ? ES.estaciones.revisa : apiErrorMessage(thrown);
}
