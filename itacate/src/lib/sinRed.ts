import { useSyncExternalStore } from 'react';

import { ES } from '@/strings';

// ============================================================================
// SHE TRIED TO SAVE AND THE NETWORK DID NOT ANSWER. Plan task `10.9p-iii` (wera-mx/pendientes#15). `@/lib/useSenal` says
// whether the phone is on a network, not whether that network answers: on a counter's wifi with no internet, saving fails and
// the wall would keep *Mi código* from her at the one moment it is for. So the last attempt's answer counts too, wherever
// she tried. ⚠️ IN MEMORY, AND OF THE LAST ATTEMPT ALONE: any other answer, or a closed app, ends it.
// ============================================================================

let fallo = false;
const oyentes = new Set<() => void>();

/** What the last attempt to save, or to sign in, said to her. */
export function anotarIntento(problema: string): void {
  const ahora = problema === ES.auth.errors.offline || problema === ES.api.errors.offline;
  if (ahora === fallo) return;
  fallo = ahora;
  for (const oye of oyentes) oye();
}

export function falloLaRed(): boolean {
  return fallo;
}

export function useFalloLaRed(): boolean {
  return useSyncExternalStore((oye) => {
    oyentes.add(oye);
    return () => oyentes.delete(oye);
  }, falloLaRed);
}
