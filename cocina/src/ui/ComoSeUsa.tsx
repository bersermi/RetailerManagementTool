import { router } from 'expo-router';

import { useLleva, usePersonas, usePlatillos, usePoderes, useServicios, useSuRol } from '@/api/hooks';
import { hayEquipo } from '@/api/personas';
import { NADA_LLEVA } from '@/api/poderes';
import { comoSeUsa, type DeUnCuarto } from '@/lib/comoSeUsa';
import { tieneHistorial } from '@/lib/historial';
import { menuDe } from '@/navigation/menu';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';

/** What she uses here and has three pictures for, in the menu's order. */
export function useComoSeUsa(kitchenId: string | null): readonly DeUnCuarto[] {
  const rol = useSuRol(kitchenId).data;
  const lleva = useLleva(kitchenId);
  const servicios = useServicios(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const platillos = usePlatillos(kitchenId).data;
  const equipo = usePersonas(kitchenId).data;
  return comoSeUsa(menuDe(lleva ?? NADA_LLEVA, servicios, platillos?.seOfrecen === true, poderes), {
    ventas: tieneHistorial(rol, servicios, poderes),
    equipo: rol === 'owner' && hayEquipo(equipo),
  });
}

/** Its row under *Ayuda*, while there is something to read. */
export function FilaComoSeUsa({ kitchenId }: { kitchenId: string }) {
  const cuartos = useComoSeUsa(kitchenId);
  if (cuartos.length === 0) return null;
  return <Fila icono="information-outline" titulo={ES.miCocina.comoSeUsa} detalle={ES.miCocina.comoSeUsaDetalle} onPress={() => router.push('/como-se-usa')} />;
}
