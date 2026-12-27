// ============================================================================
// THE PLACES OF HER KITCHEN, AS A CONTRACT WITH POSTGRES. Card 226 of the board, on `0144`'s `kitchen_places` and
// `save_place`. ⚠️ OFF FOR EVERYONE while Wera's switch `sucursales` is off: the answer then says `offered: false`.
//
// ⚠️ A LOGIN IS TOLD OF THE PLACES WHERE IT WORKS AND NO OTHER. With one, nothing of this is drawn anywhere but the row that
// opens a second.
// ⚠️ A database from before `0144` has no such function: that is an answer too, one place (`UNA_SOLA`).
// Everything with a right answer is in here, and nothing that talks (`@/api/calls` does).
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { ES } from '@/strings';

export const KITCHEN_PLACES = 'kitchen_places';
export const SAVE_PLACE = 'save_place';

export interface Sucursal {
  readonly id: string;
  readonly nombre: string;
  readonly cerradaEn: Date | null;
  /** One line, or `null` while it has none. */
  readonly direccion: string | null;
}

export interface Sucursales {
  readonly seOfrece: boolean;
  /** She may open, name and close them: the owner. */
  readonly cambia: boolean;
  /** The first one made first. */
  readonly lugares: readonly Sucursal[];
}

export const UNA_SOLA: Sucursales = { seOfrece: false, cambia: false, lugares: [] };

export const SUCURSALES_KEY = ['cocina', 'sucursales'] as const;
export function sucursalesKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...SUCURSALES_KEY, userId ?? '', kitchenId ?? ''];
}

/** Why one was not saved, in the database's words: what is still open there. */
export const PORQUES = ['nombre', 'ultima', 'pedidos', 'mesas', 'caja', 'apartados'] as const;
export type Porque = (typeof PORQUES)[number];

export type SucursalGuardada = { readonly kind: 'guardada'; readonly sucursal: Sucursal } | { readonly kind: 'no'; readonly porque: Porque | null };

export const kitchenPlacesArgs = (kitchenId: string) => ({ p_workspace_id: kitchenId });

/** One opened (its id is the app's, so sent twice it is one), given another name, closed or opened again. */
export function savePlaceArgs(kitchenId: string, id: string, algo: { readonly nombre?: string; readonly cerrada?: boolean }) {
  return {
    p_workspace_id: kitchenId,
    p_place: { id, ...(algo.nombre === undefined ? null : { name: algo.nombre.trim() }), ...(algo.cerrada === undefined ? null : { closed: algo.cerrada }) },
  };
}

function objeto(data: unknown): Record<string, unknown> | null {
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

const dicho = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

function sucursalFrom(data: unknown): Sucursal | null {
  const s = objeto(data);
  if (s === null || typeof s.id !== 'string') return null;
  const calle = [dicho(s.street), dicho(s.street_number)].filter((x) => x !== '').join(' ');
  const direccion = [calle, dicho(s.colonia)].filter((x) => x !== '').join(', ');
  const cerrada = typeof s.closed_at === 'string' ? new Date(s.closed_at) : null;
  return { id: s.id, nombre: dicho(s.name) || ES.sucursales.una, cerradaEn: cerrada, direccion: direccion === '' ? null : direccion };
}

/** ⚠️ `undefined`, an answer not understood: never *one place*. */
export function sucursalesFrom(data: unknown): Sucursales | undefined {
  const e = objeto(data);
  if (e === null || typeof e.offered !== 'boolean' || !Array.isArray(e.places)) return undefined;
  const lugares = e.places.map(sucursalFrom);
  return lugares.some((x) => x === null) ? undefined : { seOfrece: e.offered, cambia: e.changes === true, lugares: lugares as Sucursal[] };
}

export function sucursalGuardadaFrom(data: unknown): SucursalGuardada | undefined {
  const e = objeto(data);
  if (e?.saved === false) return { kind: 'no', porque: PORQUES.find((p) => p === e.why) ?? null };
  const sucursal = e?.saved === true ? sucursalFrom(e.place) : null;
  return sucursal === null ? undefined : { kind: 'guardada', sucursal };
}

/** One saved, in the list read. */
export function conSucursal(leidas: Sucursales, s: Sucursal): Sucursales {
  const esta = leidas.lugares.some((x) => x.id === s.id);
  return { ...leidas, lugares: esta ? leidas.lugares.map((x) => (x.id === s.id ? s : x)) : [...leidas.lugares, s] };
}

export function sucursalErrorMessage(thrown: unknown): string {
  const { code } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown };
  if (code === 'TD024') return ES.sucursales.apagado;
  return apiErrorKey(thrown) === 'revisar' ? ES.sucursales.revisa : apiErrorMessage(thrown);
}
