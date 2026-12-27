// ============================================================================
// THE PHOTOS ON A COMPUTER. `photoStore.ts` is the phone's, which keeps files; a browser
// gives a page none. A photo is asked for with the person's own session, as there.
//
// ⚠️ THE INSTALLED ONE KEEPS THEM ON ITS DISK AND A TAB ONLY WHILE IT IS OPEN, the owner's
// ruling of 2026-12-25 for everything else: with no internet the installed one still draws
// what it had seen, and a borrowed computer is left with no picture of the shop.
// *Cerrar sesión* empties the disk's.
//
// ⚠️ THE BOX IS NOT NAMED `wera-…`: `scripts/web/sw.js` deletes every one that is, except its own.
// ============================================================================

import { EN_PESTANA } from '@/lib/navegador';

const RETRY_AFTER_MS = 60_000;
const CAJA = 'fotos';

const guardadas = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
const failedAt = new Map<string, number>();

/** The disk's box, or `null` in a tab. */
const enCaja = (): Promise<Cache | null> => (EN_PESTANA ? Promise.resolve(null) : globalThis.caches.open(CAJA));

/** ⚠️ A computer with no room left keeps the photo in memory, which is a tab's lot and nothing worse. */
async function alDisco(key: string, foto: Blob): Promise<void> {
  try {
    await (await enCaja())?.put(`/${key}`, new Response(foto));
  } catch {
    // Deliberately silent: the photo is on the server.
  }
}

async function delDisco(key: string): Promise<Blob | null> {
  try {
    const guardada = await (await enCaja())?.match(`/${key}`);
    return guardada === undefined ? null : await guardada.blob();
  } catch {
    return null;
  }
}

/** What *Cerrar sesión* does with them. */
export function forgetPhotos(): void {
  guardadas.clear();
  if (!EN_PESTANA) void globalThis.caches.delete(CAJA);
}

export function keptPhoto(key: string): string | null {
  return guardadas.get(key) ?? null;
}

export function mayFetch(key: string, now: number = Date.now()): boolean {
  const last = failedAt.get(key);
  return last === undefined || now - last >= RETRY_AFTER_MS;
}

export function fetchPhoto(key: string, url: string, headers: Record<string, string>): Promise<string | null> {
  const known = keptPhoto(key);
  if (known !== null) return Promise.resolve(known);
  const running = inFlight.get(key);
  if (running !== undefined) return running;
  const attempt = (async () => {
    try {
      let foto = await delDisco(key);
      if (foto === null) {
        const answer = await fetch(url, { headers });
        if (!answer.ok) throw new Error(`photo: ${answer.status}`);
        foto = await answer.blob();
        void alDisco(key, foto);
      }
      const uri = URL.createObjectURL(foto);
      guardadas.set(key, uri);
      failedAt.delete(key);
      return uri;
    } catch {
      failedAt.set(key, Date.now());
      return null;
    } finally {
      inFlight.delete(key);
    }
  })();
  inFlight.set(key, attempt);
  return attempt;
}

export async function keepPhoto(key: string, localUri: string): Promise<void> {
  guardadas.set(key, localUri);
  if (EN_PESTANA) return;
  try {
    await alDisco(key, await (await fetch(localUri)).blob());
  } catch {
    // Deliberately silent: the photo is already on the server.
  }
}
