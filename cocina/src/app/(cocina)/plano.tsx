import { Stack, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, useMesas, usePoderes, useSuRol } from '@/api/hooks';
import { llevaSuLugar } from '@/api/poderes';
import { alVolver } from '@/lib/atras';
import type { Plano } from '@/lib/plano';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { EditorDelPlano } from '@/ui/EditorDelPlano';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Text } from '@/ui/Texto';

// ============================================================================
// *TUS MESAS*, `/plano`: who runs the kitchen draws them. Card 196 of the board, on `0133`; ⚠️ off for
// everyone while Wera's switch `mesas` is off. The drawing is `@/ui/EditorDelPlano`'s.
// ⚠️ LEAVING WITH SOMETHING CHANGED ASKS FIRST. ⚠️ What she draws over stays as it was read: a read that lands
// meanwhile changes nothing under her.
// ============================================================================

const salir = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));

export default function TusMesas() {
  const t = ES.plano;
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const mesas = useMesas(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const poderes = usePoderes(kitchenId);
  const [sucio, setSucio] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [base, setBase] = useState<Plano | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const leido = mesas.data?.planos[0];
  if (leido !== undefined && !sucio && (base?.version !== leido.version || base.lugarId !== leido.lugarId)) setBase(leido);

  const volver = () => (sucio ? setSaliendo(true) : salir());
  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const banda = <Banda titulo={t.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: t.volver, onPress: volver }} />;
  const lleva = llevaSuLugar(rol, poderes, 'menu');
  const sinLeer = (mesas.isError && mesas.data === undefined) || (suRol.isError && rol === undefined);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      {kitchen !== null && base !== null && mesas.data?.seOfrece === true && lleva ? (
        <EditorDelPlano key={base.version ?? ''} kitchenId={kitchen.id} plano={base} banda={banda} onCambio={onCambio} onListo={salir} />
      ) : (
        <>
          {banda}
          <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
            {sinLeer ? (
              <>
                <Text style={texto}>{t.sinLeer}</Text>
                <BotonLleno
                  label={ES.cocina.otraVez}
                  busy={mesas.isFetching || suRol.isFetching}
                  onPress={() => {
                    void mesas.refetch();
                    void suRol.refetch();
                  }}
                />
              </>
            ) : mesas.data === undefined || rol === undefined || kitchen === null ? (
              <ActivityIndicator color={PALETTE.accion} />
            ) : (
              <Text style={texto}>{mesas.data.seOfrece ? t.noPuedes : t.apagado}</Text>
            )}
          </View>
        </>
      )}
      <HojaConfirmar
        visible={saliendo}
        titulo={t.salirTitulo}
        texto={t.salirTexto}
        confirmar={t.salir}
        confirmando={t.salir}
        cancelar={t.seguir}
        ocupado={false}
        quedarse
        onConfirmar={async () => {
          setSaliendo(false);
          setSucio(false);
          salir();
          return null;
        }}
        onCerrar={() => setSaliendo(false)}
      />
    </View>
  );
}
