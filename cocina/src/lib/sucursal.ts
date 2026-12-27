import type { Cajas } from '@/api/caja';
import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import type { Sucursal, Sucursales } from '@/api/sucursales';
import { readKey, writeKey, type DeviceStore } from '@/lib/store';
import { ES } from '@/strings';

// ============================================================================
// WHICH PLACE THIS PHONE IS AT. Card 226 of the board. ⚠️ THE PHONE'S, not the person's: the tablet of a counter stays at its
// counter. With one place there is nothing to choose and nothing is asked; with several, once.
// ============================================================================

export const LUGAR_DE_AQUI = 'cocina.sucursal.';

export const abiertasDe = (s: Sucursales | undefined): readonly Sucursal[] => (s === undefined ? [] : s.lugares.filter((x) => x.cerradaEn === null));

/** What one of several is called; `null` with one place alone, or for one she does not know. */
export const nombreDeSucursal = (s: Sucursales | undefined, lugar: string | null): string | null =>
  s === undefined || s.lugares.length < 2 ? null : (s.lugares.find((x) => x.id === lugar)?.nombre ?? null);

export type Donde =
  /** One place, or not read: everything is as it was before there were several. */
  | { readonly k: 'una' }
  | { readonly k: 'aqui'; readonly sucursal: Sucursal }
  /** Several and none chosen, or the one chosen is closed or no longer hers. */
  | { readonly k: 'falta' };

export function dondeEsta(s: Sucursales | undefined, guardada: string | null): Donde {
  // ⚠️ Counted with those closed: one closed yesterday still has its orders in the reads, apart from this one's.
  if (s === undefined || !s.varias || s.lugares.length === 0) return { k: 'una' };
  // Who works at one of several is never asked: it is that one.
  if (s.lugares.length === 1) return { k: 'aqui', sucursal: s.lugares[0] };
  const abiertas = abiertasDe(s);
  // With all of hers closed there is none to choose, and what was done there is still to be read.
  const entre = abiertas.length === 0 ? s.lugares : abiertas;
  const suya = entre.find((x) => x.id === guardada) ?? (abiertas.length < 2 ? entre[0] : undefined);
  return suya === undefined ? { k: 'falta' } : { k: 'aqui', sucursal: suya };
}

/** What is of this place; `aqui` `null`, everything. ⚠️ One that does not say whose it is stays in sight. */
export function deEstaSucursal<T>(cosas: readonly T[], aqui: string | null, lugar: (cosa: T) => string | null | undefined): readonly T[] {
  return aqui === null
    ? cosas
    : cosas.filter((x) => {
        const suyo = lugar(x);
        return suyo == null || suyo === aqui;
      });
}

/** The tills of this place, and the cash of the day that is in none of them. ⚠️ Not said by place, it is not said: it would be every place's. */
export const cajasDe = (todas: Cajas, aqui: string | null): Cajas =>
  aqui === null
    ? todas
    : { ...todas, cajas: deEstaSucursal(todas.cajas, aqui, (c) => c.lugar), sinCaja: todas.sinCaja === null || todas.sinCajaPorLugar == null ? null : (todas.sinCajaPorLugar[aqui] ?? 0) };

// ---- kept on the phone ----

const oyentes = new Set<() => void>();

export function escuchar(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => void oyentes.delete(oyente);
}

export const leerSucursal = (store: DeviceStore | undefined, kitchenId: string | null): string | null => (kitchenId === null ? null : readKey(store, LUGAR_DE_AQUI + kitchenId));

export function guardarSucursal(store: DeviceStore | undefined, kitchenId: string, id: string): void {
  writeKey(store, LUGAR_DE_AQUI + kitchenId, id);
  for (const oyente of oyentes) oyente();
}

// ---- what went wrong ----

export function sucursalErrorMessage(thrown: unknown): string {
  const { code } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown };
  if (code === 'TD024') return ES.sucursales.apagado;
  return apiErrorKey(thrown) === 'revisar' ? ES.sucursales.revisa : apiErrorMessage(thrown);
}
