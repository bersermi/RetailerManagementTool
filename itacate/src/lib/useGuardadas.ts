import { useMemo } from 'react';

import { useSiguiendo, useTarjetas } from '@/api/hooks';
import type { Siguiendo } from '@/api/siguiendo';
import type { MyCardRow } from '@/api/tarjeta';
import { useAuth } from '@/auth/AuthProvider';
import { falloAlguna, leerSiguiendo, leerTarjetas, vistaGuardada, type Vista } from '@/lib/guardadas';
import { deviceStore } from '@/lib/store';
import { useSenal } from '@/lib/useSenal';

// ============================================================================
// HER CARDS AND HER KITCHENS AS A SCREEN DRAWS THEM: this run's read, else — with no signal, or once it failed — the
// phone's copy (`10.9p-v`, `@/lib/guardadas`). ⚠️ ONLY FOR SCREENS THAT SHOW. What acts on her cards keeps
// `useTarjetas` and `useSiguiendo`: a celebration or a *Seguir* from an old copy would be wrong.
// ============================================================================

/** Her cards; `sinSenal`, whether the screen must say *Sin señal*. */
export function useTarjetasVistas(): { readonly tarjetas: Vista<MyCardRow[]> | null; readonly sinSenal: boolean } {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const { data, dataUpdatedAt, failureCount, errorUpdateCount } = useTarjetas();
  const fallo = falloAlguna({ failureCount, errorUpdateCount });
  const senal = useSenal() === false;
  const tarjetas = useMemo(
    () => vistaGuardada({ data, dataUpdatedAt, fallo }, senal, () => leerTarjetas(deviceStore(), userId, new Date())),
    [data, dataUpdatedAt, fallo, senal, userId],
  );
  return { tarjetas, sinSenal: senal || tarjetas?.delTelefono === true };
}

/** The kitchens she follows, the same way. */
export function useSiguiendoVisto(): { readonly siguiendo: Vista<Siguiendo> | null; readonly sinSenal: boolean } {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const { data, dataUpdatedAt, failureCount, errorUpdateCount } = useSiguiendo();
  const fallo = falloAlguna({ failureCount, errorUpdateCount });
  const senal = useSenal() === false;
  const siguiendo = useMemo(
    () => vistaGuardada({ data, dataUpdatedAt, fallo }, senal, () => leerSiguiendo(deviceStore(), userId)),
    [data, dataUpdatedAt, fallo, senal, userId],
  );
  return { siguiendo, sinSenal: senal || siguiendo?.delTelefono === true };
}
