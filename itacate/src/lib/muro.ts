import { readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// THE COUNTDOWN TO AN ACCOUNT, AS THE HALF THAT DECIDES. Plan task `10.9p-iii`
// (wera-mx/pendientes#15; the owner's yes of 2026-12-24). In with no account, she uses the app for
// the days the database says (`0110`'s `wall_rule`, seven); then it asks her to save it.
//
// First only her row on *Tú*; the last three days a band over *Mis cocinas* and *Tú*; then the
// wall. ⚠️ THE DAY IS THE DATABASE'S (`my_wall`), KEPT ON THE PHONE: with no signal the count
// goes on. ⚠️ WITH NO ANSWER EVER, NOTHING IS ASKED: a phone that could not read the day never
// stops anyone. ⚠️ THE WALL GUARDS NOTHING: what a login with no data may not do is refused by the
// database, and her stamps keep arriving behind it.
//
// PURE. `test/muro.test.ts` is its proof.
// ============================================================================

const DIA = 86_400_000;

/** How many days before the wall the band is drawn. */
export const DIAS_DE_BANDA = 3;

export type Fase =
  | { readonly kind: 'nada' }
  | { readonly kind: 'banda'; readonly dias: number }
  | { readonly kind: 'muro' };

/** Where she is in the count. `pide`: when she is asked, or `null` — saved, or not known. */
export function faseDe(pide: string | null, ahora: Date): Fase {
  const falta = pide === null ? NaN : Date.parse(pide) - ahora.getTime();
  if (Number.isNaN(falta)) return { kind: 'nada' };
  if (falta <= 0) return { kind: 'muro' };
  const dias = Math.ceil(falta / DIA);
  return dias <= DIAS_DE_BANDA ? { kind: 'banda', dias } : { kind: 'nada' };
}

/**
 * Whether the wall leaves this screen alone: the form that saves her account, the way back from Google — and
 * *Mi código* while there is no signal, or none that answers, because then she cannot save and a kitchen can still stamp her.
 */
export function pasaElMuro(pathname: string, sinSenal: boolean): boolean {
  return pathname === '/guardar' || pathname === '/auth/callback' || (sinSenal && pathname === '/mi-codigo');
}

export const MURO_KEY = 'itacate.muro';

/** The day this phone was last told for `usuario`; another login's is nobody's business. */
export function leerPide(store: DeviceStore | undefined, usuario: string): string | null {
  const raw = readKey(store, MURO_KEY);
  if (raw === null) return null;
  try {
    const kept = JSON.parse(raw) as { usuario?: unknown; pide?: unknown } | null;
    return kept?.usuario === usuario && typeof kept.pide === 'string' ? kept.pide : null;
  } catch {
    return null;
  }
}

export function guardarPide(store: DeviceStore | undefined, usuario: string, pide: string | null): void {
  if (pide === null) removeKey(store, MURO_KEY);
  else writeKey(store, MURO_KEY, JSON.stringify({ usuario, pide }));
}
