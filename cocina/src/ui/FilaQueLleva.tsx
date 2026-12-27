import { router } from 'expo-router';

import { useRecetas, useServicios } from '@/api/hooks';
import type { Platillo, Platillos } from '@/api/platillos';
import { usaInsumos } from '@/lib/insumos';
import { resumenDe } from '@/lib/recetas';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';

/** *Qué lleva*, in a dish she already has. Card 206. ⚠️ Nothing at all while she does not use *Insumos*. */
export function FilaQueLleva({ kitchenId, platillo, menu }: { kitchenId: string; platillo: Platillo; menu: Platillos }) {
  const activa = usaInsumos(useServicios(kitchenId).data);
  const recetas = useRecetas(kitchenId, { activa }).data;
  // As it is now: she may have added a size since she opened it.
  const suyo = menu.platillos.find((p) => p.id === platillo.id) ?? platillo;
  if (!activa || recetas === undefined || !recetas.seOfrece) return null;
  return (
    <Grupo>
      <Fila icono="shopping-outline" titulo={ES.recetas.titulo} detalle={resumenDe(suyo, menu, recetas)} onPress={() => router.push({ pathname: '/que-lleva', params: { id: suyo.id } })} />
    </Grupo>
  );
}
