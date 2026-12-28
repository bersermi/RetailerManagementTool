import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';

import { useKitchen, usePoderes, useSuRol } from '@/api/hooks';
import { puedeAbrir } from '@/lib/cuartos';

/** A screen of the root's stack, or *Hoy* when it is not of her post (`@/lib/cuartos`). ⚠️ What is not hers is never mounted, so it reads nothing. */
export function SoloLoSuyo({ ruta, children }: { ruta: string; children: ReactElement }) {
  const kitchenId = useKitchen()?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  return puedeAbrir(ruta, rol, poderes) ? children : <Redirect href="/" />;
}
