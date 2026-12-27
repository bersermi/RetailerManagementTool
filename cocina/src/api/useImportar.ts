import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { kitchenDishes, saveDishes } from '@/api/calls';
import { CAMBIO_EN_OTRO, platillosKey, type Platillos } from '@/api/platillos';
import { SERVICIOS_KEY } from '@/api/servicios';
import { useAuth } from '@/auth/AuthProvider';
import { newId } from '@/lib/ids';
import { servicioErrorMessage } from '@/lib/loQueUsas';
import { deshacerDe, guardadoDe, noCabe, type Borrador, type Importado } from '@/lib/traerMenu';
import { ES } from '@/strings';

// ============================================================================
// THE ONE SAVE THAT BRINGS HER WRITTEN MENU IN, and its *Deshacer*. Card 128, on `@/api/platillos` (card 127).
// Her dishes are read by `usePlatillos` (`@/api/hooks`), under the same key.
// ============================================================================

export type Resultado =
  | { readonly tipo: 'hecho'; readonly importado: Importado; readonly alGuardar: Platillos }
  | { readonly tipo: 'nada' }
  | { readonly tipo: 'problema'; readonly texto: string };

function enPalabras(thrown: unknown): string {
  const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
  return code === CAMBIO_EN_OTRO ? ES.traerMenu.cambio : servicioErrorMessage(thrown);
}

/**
 * ⚠️ HER MENU IS READ RIGHT BEFORE THE SAVE, so what another phone added is not added twice; and a save whose answer
 * was lost is looked for first, by the ids it sent, so a retry never makes it again. *Deshacer* reads it again too:
 * what somebody changed since stays, and she is told which.
 */
export function useImportar(kitchenId: string) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const enCamino = useRef<Importado | null>(null);

  const leer = useCallback(async () => {
    const platillos = await kitchenDishes(kitchenId);
    queries.setQueryData<Platillos>(platillosKey(userId, kitchenId), platillos);
    return platillos;
  }, [kitchenId, queries, userId]);

  /** ⚠️ Her first dish is what puts *Menú* on *Hoy*, so what she uses is asked again. */
  const guardar = useCallback(
    (menu: Platillos) => {
      queries.setQueryData<Platillos>(platillosKey(userId, kitchenId), menu);
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
    [kitchenId, queries, userId],
  );

  const importar = useCallback(
    async (borrador: Borrador): Promise<Resultado> => {
      try {
        const actual = await leer();
        const perdido = enCamino.current;
        enCamino.current = null;
        if (perdido !== null && [...perdido.nuevos.values()].some((id) => actual.platillos.some((p) => p.id === id))) {
          return { tipo: 'hecho', importado: perdido, alGuardar: actual };
        }
        const importado = guardadoDe(borrador, actual, newId);
        if (importado === null) return { tipo: 'nada' };
        if (noCabe(importado, actual)) return { tipo: 'problema', texto: ES.traerMenu.noCabe };
        enCamino.current = importado;
        const alGuardar = await saveDishes(kitchenId, importado.cambios);
        enCamino.current = null;
        guardar(alGuardar);
        return { tipo: 'hecho', importado, alGuardar };
      } catch (thrown) {
        return { tipo: 'problema', texto: enPalabras(thrown) };
      }
    },
    [guardar, kitchenId, leer],
  );

  /** The names of what stayed, or the sentence to show. */
  const deshacer = useCallback(
    async (importado: Importado, alGuardar: Platillos): Promise<{ readonly quedan: readonly string[] } | { readonly problema: string }> => {
      try {
        const { deshacer: cambios, quedan } = deshacerDe(importado, alGuardar, await leer());
        guardar(await saveDishes(kitchenId, cambios));
        return { quedan };
      } catch (thrown) {
        return { problema: enPalabras(thrown) };
      }
    },
    [guardar, kitchenId, leer],
  );

  return { importar, deshacer };
}
