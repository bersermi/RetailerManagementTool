import { router } from 'expo-router';

import { useInsumos, usePrecios, useRecetas, useServicios } from '@/api/hooks';
import type { Platillo, Platillos } from '@/api/platillos';
import { usaInsumos } from '@/lib/insumos';
import { costoCorto, costoDe } from '@/lib/costos';
import { resumenDe } from '@/lib/recetas';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';

/** *Qué lleva*, in a dish she already has. Card 206. ⚠️ Nothing at all while she does not use *Insumos*. */
export function FilaQueLleva({ kitchenId, platillo, menu }: { kitchenId: string; platillo: Platillo; menu: Platillos }) {
  const activa = usaInsumos(useServicios(kitchenId).data);
  const recetas = useRecetas(kitchenId, { activa }).data;
  const insumos = useInsumos(kitchenId, { activa }).data;
  const precios = usePrecios(kitchenId, { activa: activa && insumos?.compras === true }).data;
  // As it is now: she may have added a size since she opened it.
  const suyo = menu.platillos.find((p) => p.id === platillo.id) ?? platillo;
  if (!activa || recetas === undefined || !recetas.seOfrece) return null;
  const costo = insumos === undefined || precios?.seOfrece !== true ? null : costoCorto(costoDe(suyo, menu, recetas, insumos, precios));
  return (
    <Grupo>
      <Fila icono="shopping-outline" titulo={ES.recetas.titulo} detalle={[resumenDe(suyo, menu, recetas), costo].filter((x) => x !== null).join(' · ')} onPress={() => router.push({ pathname: '/que-lleva', params: { id: suyo.id } })} />
    </Grupo>
  );
}
