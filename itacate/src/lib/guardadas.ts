// ============================================================================
// HER CARDS AND HER KITCHENS, KEPT ON HER PHONE. Plan task `10.9p-v` (card wera-mx/pendientes#17), the owner's word of
// 2026-12-24: with no signal her stamps, her prizes and the kitchens she follows show, with *Lo que ves se leyó a las …*.
//
// ⚠️⚠️ THE SECOND READ THIS APP KEEPS ON THE DISK, after her tickets (`@/lib/boletos`), and only this far:
//   * HER CARDS as `my_cards` sent them, WITHOUT THE LOGO's path; of THE KITCHENS SHE FOLLOWS, the name, the colonia, the
//     trade and the colour — written field by field, so a key the database adds is never kept by accident. Never what
//     they publish, when they last did, the bell, a kitchen that left, her history, or a photo.
//   * READ ONLY WHEN THE PHONE HAS NOTHING ELSE (`@/lib/useGuardadas`): with signal the app is what it was. Nothing
//     that acts on her cards reads these — the celebration, *Seguir*, *Mi código*'s comparison.
//   * READ BACK AS TRUE TODAY: a card whose days ran out shows no stamps; one the kitchen closed over 30 days ago
//     shows nothing (`0085`'s own rules); *hoy* is only the day it was read.
//   * PER LOGIN, with the moment of the read, and FORGOTTEN AT *CERRAR SESIÓN* beside her tickets.
// Pure but for the store, which is handed in; `test/guardadas.test.ts` pins every rule.
// ============================================================================

import { toPage } from '@/api/pagina';
import type { Siguiendo } from '@/api/siguiendo';
import { myCardsFrom, type MyCardRow } from '@/api/tarjeta';
import { readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

export const TARJETAS_GUARDADAS_KEY = 'itacate.tarjetas';
export const SIGUIENDO_GUARDADO_KEY = 'itacate.siguiendo';

/** The shape written, as a version. A blob of another shape is read as nothing. */
export const GUARDADAS_FORMA = 1;

/** One read as the phone holds it: when it was read, and what it said. */
export interface Guardado<T> {
  readonly leidoEn: Date;
  readonly valor: T;
}

function escribir(store: DeviceStore | undefined, key: string, usuario: string, leidoEn: Date, filas: readonly unknown[]): void {
  // Nothing to keep is a key removed, never an empty list left behind.
  if (filas.length === 0) removeKey(store, key);
  else writeKey(store, key, JSON.stringify({ forma: GUARDADAS_FORMA, usuario, leidoEn: leidoEn.toISOString(), filas }));
}

function leer(store: DeviceStore | undefined, key: string, usuario: string | null): Guardado<readonly unknown[]> | null {
  if (usuario === null) return null;
  const raw = readKey(store, key);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as { forma?: unknown; usuario?: unknown; leidoEn?: unknown; filas?: unknown } | null;
    if (parsed?.forma !== GUARDADAS_FORMA || parsed.usuario !== usuario || typeof parsed.leidoEn !== 'string') return null;
    const leidoEn = new Date(parsed.leidoEn);
    if (Number.isNaN(leidoEn.getTime()) || !Array.isArray(parsed.filas)) return null;
    return { leidoEn, valor: parsed.filas };
  } catch {
    return null;
  }
}

/** Her cards written whole, after a read with signal. */
export function guardarTarjetas(store: DeviceStore | undefined, usuario: string, leidoEn: Date, cards: readonly MyCardRow[]): void {
  const filas = cards.map((c) => ({
    id: c.id,
    name: c.name,
    colonia: c.colonia,
    page: { color: c.page?.color ?? null, logo_path: null },
    stamps: c.stamps,
    of: c.of,
    reward: c.reward,
    expiry_days: c.expiry_days,
    conditions: c.conditions,
    expires_on: c.expires_on,
    stamped_today: c.stamped_today,
    stamps_today: c.stamps_today,
    per_day: c.per_day,
    from_first: c.from_first,
    rewards: c.rewards.map(({ id, reward, won_at }) => ({ id, reward, won_at })),
    open: c.open,
    kept_until: c.kept_until,
  }));
  escribir(store, TARJETAS_GUARDADAS_KEY, usuario, leidoEn, filas);
}

const diaLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A kept card as it is true at `ahora`, or `null` when nothing of it is left. */
function alDiaDeHoy(card: MyCardRow, leidoEn: Date, ahora: Date): MyCardRow | null {
  // Closed by the kitchen, and its 30 days are over: its rewards too (`servicio.card_kept_until`).
  if (!card.open && card.kept_until !== null && Date.parse(card.kept_until) <= ahora.getTime()) return null;
  const vencida = card.expires_on !== null && card.expires_on < diaLocal(ahora);
  if (vencida && card.rewards.length === 0) return null;
  const otroDia = diaLocal(leidoEn) !== diaLocal(ahora);
  return {
    ...card,
    ...(vencida ? { stamps: 0, expires_on: null } : {}),
    ...(otroDia ? { stamped_today: false, stamps_today: 0 } : {}),
  };
}

export function leerTarjetas(store: DeviceStore | undefined, usuario: string | null, ahora: Date): Guardado<MyCardRow[]> | null {
  const guardado = leer(store, TARJETAS_GUARDADAS_KEY, usuario);
  const cards = guardado === null ? null : myCardsFrom(guardado.valor);
  if (guardado === null || cards === null) return null;
  return { leidoEn: guardado.leidoEn, valor: cards.map((c) => alDiaDeHoy(c, guardado.leidoEn, ahora)).filter((c): c is MyCardRow => c !== null) };
}

/** The kitchens she FOLLOWS, after a read with signal — a bell alone is no row of *Tus cocinas*. */
export function guardarSiguiendo(store: DeviceStore | undefined, usuario: string, leidoEn: Date, siguiendo: Siguiendo): void {
  const filas = siguiendo.cocinas
    .filter((c) => c.siguiendo)
    .map(({ id, nombre, giro, colonia, pagina }) => ({ id, nombre, giro, colonia, color: pagina.color }));
  escribir(store, SIGUIENDO_GUARDADO_KEY, usuario, leidoEn, filas);
}

const textoONada = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

export function leerSiguiendo(store: DeviceStore | undefined, usuario: string | null): Guardado<Siguiendo> | null {
  const guardado = leer(store, SIGUIENDO_GUARDADO_KEY, usuario);
  if (guardado === null) return null;
  const cocinas = guardado.valor.flatMap((fila) => {
    const f = (typeof fila === 'object' && fila !== null ? fila : {}) as Record<string, unknown>;
    const id = textoONada(f.id);
    const nombre = textoONada(f.nombre);
    if (id === null || nombre === null) return [];
    return [
      {
        id,
        nombre,
        giro: textoONada(f.giro),
        colonia: textoONada(f.colonia),
        pagina: toPage({ color: textoONada(f.color), logo_path: null, cover_path: null }),
        siguiendo: true,
        campana: false,
        desde: guardado.leidoEn,
        ultimoDia: null,
      },
    ];
  });
  return { leidoEn: guardado.leidoEn, valor: { cocinas, seFueron: [] } };
}

/** *Cerrar sesión*: both go. */
export function olvidarGuardadas(store: DeviceStore | undefined): void {
  removeKey(store, TARJETAS_GUARDADAS_KEY);
  removeKey(store, SIGUIENDO_GUARDADO_KEY);
}

// ----------------------------------------------------------------------------
// Which of the two a screen draws
// ----------------------------------------------------------------------------

/** A read as a query holds it. */
export interface Lectura<T> {
  readonly data: T | undefined;
  readonly dataUpdatedAt: number;
  readonly fallo: boolean;
}

/**
 * Whether a query has failed in this run. ⚠️ Never its `isError`: a read that failed is asked again by each screen that
 * opens, and while it is asked `isError` is false — the phone's copy would come and go under her eyes (seen on the
 * simulator). The counts stay until a read lands.
 */
export function falloAlguna(q: { readonly failureCount: number; readonly errorUpdateCount: number }): boolean {
  return q.failureCount > 0 || q.errorUpdateCount > 0;
}

/** What a screen draws of a read, and since when — `null` with nothing at all. */
export interface Vista<T> {
  readonly valor: T;
  readonly leidoEn: Date;
  readonly delTelefono: boolean;
}

/** ⚠️ The read of this run always wins; the phone's copy only with no signal, or once the read failed. */
export function vistaGuardada<T>(lectura: Lectura<T>, sinSenal: boolean, guardado: () => Guardado<T> | null): Vista<T> | null {
  if (lectura.data !== undefined) return { valor: lectura.data, leidoEn: new Date(lectura.dataUpdatedAt), delTelefono: false };
  if (!sinSenal && !lectura.fallo) return null;
  const g = guardado();
  return g === null ? null : { ...g, delTelefono: true };
}

/** The older of the two moments: *Lo que ves se leyó a las …* must be true of everything under it. */
export function masVieja(...vistas: readonly (Vista<unknown> | null)[]): Date | null {
  const momentos = vistas.flatMap((v) => (v === null ? [] : [v.leidoEn.getTime()]));
  return momentos.length === 0 ? null : new Date(Math.min(...momentos));
}
