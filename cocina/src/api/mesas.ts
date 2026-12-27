// ============================================================================
// HER TABLES, AS A CONTRACT WITH POSTGRES. Card 196 of the board, on `0127`: her areas and tables,
// where each one stands, and saving them whole. ⚠️ OFF FOR EVERYONE while Wera's switch `mesas` is off:
// `kitchen_tables` then says `offered: false` and nothing of this is drawn.
//
// ⚠️ THE PLAN IS SAVED WHOLE, WITH THE VERSION SHE HAD BEFORE HER: when somebody else changed it
// meanwhile nothing is written and theirs comes back, so nobody's table is taken off by accident.
// Drawing it is `@/lib/plano`'s; nothing here talks (`@/api/calls` does).
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { acomodar, mesaDicha, type Mesa, type Plano, type Zona } from '@/lib/plano';
import { ES } from '@/strings';

export const KITCHEN_TABLES = 'kitchen_tables';
export const SAVE_TABLES = 'save_tables';

/** There are people at a table she takes off: `details` names them. */
export const HAY_GENTE = 'TD041';

export interface Mesas {
  readonly seOfrece: boolean;
  /** One for each place where she works, in their order. */
  readonly planos: readonly Plano[];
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
  return { seOfrece: e.offered, planos: planos as Plano[] };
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
