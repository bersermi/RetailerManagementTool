import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { kitchenDishes, saveDishes } from '@/api/calls';
import { SERVICIOS_KEY } from '@/api/servicios';
import { CAMBIO_EN_OTRO, platillosKey, type Guardado, type Platillos } from '@/api/platillos';
import { useAuth } from '@/auth/AuthProvider';
import { NADA_NUEVO, aplicar, deshacerDe, hechoDe, vacio, type Cambio, type Choque, type Hecho, type Nuevos } from '@/lib/cambiosDeMenu';
import { servicioErrorMessage } from '@/lib/loQueUsas';

// ============================================================================
// THE ONE SAVE OF MANY CHANGES TO HER MENU, and its *Deshacer*. The rule is `@/lib/cambiosDeMenu`'s.
//
// ⚠️ NOTHING FITS BETWEEN THE READ AND THE SAVE: each dish goes with the version just read, and `save_dishes` refuses the whole
// save (`CAMBIO_EN_OTRO`) if one moved. Then it is read and worked out again, a few times, never sent blind.
// ⚠️ SAVING IS ALL OR NOTHING: one price somebody else changed, and nothing is sent until she has seen it. *DESHACER* takes back what it can and names the rest.
// ============================================================================

export type Cambiado =
  | { readonly tipo: 'hecho'; readonly hecho: Hecho }
  | { readonly tipo: 'chocan'; readonly chocan: readonly Choque[] }
  | { readonly tipo: 'problema'; readonly texto: string };
export type Deshecho = { readonly tipo: 'deshecho'; readonly quedan: readonly string[] } | { readonly tipo: 'problema'; readonly texto: string };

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

  /** Read, worked out over what was read, and sent; again while somebody else gets in first. `pensar` answers `null` to send nothing. */
  async function llevar<T>(pensar: (ahora: Platillos) => { readonly sale: T; readonly guardado: Guardado | null }): Promise<{ readonly sale: T; readonly menu: Platillos }> {
    for (let vez = 1; ; vez += 1) {
      const ahora = await kitchenDishes(kitchenId);
      queries.setQueryData<Platillos>(key, ahora);
      const { sale, guardado } = pensar(ahora);
      if (guardado === null || vacio(guardado)) return { sale, menu: ahora };
      try {
        const menu = await saveDishes(kitchenId, guardado);
        // A read that had started before it would write the menu back as it was.
        await queries.cancelQueries({ queryKey: key });
        queries.setQueryData<Platillos>(key, menu);
        void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
        return { sale, menu };
      } catch (thrown) {
        if (codigoDe(thrown) !== CAMBIO_EN_OTRO || vez === INTENTOS) throw thrown;
      }
    }
  }

  async function guardar(cambios: readonly Cambio[], nuevos: Nuevos = NADA_NUEVO): Promise<Cambiado> {
    setOcupado(true);
    const perdidos = enCamino.current;
    try {
      const { sale, menu } = await llevar((ahora) => {
        const { guardado, hechos, chocan } = aplicar(cambios, ahora, nuevos);
        const choca = chocan.length > 0;
        const yaLlegaron = cambios.filter((c) => perdidos.some((p) => mismo(p, c)) && !hechos.includes(c) && !chocan.some((x) => x.cambio === c));
        if (!choca) enCamino.current = cambios;
        return { sale: { hechos: [...yaLlegaron, ...hechos], chocan }, guardado: choca ? null : guardado };
      });
      if (sale.chocan.length > 0) return { tipo: 'chocan', chocan: sale.chocan };
      enCamino.current = [];
      return { tipo: 'hecho', hecho: hechoDe(sale.hechos, nuevos, menu) };
    } catch (thrown) {
      const codigo = codigoDe(thrown);
      // The database answered no: nothing of it is in.
      if (typeof codigo === 'string' && codigo !== '') enCamino.current = perdidos;
      return { tipo: 'problema', texto: servicioErrorMessage(thrown) };
    } finally {
      setOcupado(false);
    }
  }

  async function deshacer(hecho: Hecho): Promise<Deshecho> {
    setOcupado(true);
    try {
      const { sale } = await llevar((ahora) => {
        const { guardado, quedan } = deshacerDe(hecho, ahora);
        return { sale: quedan, guardado };
      });
      return { tipo: 'deshecho', quedan: sale };
    } catch (thrown) {
      return { tipo: 'problema', texto: servicioErrorMessage(thrown) };
    } finally {
      setOcupado(false);
    }
  }

  return { ocupado, guardar, deshacer };
}
