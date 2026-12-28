// ============================================================================
// WHAT SHE CHARGES TO DELIVER, AS A CONTRACT WITH POSTGRES. Card 213 of the board, on `0152`. ⚠️ OFF FOR EVERYONE while
// Wera's switch `domicilio` is off: `kitchen_delivery` then says `offered: false` and nothing of this is drawn.
// ⚠️ It is saved whole, with the version she had before her, as her tables are. What it means is `@/lib/domicilio`'s;
// nothing here talks (`@/api/calls` does). ⚠️ NOBODY'S ADDRESS IS HERE.
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { centavosDe, pesosTexto } from '@/api/platillos';
import { COMOS, type Como, type Domicilio, type Zona } from '@/lib/domicilio';
import type { Donde } from '@/lib/sucursal';
import { ES } from '@/strings';

export const KITCHEN_DELIVERY = 'kitchen_delivery';
export const SAVE_DELIVERY = 'save_delivery';

export interface Domicilios {
  readonly seOfrece: boolean;
  /** One for each place where she works, in their order. */
  readonly lugares: readonly Domicilio[];
}

export const DOMICILIO_KEY = ['cocina', 'domicilio'] as const;
export function domicilioKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...DOMICILIO_KEY, userId ?? '', kitchenId ?? ''];
}

type Dicho = Record<string, unknown>;
function objeto(data: unknown): Dicho | null {
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Dicho) : null;
}
/** `null` for none; `undefined` for one it cannot read. */
function dinero(v: unknown): number | null | undefined {
  return v === null || v === undefined ? null : centavosDe(v);
}

function zonaFrom(data: unknown): Zona | null {
  const z = objeto(data);
  const costo = dinero(z?.fee);
  if (z === null || typeof z.id !== 'string' || costo === undefined) return null;
  if (typeof z.name === 'string') return { id: z.id, colonia: z.name, costo };
  return typeof z.up_to_km === 'string' ? { id: z.id, hasta: z.up_to_km, costo } : null;
}

/** ⚠️ One it cannot read is never drawn as empty, or saving would take off what she has. */
export function domicilioFrom(data: unknown): Domicilio | null {
  const d = objeto(data);
  if (d === null || typeof d.location_id !== 'string' || typeof d.version !== 'string') return null;
  const dicho = d.how ?? null;
  const como = dicho === null ? null : COMOS.find((c) => c === dicho);
  const [costo, minimo, gratisDesde] = [dinero(d.fee), dinero(d.least_order), dinero(d.free_from)];
  if (como === undefined || costo === undefined || minimo === undefined || gratisDesde === undefined) return null;
  const zonas = (Array.isArray(d.areas) ? d.areas : []).map(zonaFrom);
  if (zonas.some((z) => z === null)) return null;
  return { lugarId: d.location_id, version: d.version, como: como satisfies Como | null, costo, minimo, gratisDesde, zonas: zonas as Zona[] };
}

export function domiciliosFrom(data: unknown): Domicilios | undefined {
  const r = objeto(data);
  if (r === null || typeof r.offered !== 'boolean' || !Array.isArray(r.places)) return undefined;
  const lugares = r.places.map(domicilioFrom);
  return lugares.some((l) => l === null) ? undefined : { seOfrece: r.offered, lugares: lugares as Domicilio[] };
}

const texto = (centavos: number | null): string | null => (centavos === null ? null : pesosTexto(centavos));

export function domicilioPayload(d: Domicilio): Record<string, unknown> {
  return {
    location_id: d.lugarId,
    version: d.version,
    how: d.como,
    fee: texto(d.costo),
    least_order: texto(d.minimo),
    free_from: texto(d.gratisDesde),
    areas: d.zonas.map((z) => ({ id: z.id, ...('colonia' in z ? { name: z.colonia } : { up_to_km: z.hasta }), fee: texto(z.costo) })),
  };
}

/** Saved, or somebody else's came back instead. */
export type DomicilioGuardado = { readonly guardado: boolean; readonly domicilio: Domicilio };
export function domicilioGuardadoFrom(data: unknown): DomicilioGuardado | undefined {
  const r = objeto(data);
  const domicilio = domicilioFrom(r?.delivery);
  return r === null || typeof r.saved !== 'boolean' || domicilio === null ? undefined : { guardado: r.saved, domicilio };
}

/** The answer with one place changed, drawn before it is read again. */
export function conDomicilio(todos: Domicilios | undefined, d: Domicilio): Domicilios | undefined {
  return todos === undefined ? undefined : { ...todos, lugares: todos.lugares.map((l) => (l.lugarId === d.lugarId ? d : l)) };
}

export function domicilioErrorMessage(thrown: unknown): string {
  const { code, message } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown; message?: unknown };
  if (code === 'TD024') return ES.domicilio.apagado;
  if (code === '42501' && typeof message === 'string' && !/permission denied|authenticated caller/.test(message)) return ES.domicilio.noPuedes;
  return apiErrorKey(thrown) === 'revisar' ? ES.domicilio.revisa : apiErrorMessage(thrown);
}

/** How the place this phone is at charges; `undefined`, not read yet or not known at which it is. */
export function delLugar(todos: Domicilios | undefined, donde: Donde): Domicilio | undefined {
  return donde.k === 'falta' ? undefined : deEseLugar(todos, donde.k === 'una' ? undefined : donde.sucursal.id);
}

/** ⚠️ An order is charged as its own place charges, whichever this phone is at. One that does not say whose it is, of the first. */
export function deEseLugar(todos: Domicilios | undefined, lugar: string | undefined): Domicilio | undefined {
  return lugar === undefined ? todos?.lugares[0] : todos?.lugares.find((l) => l.lugarId === lugar);
}
