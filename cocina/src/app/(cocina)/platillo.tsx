import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, usePlatillos, useSuRol } from '@/api/hooks';
import type { Platillo } from '@/api/platillos';
import { alVolver } from '@/lib/atras';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { EditorDePlatillo } from '@/ui/EditorDePlatillo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE DISH ON A SCREEN OF ITS OWN: *Platillo nuevo* (`/platillo`) and *Cambiar platillo* (`?id=`).
// Card 129 of the board; the form is `@/ui/EditorDePlatillo`'s, and in a wide window *Menú* draws it
// beside the list instead.
// ⚠️ LEAVING WITH SOMETHING WRITTEN ASKS FIRST — *Volver*, Android's back and Escape; the iPhone's
// swipe is off meanwhile, since it asks nothing.
// ⚠️ OPENED ON THE DISH AS IT WAS READ, and kept: a read that lands while she types changes nothing under her.
// ============================================================================

function volverAlMenu() {
  if (router.canGoBack()) router.back();
  else router.replace('/platillos');
}

export default function UnPlatillo() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const platillos = usePlatillos(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const [vuelta, setVuelta] = useState(0);
  const [recien, setRecien] = useState<string | null>(null);
  const [sucio, setSucio] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [visto, setVisto] = useState<Platillo | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const volver = () => (sucio ? setSaliendo(true) : volverAlMenu());
  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  const menu = platillos.data;
  // ⚠️ THE ONE SHE OPENED STAYS, even taken off on another phone meanwhile: her save is what tells her.
  const leido = id === undefined ? undefined : menu?.platillos.find((p) => p.id === id);
  if (leido !== undefined && visto?.id !== leido.id) setVisto(leido);
  const platillo = id === undefined ? null : visto?.id === id ? visto : leido;
  const puede = rol === 'owner' || rol === 'manager';
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

  const banda = <Banda titulo={id === undefined ? ES.platillos.nuevo : ES.platillos.editar} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.platillos.volver, onPress: volver }} />;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      {kitchen !== null && menu !== undefined && menu.seOfrecen && puede && platillo !== undefined ? (
        <EditorDePlatillo
          key={`${id ?? 'nuevo'}-${vuelta}`}
          banda={banda}
          kitchen={kitchen}
          menu={menu}
          platillo={platillo}
          recien={recien}
          onCambio={onCambio}
          onListo={(otro) => {
            if (otro === null) return volverAlMenu();
            setRecien(otro);
            setVuelta((v) => v + 1);
          }}
        />
      ) : (
        <>
          {banda}
          <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
            {(platillos.isError && menu === undefined) || (suRol.isError && rol === undefined) ? (
              <>
                <Text style={texto}>{ES.platillos.sinLeer}</Text>
                <BotonLleno label={ES.cocina.otraVez} busy={platillos.isFetching || suRol.isFetching} onPress={() => void Promise.all([platillos.refetch(), suRol.refetch()])} />
              </>
            ) : menu === undefined || rol === undefined || kitchen === null ? (
              <ActivityIndicator color={PALETTE.accion} />
            ) : (
              <Text style={texto}>{!menu.seOfrecen ? ES.platillos.apagado : !puede ? ES.platillos.soloLaDuena : ES.platillos.yaNoEsta}</Text>
            )}
          </View>
        </>
      )}
      <SalirSinGuardar
        visible={saliendo}
        onSalir={() => {
          setSaliendo(false);
          setSucio(false);
          volverAlMenu();
        }}
        onSeguir={() => setSaliendo(false)}
      />
    </View>
  );
}

/** *¿Salir sin guardar?* */
function SalirSinGuardar({ visible, onSalir, onSeguir }: { visible: boolean; onSalir: () => void; onSeguir: () => void }) {
  return (
    <HojaConfirmar
      visible={visible}
      titulo={ES.platillos.salirTitulo}
      texto={ES.platillos.salirTexto}
      confirmar={ES.platillos.salir}
      confirmando={ES.platillos.salir}
      cancelar={ES.platillos.seguir}
      ocupado={false}
      quedarse
      onConfirmar={async () => {
        onSalir();
        return null;
      }}
      onCerrar={onSeguir}
    />
  );
}
