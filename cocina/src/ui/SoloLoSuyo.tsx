import { Redirect } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, usePoderes, useReleerPuesto, useSuRol } from '@/api/hooks';
import { puedeAbrir } from '@/lib/cuartos';
import { online } from '@/lib/connectivityMonitor';
import { PALETTE } from '@/theme/palette';

/** A screen of the root's stack, or *Hoy* when it is not of her post (`@/lib/cuartos`). ⚠️ What is not hers is never mounted, so it reads nothing. */
export function SoloLoSuyo({ ruta, children }: { ruta: string; children: ReactElement }) {
  const kitchenId = useKitchen()?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  return puedeAbrir(ruta, rol, poderes) ? children : <NoEsSuyo />;
}

/** ⚠️ Asked once more before she is sent away: what is kept on the phone may be from before the owner gave her the post. */
function NoEsSuyo() {
  const releer = useReleerPuesto();
  const [yaSeSabe, setYaSeSabe] = useState(() => online() === false);
  useEffect(() => {
    if (yaSeSabe) return undefined;
    let sigue = true;
    const listo = () => sigue && setYaSeSabe(true);
    // Refused or with no answer, what was kept stands.
    releer().then(listo, listo);
    return () => {
      sigue = false;
    };
  }, [releer, yaSeSabe]);
  if (yaSeSabe) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PALETTE.fondo }}>
      <ActivityIndicator color={PALETTE.accion} />
    </View>
  );
}
