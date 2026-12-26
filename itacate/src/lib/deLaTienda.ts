import * as Application from 'expo-application';
import { Platform } from 'react-native';

import { cocinaDelReferente } from '@/lib/enlaces';
import { deviceStore, readKey, writeKey } from '@/lib/store';

// ============================================================================
// THE KITCHEN WHOSE POSTER BROUGHT HER, THROUGH THE STORE. Plan task `10.9p-iv` (card wera-mx/pendientes#16).
//
// She scanned the poster with no app; the site's page sent her to Google Play with that kitchen's id in the link, and Play
// keeps it for the app it installs (up to 90 days). ⚠️ ANDROID ALONE: an iPhone passes nothing to a new install, and there
// `@/ui/PistaDelCartel` asks her to scan the poster again. ⚠️ READ ONLY WHILE NOBODY HAS EVER BEEN IN ON THIS PHONE: she
// may close the app and tap *Empezar* tomorrow, and it still opens that kitchen; once she is in, it is spent for good. It
// names a kitchen and nobody else, and goes nowhere. ⚠️ `expo-application` was in every build already (the notifications
// bring it), so this adds nothing native. NO CHECK CAN SEE PLAY ANSWER: only an install from Play carries it.
// ============================================================================

export const TIENDA_KEY = 'itacate.tienda';

let pregunta: Promise<string | null> | null = null;

/** Somebody is in: what the store said is never asked again. */
export function gastarTienda(): void {
  const store = deviceStore();
  if (readKey(store, TIENDA_KEY) === null) writeKey(store, TIENDA_KEY, 'usada');
  // And not by who signs out and in again with the app still open.
  pregunta = Promise.resolve(null);
}

async function preguntar(): Promise<string | null> {
  if (Platform.OS !== 'android' || readKey(deviceStore(), TIENDA_KEY) !== null) return null;
  try {
    return cocinaDelReferente(await Application.getInstallReferrerAsync());
  } catch {
    // No Play on this phone, or it did not answer: she lands on *Cerca*, as anyone.
    return null;
  }
}

/** Asked once each time the app opens; everyone waits for the same answer. */
export function cocinaDeLaTienda(): Promise<string | null> {
  pregunta ??= preguntar();
  return pregunta;
}

/** How long *Empezar* waits for it, at most: once she is in, a late answer is nobody's. */
const ESPERA = 1000;

export function esperarTienda(): Promise<unknown> {
  return Promise.race([cocinaDeLaTienda(), new Promise((listo) => setTimeout(listo, ESPERA))]);
}
