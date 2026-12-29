import { router } from 'expo-router';

import { useServicios } from '@/api/hooks';
import { SE_IMPRIME } from '@/lib/impresora';
import { useMiImpresora } from '@/lib/miImpresora';
import { usaPedidos } from '@/lib/pedidos';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';

/** *Impresora de tickets* in *Mi cocina*, whoever is selling: only with *Pedidos*, and only where this device can print. */
export function FilaDeImpresora({ kitchenId }: { kitchenId: string }) {
  const servicios = useServicios(kitchenId).data;
  const impresora = useMiImpresora();
  if (!SE_IMPRIME || !usaPedidos(servicios)) return null;
  return <Fila icono="printer-outline" titulo={ES.impresora.titulo} detalle={impresora?.nombre ?? ES.impresora.sinElegir} onPress={() => router.push('/impresora')} />;
}
