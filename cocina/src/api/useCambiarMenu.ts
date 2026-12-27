import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { kitchenDishes, saveDishes } from '@/api/calls';
import { SERVICIOS_KEY } from '@/api/servicios';
import { CAMBIO_EN_OTRO, platillosKey, type Platillos } from '@/api/platillos';
import { useAuth } from '@/auth/AuthProvider';
import { aplicar, alReves, type Cambio, type Choque } from '@/lib/cambiosDeMenu';
import { servicioErrorMessage } from '@/lib/loQueUsas';

// ============================================================================
// THE ONE SAVE OF MANY CHANGES TO HER MENU, and its *Deshacer*. The rule is `@/lib/cambiosDeMenu`'s.
//
// ⚠️ NOTHING FITS BETWEEN THE READ AND THE SAVE: each dish goes with the version just read, and `save_dishes` refuses the whole
// save (`CAMBIO_EN_OTRO`) if one moved. Then it is read and worked out again, a few times, never sent blind.
// ⚠️ SAVING IS ALL OR NOTHING: one price somebody else changed, and nothing is sent until she has seen it. *DESHACER* takes back what it can and names the rest.
// ============================================================================

export type Cambiado =
  | { readonly tipo: 'hecho'; readonly hechos: readonly Cambio[]; readonly chocan: readonly Choque[] }
  | { readonly tipo: 'chocan'; readonly chocan: readonly Choque[] }
  | { readonly tipo: 'problema'; readonly texto: string };

const INTENTOS = 3;

const mismo = (uno: Cambio, otro: Cambio): boolean => JSON.stringify(uno) === JSON.stringify(otro);
const codigoDe = (thrown: unknown): unknown => (typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined);

export function useCambiarMenu(kitchenId: string) {
  const queries = useQueryClient();
  const userId = useAuth().session?.user.id ?? null;
  const key = platillosKey(userId, kitchenId);
  const [ocupado, setOcupado] = useState(false);
  // What was sent and never answered: it may be in, and then it is hers to take back.
  const enCamino = useRef<readonly Cambio[]>([]);

  async function llevar(cambios: readonly Cambio[], todoONada: boolean): Promise<Cambiado> {
    setOcupado(true);
    try {
      for (let vez = 1; ; vez += 1) {
        const ahora = await kitchenDishes(kitchenId);
        queries.setQueryData<Platillos>(key, ahora);
        const perdidos = enCamino.current;
        const { guardado, hechos, chocan } = aplicar(cambios, ahora);
        const yaLlegaron = cambios.filter((c) => perdidos.some((p) => mismo(p, c)) && !hechos.includes(c) && !chocan.some((x) => x.cambio === c));
        if (todoONada && chocan.length > 0) return { tipo: 'chocan', chocan };
        if (hechos.length === 0) return { tipo: 'hecho', hechos: yaLlegaron, chocan };
        enCamino.current = cambios;
        try {
          const menu = await saveDishes(kitchenId, guardado);
          enCamino.current = [];
          // A read that had started before it would write the menu back as it was.
          await queries.cancelQueries({ queryKey: key });
          queries.setQueryData<Platillos>(key, menu);
          void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
          return { tipo: 'hecho', hechos: [...yaLlegaron, ...hechos], chocan };
        } catch (thrown) {
          // The database answered no: nothing of it is in.
          if (typeof codigoDe(thrown) === 'string' && codigoDe(thrown) !== '') enCamino.current = perdidos;
          if (codigoDe(thrown) !== CAMBIO_EN_OTRO || vez === INTENTOS) throw thrown;
        }
      }
    } catch (thrown) {
      return { tipo: 'problema', texto: servicioErrorMessage(thrown) };
    } finally {
      setOcupado(false);
    }
  }

  return {
    ocupado,
    guardar: (cambios: readonly Cambio[]) => llevar(cambios, true),
    deshacer: (hechos: readonly Cambio[]) => llevar(alReves(hechos), false),
  };
}
