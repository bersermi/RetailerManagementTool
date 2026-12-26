// ============================================================================
// THE PHOTOS ON A COMPUTER: kept while the window is open, and no longer.
// `photoStore.ts` is the phone's, which keeps files; a browser gives a page none. The
// photo is asked for with the person's own session, as there, and drawn from memory —
// ⚠️ so a borrowed computer is left with no picture of the shop once the tab closes.
// ============================================================================

const RETRY_AFTER_MS = 60_000;

const guardadas = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
const failedAt = new Map<string, number>();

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
      const answer = await fetch(url, { headers });
      if (!answer.ok) throw new Error(`photo: ${answer.status}`);
      const uri = URL.createObjectURL(await answer.blob());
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
}
