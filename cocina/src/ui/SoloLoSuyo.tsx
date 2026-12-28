import { Redirect } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, usePoderes, useReleerPuesto, useSuRol } from '@/api/hooks';
import { puedeAbrir } from '@/lib/cuartos';
import { useSenal } from '@/lib/useSenal';
import { PALETTE } from '@/theme/palette';

/** A screen of the root's stack, or *Hoy* when it is not of her post (`@/lib/cuartos`). ⚠️ What is not hers is never mounted, so it reads nothing. */
export function SoloLoSuyo({ ruta, children }: { ruta: string; children: ReactElement }) {
  const kitchenId = useKitchen()?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  return puedeAbrir(ruta, rol, poderes) ? children : <NoEsSuyo ruta={ruta} kitchenId={kitchenId} />;
}

/**
 * ⚠️ Asked once more before she is sent away: what is kept on the phone may be from before the owner gave her the post. ⚠️ DECIDED ON WHAT
 * THE ANSWER SAYS, never on its having come: when it is hers now this waits, and the screen above draws it as soon as it hears the same.
 */
function NoEsSuyo({ ruta, kitchenId }: { ruta: string; kitchenId: string | null }) {
  const releer = useReleerPuesto(kitchenId);
  const senal = useSenal();
  const [fuera, setFuera] = useState(false);
  useEffect(() => {
    let sigue = true;
    releer().then(
      (hoy) => {
        if (sigue && !puedeAbrir(ruta, hoy.rol, hoy.poderes)) setFuera(true);
      },
      // With no answer, what was kept stands.
      () => {
        if (sigue) setFuera(true);
      },
    );
    return () => {
      sigue = false;
    };
  }, [releer, ruta]);
  if (fuera || senal === false) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: PALETTE.fondo }}>
      <ActivityIndicator color={PALETTE.accion} />
    </View>
  );
}
