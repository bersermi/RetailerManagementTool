// ============================================================================
// HER TABLES, AS A CONTRACT WITH POSTGRES. Card 196 of the board, on `0133`: her areas and tables,
// where each one stands, and saving them whole. ⚠️ OFF FOR EVERYONE while Wera's switch `mesas` is off:
// `kitchen_tables` then says `offered: false` and nothing of this is drawn.
//
// ⚠️ THE PLAN IS SAVED WHOLE, WITH THE VERSION SHE HAD BEFORE HER: when somebody else changed it
// meanwhile nothing is written and theirs comes back, so nobody's table is taken off by accident.
// Drawing it is `@/lib/plano`'s; nothing here talks (`@/api/calls` does).
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { acomodar, mesaDicha, type Mesa, type Plano, type Zona } from '@/lib/plano';
import { salaCon, type PasoDeMesa, type Sentada } from '@/lib/sala';
import { ES } from '@/strings';

export const KITCHEN_TABLES = 'kitchen_tables';
export const SAVE_TABLES = 'save_tables';

/** There are people at a table she takes off: `details` names them. */
export const HAY_GENTE = 'TD041';

export const OPEN_SITTING = 'open_sitting';
export const CHANGE_SITTING = 'change_sitting';

export interface Mesas {
  readonly seOfrece: boolean;
  /** One for each place where she works, in their order. */
  readonly planos: readonly Plano[];
  /** Card 197: who is at a table now. ⚠️ Read with `?? []`: a copy kept by an older build has none. */
  readonly sentadas?: readonly Sentada[];
}

export const MESAS_KEY = ['cocina', 'mesas'] as const;
export function mesasKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...MESAS_KEY, userId ?? '', kitchenId ?? ''];
}

