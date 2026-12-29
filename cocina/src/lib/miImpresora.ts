import { useSyncExternalStore } from 'react';

import { deviceStore, readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// THE PRINTER OF THIS DEVICE: chosen once in `/impresora`, and kept on it. ⚠️ THE DEVICE'S AND NOT THE PERSON'S: the
// tablet at the counter prints on the one beside it whoever is selling, so *Cerrar sesión* leaves it. It holds the
// printer's name and address, and nothing of anybody.
// ============================================================================

export const MI_IMPRESORA = 'cocina.impresora';

export interface Impresora {
  readonly id: string;
  readonly nombre: string;
}

export function leerImpresora(crudo: string | null): Impresora | null {
  try {
    const x = JSON.parse(crudo ?? 'null') as Partial<Impresora> | null;
    return typeof x?.id === 'string' && x.id !== '' && typeof x.nombre === 'string' ? { id: x.id, nombre: x.nombre } : null;
  } catch {
    return null;
  }
}

const oyen = new Set<() => void>();

export function ponerImpresora(cual: Impresora | null, store: DeviceStore | undefined = deviceStore()): void {
  if (cual === null) removeKey(store, MI_IMPRESORA);
  else writeKey(store, MI_IMPRESORA, JSON.stringify({ id: cual.id, nombre: cual.nombre }));
  for (const oye of oyen) oye();
}

const oir = (oye: () => void) => {
  oyen.add(oye);
  return () => void oyen.delete(oye);
};
const crudo = () => readKey(deviceStore(), MI_IMPRESORA);

export function useMiImpresora(): Impresora | null {
  return leerImpresora(useSyncExternalStore(oir, crudo, () => null));
}
