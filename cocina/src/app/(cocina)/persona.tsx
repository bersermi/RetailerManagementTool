import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, usePersonas, useReglas, useSuRol } from '@/api/hooks';
import { llevaElEquipo, seCambia, type Miembro } from '@/api/personas';
import { alVolver } from '@/lib/atras';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { EditorDePersona, SalirDePersona } from '@/ui/EditorDePersona';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE PERSON ON A SCREEN OF ITS OWN: *Persona nueva* (`/persona`) and *Cambiar persona* (`?id=`). Card
// 150 of the board; the form is `@/ui/EditorDePersona`'s, and in a wide window *Equipo* draws it beside
// the list. *Invitar a alguien* opens it too, for who has no phone of her own.
// ⚠️ LEAVING WITH SOMETHING WRITTEN ASKS FIRST, as a dish does (`/platillo`).
// ============================================================================

function volverAlEquipo() {
  if (router.canGoBack()) router.back();
  else router.replace('/equipo');
}

export default function UnaPersona() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const personas = usePersonas(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const { reglas, fallo: sinReglas, leyendo, otraVez } = useReglas(kitchenId, rol === 'manager');
  const [sucio, setSucio] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [visto, setVisto] = useState<Miembro | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const volver = () => (sucio ? setSaliendo(true) : volverAlEquipo());
  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  const equipo = personas.data;
  // ⚠️ The one she opened stays as it was read: a read that lands while she types changes nothing under her.
  const leido = id === undefined ? undefined : equipo?.personas.find((m) => m.id === id);
  if (leido !== undefined && visto?.id !== leido.id) setVisto(leido);
  const miembro = id === undefined ? null : visto?.id === id ? visto : leido;
  const t = ES.personas;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const lleva = llevaElEquipo(rol, reglas);
  const leyendoReglas = rol === 'manager' && reglas === undefined;

  const banda = <Banda titulo={id === undefined ? t.nueva : t.editar} antetitulo={kitchen?.displayName ?? null} volver={{ label: t.volver, onPress: volver }} />;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      {kitchen !== null && equipo !== undefined && equipo.seOfrece && lleva && miembro !== undefined && (miembro === null || seCambia(miembro, rol)) ? (
        <EditorDePersona key={id ?? 'nueva'} banda={banda} kitchenId={kitchen.id} equipo={equipo} rol={rol} miembro={miembro} onCambio={onCambio} onListo={volverAlEquipo} />
      ) : (
        <>
          {banda}
          <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
            {(personas.isError && equipo === undefined) || (suRol.isError && rol === undefined) || (leyendoReglas && sinReglas) ? (
              <>
                <Text style={texto}>{t.sinLeer}</Text>
                <BotonLleno
                  label={ES.cocina.otraVez}
                  busy={personas.isFetching || suRol.isFetching || leyendo}
                  onPress={() => {
                    void personas.refetch();
                    void suRol.refetch();
                    if (leyendoReglas) otraVez();
                  }}
                />
              </>
            ) : equipo === undefined || rol === undefined || kitchen === null || leyendoReglas ? (
              <ActivityIndicator color={PALETTE.accion} />
            ) : (
              <Text style={texto}>{!equipo.seOfrece ? t.apagado : !lleva || miembro !== undefined ? t.noPuedes : t.yaNoEsta}</Text>
            )}
          </View>
        </>
      )}
      <SalirDePersona
        visible={saliendo}
        onSalir={() => {
          setSaliendo(false);
          setSucio(false);
          volverAlEquipo();
        }}
        onSeguir={() => setSaliendo(false)}
      />
    </View>
  );
}