function objeto(data: unknown): Record<string, unknown> | null {
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

const entero = (n: unknown): number | null => (typeof n === 'number' && Number.isInteger(n) && 0 <= n ? n : null);

function mesaFrom(data: unknown): Mesa | null {
  const m = objeto(data);
  if (m === null || typeof m.id !== 'string' || typeof m.name !== 'string') return null;
  return { id: m.id, nombre: m.name, lugares: entero(m.seats), x: entero(m.x), y: entero(m.y) };
}

function zonaFrom(data: unknown): Zona | null {
  const z = objeto(data);
  if (z === null || typeof z.id !== 'string' || typeof z.name !== 'string' || !Array.isArray(z.tables)) return null;
  const mesas = z.tables.map(mesaFrom);
  if (mesas.some((m) => m === null)) return null;
  return { id: z.id, nombre: z.name, mesas: acomodar(mesas as Mesa[]) };
}

/** One place's plan, or `null`: ⚠️ one it cannot read is never drawn as empty, or saving would take off her tables. */
export function planoFrom(data: unknown): Plano | null {
  const p = objeto(data);
  if (p === null || typeof p.location_id !== 'string' || !Array.isArray(p.areas)) return null;
  const zonas = p.areas.map(zonaFrom);
  if (zonas.some((z) => z === null)) return null;
  return { lugarId: p.location_id, version: typeof p.version === 'string' ? p.version : null, zonas: zonas as Zona[] };
}

export function mesasFrom(data: unknown): Mesas | undefined {
  const e = objeto(data);
  if (e === null || typeof e.offered !== 'boolean' || !Array.isArray(e.places)) return undefined;
  const planos = e.places.map(planoFrom);
  if (planos.some((p) => p === null)) return undefined;
  const sentadas = (Array.isArray(e.sittings) ? e.sittings : []).map(sentadaFrom);
  if (sentadas.some((s) => s === null)) return undefined;
  return { seOfrece: e.offered, planos: planos as Plano[], sentadas: sentadas as Sentada[] };
}

// ---- card 197: the people at them ----

const PESOS = /^(\d{1,10})\.(\d{2})$/;
/** ⚠️ Money travels as text; a sitting of `0134` alone says none, and that is 0. */
function centavos(v: unknown): number | null {
  if (v === undefined) return 0;
  const m = typeof v === 'string' ? PESOS.exec(v) : null;
  return m === null ? null : Number(m[1]) * 100 + Number(m[2]);
}

function momento(v: unknown): Date | null {
  const d = typeof v === 'string' ? new Date(v) : null;
  return d === null || Number.isNaN(d.getTime()) ? null : d;
}

/** ⚠️ One it cannot read is the whole answer unread: a table with people is never drawn as free. */
export function sentadaFrom(data: unknown): Sentada | null {
  const s = objeto(data);
  const desde = momento(s?.opened_at);
  if (s === null || desde === null || typeof s.id !== 'string' || typeof s.location_id !== 'string' || !Array.isArray(s.tables)) return null;
  if (s.tables.some((m) => typeof m !== 'string')) return null;
  const [total, debe, porDevolver] = [centavos(s.total), centavos(s.due), centavos(s.to_return)];
  if (total === null || debe === null || porDevolver === null) return null;
  return {
    id: s.id,
    lugarId: s.location_id,
    mesas: s.tables as string[],
    personas: entero(s.people),
    desde,
    con: typeof s.joined_into === 'string' ? s.joined_into : null,
    juntadaSola: s.joined_alone === true,
    pedidos: entero(s.orders) ?? 0,
    total,
    debe,
    porDevolver,
    pidioEn: momento(s.asked_at),
    esperan: entero(s.waiting) ?? 0,
  };
}

export interface OpenSittingArgs {
  readonly p_workspace_id: string;
  readonly p_sitting: Record<string, unknown>;
}
export interface ChangeSittingArgs {
  readonly p_workspace_id: string;
  readonly p_sitting_id: string;
  readonly p_change: Record<string, unknown>;
}

/** ⚠️ Always with its moment: she already sat them, so the database keeps it and joins them to who was there. */
export function openSittingArgs(kitchenId: string, paso: Extract<PasoDeMesa, { que: 'abrir' }>, at: string): OpenSittingArgs {
  return { p_workspace_id: kitchenId, p_sitting: { id: paso.sentada, location_id: paso.lugarId, tables: paso.mesas, people: paso.personas, at } };
}

export function changeSittingArgs(kitchenId: string, paso: Exclude<PasoDeMesa, { que: 'abrir' }>, at: string): ChangeSittingArgs {
  const suyo =
    paso.que === 'mover' ? { tables: paso.mesas }
    : paso.que === 'separar' ? (paso.mesas === null ? {} : { tables: paso.mesas })
    : paso.que === 'juntar' ? { with: paso.con }
    : paso.que === 'personas' ? { people: paso.personas }
    : {};
  return { p_workspace_id: kitchenId, p_sitting_id: paso.sentada, p_change: { id: paso.id, kind: paso.que, ...suyo, at } };
}

/** Why a tap was not kept: somebody got there first. A word newer than this build reads as `otro`. */
export type PorQueNoMesa = 'ocupada' | 'libre' | 'abierta' | 'sola' | 'otro';
export interface MesaGuardada {
  readonly hecho: boolean;
  readonly porque: PorQueNoMesa | null;
  readonly sentada: Sentada;
  readonly libre: boolean;
}

export function mesaGuardadaFrom(data: unknown): MesaGuardada | undefined {
  const r = objeto(data);
  const sentada = sentadaFrom(r?.sitting);
  const hecho = r?.opened ?? r?.changed;
  if (r === null || typeof hecho !== 'boolean' || sentada === null) return undefined;
  const why = r.why;
  const porque = hecho ? null : why === 'ocupada' || why === 'libre' || why === 'abierta' || why === 'sola' ? why : 'otro';
  return { hecho, porque, sentada, libre: momento(objeto(r.sitting)?.freed_at) !== null };
}

/** The answer drawn before everything is read again: hers as it is now, or gone when it was freed. */
export function conSentada(mesas: Mesas | undefined, { sentada, libre }: MesaGuardada): Mesas | undefined {
  if (mesas === undefined) return undefined;
  const otras = (mesas.sentadas ?? []).filter((s) => s.id !== sentada.id && !(libre && s.con === sentada.id));
  return { ...mesas, sentadas: libre ? otras : [...otras, sentada].sort((a, b) => a.desde.getTime() - b.desde.getTime()) };
}

/** Saved, or somebody else's came back instead. */
export type PlanoGuardado = { readonly guardado: boolean; readonly plano: Plano };

export function planoGuardadoFrom(data: unknown): PlanoGuardado | undefined {
  const r = objeto(data);
  const plano = planoFrom(r?.plan);
  return r === null || typeof r.saved !== 'boolean' || plano === null ? undefined : { guardado: r.saved, plano };
}

export function planoPayload(plano: Plano): Record<string, unknown> {
  return {
    location_id: plano.lugarId,
    version: plano.version,
    areas: plano.zonas.map((z) => ({
      id: z.id,
      name: z.nombre.trim(),
      tables: z.mesas.map((m) => ({ id: m.id, name: m.nombre.trim(), seats: m.lugares, x: m.x, y: m.y })),
    })),
  };
}

/** The answer with one plan changed, drawn before it is read again. */
export function conPlano(mesas: Mesas | undefined, plano: Plano): Mesas | undefined {
  return mesas === undefined ? undefined : { ...mesas, planos: mesas.planos.map((p) => (p.lugarId === plano.lugarId ? plano : p)) };
}

/** A refusal, said. `antes` is the plan before her changes: it knows the names of the tables that have people. */
export function planoErrorMessage(thrown: unknown, antes: Plano): string {
  const t = ES.plano;
  const { code, message, details } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown; message?: unknown; details?: unknown };
  if (code === HAY_GENTE) {
    const ids = typeof details === 'string' ? details.split(',') : [];
    return t.hayGente(antes.zonas.flatMap((z) => z.mesas).filter((m) => ids.includes(m.id)).map((m) => mesaDicha(m.nombre)));
  }
  if (code === 'TD024') return t.apagado;
  if (code === '42501' && typeof message === 'string' && !/permission denied|authenticated caller/.test(message)) return t.noPuedes;
  return apiErrorKey(thrown) === 'revisar' ? t.revisa : apiErrorMessage(thrown);
}

