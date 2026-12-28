import { useSyncExternalStore } from 'react';

// ============================================================================
// WHOSE WHAT IS HALF DONE ON THIS DEVICE IS: the last one who entered the kitchen's own device with her PIN (`@/lib/turno`), and
// '' on a person's own phone, or before anybody enters. ⚠️ IT STAYS HERS WHILE THE DEVICE ASKS WHO IT IS: the same one comes back
// to what she was writing. ⚠️ In memory alone, as who is inside. It imports nothing of ours: `@/lib/aMedias` is read by everybody.
// ============================================================================

let ultima = '';
const lectores = new Set<() => void>();

export const deQuienEs = (): string => ultima;

export function ponerDeQuienEs(persona: string): void {
  if (persona === ultima) return;
  ultima = persona;
  lectores.forEach((lector) => lector());
}

function suscribir(lector: () => void): () => void {
  lectores.add(lector);
  return () => {
    lectores.delete(lector);
  };
}

export const useDeQuienEs = (): string => useSyncExternalStore(suscribir, deQuienEs, deQuienEs);
