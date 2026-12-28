import { router } from 'expo-router';

import { useSucursales } from '@/api/hooks';
import type { Platillo, Platillos } from '@/api/platillos';
import { dondeCuestaOtro } from '@/lib/preciosDeLugar';
import { abiertasDe } from '@/lib/sucursal';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';

/** *Precio en cada sucursal*, in a dish she already has. Card 227. ⚠️ Nothing at all with one place open. */
export function FilaPreciosDeLugar({ kitchenId, platillo, menu }: { kitchenId: string; platillo: Platillo; menu: Platillos }) {
  const { data } = useSucursales(kitchenId);
  const abiertas = abiertasDe(data);
  if (data?.seOfrece !== true || abiertas.length < 2) return null;
  const suyo = menu.platillos.find((p) => p.id === platillo.id) ?? platillo;
  const otros = dondeCuestaOtro(suyo, menu, abiertas);
  return (
    <Grupo>
      <Fila
        icono="storefront-outline"
        titulo={ES.preciosDeLugar.titulo}
        detalle={otros.length === 0 ? ES.preciosDeLugar.igual : ES.preciosDeLugar.otroEn(otros)}
        onPress={() => router.push({ pathname: '/precios', params: { id: suyo.id } })}
      />
    </Grupo>
  );
}