/** The read with what waits on this phone laid over it. */
export function mesasConCola(mesas: Mesas, pasos: readonly { readonly paso: PasoDeMesa; readonly en: string }[]): Mesas {
  if (pasos.length === 0) return mesas;
  return { ...mesas, sentadas: salaCon(mesas.sentadas ?? [], pasos.map(({ paso, en }) => ({ paso, en: new Date(en) }))) };
}

/** A tap as the phone wrote it down, read back; `null` for one this build does not know. */
export function pasoOf(data: unknown): PasoDeMesa | null {
  const p = objeto(data);
  if (p === null || typeof p.sentada !== 'string') return null;
  const { sentada } = p;
  const lista = (v: unknown): v is string[] => Array.isArray(v) && 0 < v.length && v.every((m) => typeof m === 'string');
  if (p.que === 'abrir') {
    return typeof p.lugarId === 'string' && lista(p.mesas) ? { que: 'abrir', sentada, lugarId: p.lugarId, mesas: p.mesas, personas: entero(p.personas) } : null;
  }
  if (typeof p.id !== 'string') return null;
  const base = { id: p.id, sentada };
  if (p.que === 'mover') return lista(p.mesas) ? { que: 'mover', ...base, mesas: p.mesas } : null;
  if (p.que === 'juntar') return typeof p.con === 'string' ? { que: 'juntar', ...base, con: p.con } : null;
  if (p.que === 'separar') return { que: 'separar', ...base, mesas: lista(p.mesas) ? p.mesas : null };
  if (p.que === 'personas') return { que: 'personas', ...base, personas: entero(p.personas) };
  if (p.que === 'liberar') return { que: 'liberar', ...base, ...(lista(p.pedidos) ? { pedidos: p.pedidos } : null) };
  return p.que === 'reabrir' ? { que: 'reabrir', ...base } : null;
}
