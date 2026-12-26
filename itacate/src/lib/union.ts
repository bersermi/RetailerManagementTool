import { MAXIMO, festejados, marcarFestejados } from '@/lib/festejado';
import { readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// A JOIN STILL TO BE ANSWERED, KEPT ON THE PHONE. Plan task `10.9p-ii-b`.
//
// Between leaving the login with no data and the database's answer there is a sign-in and a
// call, and a phone can lose its signal or be closed in between. The token is the only thing
// that still names what she had, so it is written BEFORE she signs in and removed only by an
// answer. ⚠️ It joins ITS login (`de`) into another, so while that login is still the one in —
// she closed Google, or typed a wrong password — there is nothing to ask.
// The server ends it when that login could no longer be there either (ninety days); the phone's clock
// decides nothing.
// ============================================================================

export const UNION_KEY = 'itacate.union';

export interface Pendiente {
  readonly token: string;
  /** The login with no data it was made for. */
  readonly de: string;
  /** The account she signed into with it, once known: nobody else who signs in on this phone gets what was hers. */
  readonly a: string | null;
}

export function leerPendiente(store: DeviceStore | undefined): Pendiente | null {
  const raw = readKey(store, UNION_KEY);
  if (raw === null) return null;
  try {
    const p = JSON.parse(raw) as { token?: unknown; de?: unknown; a?: unknown } | null;
    if (typeof p?.token !== 'string' || typeof p.de !== 'string') return null;
    return { token: p.token, de: p.de, a: typeof p.a === 'string' ? p.a : null };
  } catch {
    return null;
  }
}

/** Whether it is there now, read back: a store that refuses a write says nothing, and she must not leave without it. */
export function guardarPendiente(store: DeviceStore | undefined, pendiente: Pendiente): boolean {
  writeKey(store, UNION_KEY, JSON.stringify(pendiente));
  return leerPendiente(store)?.token === pendiente.token;
}

export function olvidarPendiente(store: DeviceStore | undefined): void {
  removeKey(store, UNION_KEY);
}

/** The one to ask about now: kept, and made for a login other than the one in. */
export function porJuntar(store: DeviceStore | undefined, usuario: string | null, sinDatos: boolean): Pendiente | null {
  if (usuario === null || sinDatos) return null;
  const pendiente = leerPendiente(store);
  if (pendiente === null || pendiente.de === usuario) return null;
  return pendiente.a === null || pendiente.a === usuario ? pendiente : null;
}

/** The same one, with this account written on it before anything is asked: from then on it is this account's alone. */
export function apuntarPendiente(store: DeviceStore | undefined, usuario: string | null, sinDatos: boolean): Pendiente | null {
  const pendiente = porJuntar(store, usuario, sinDatos);
  if (pendiente === null || pendiente.a !== null) return pendiente;
  const suya: Pendiente = { ...pendiente, a: usuario };
  guardarPendiente(store, suya);
  return suya;
}

const enCamino = new Map<string, Promise<unknown>>();

/**
 * ⚠️ ONE ASK PER TOKEN AT A TIME. The moment she is in, her screen and `JuntarPendiente` both see a join to ask for;
 * the server spends the token once, so the second would hear `no_valido` and could tell her nothing was joined. Both
 * wait for the same answer. One that failed is forgotten, to be asked again.
 */
export function unaVez<T>(token: string, pedir: () => Promise<T>): Promise<T> {
  const ya = enCamino.get(token);
  if (ya !== undefined) return ya as Promise<T>;
  const va = pedir().finally(() => enCamino.delete(token));
  enCamino.set(token, va);
  return va;
}

/** The prizes this phone celebrated for the login that went are not celebrated again for the one it became. */
export function pasarFestejos(store: DeviceStore | undefined, de: string, a: string): void {
  const vistos = festejados(store, de);
  if (vistos !== null) marcarFestejados(store, a, [...vistos].slice(-MAXIMO));
}
