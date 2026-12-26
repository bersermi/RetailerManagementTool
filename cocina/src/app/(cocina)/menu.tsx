import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGuardarMenu, useKitchen, useMenu, useServicios } from '@/api/hooks';
import type { Kitchen } from '@/api/kitchen';
import { TEXTO_MAXIMO, cabe, letrasDe } from '@/api/menu';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Formulario } from '@/ui/Formulario';
import { menuDe } from '@/vecinos/menu';
import { SeccionMenu } from '@/vecinos/ui/SeccionMenu';

// ============================================================================
// *TU MENÚ*. Card 75 of the board, on `0109`: one box where she writes, or pastes, what she already
// sends on WhatsApp, and under it the section her neighbours will read — Itacate's own part
// (`@/vecinos/ui/SeccionMenu`), live as she types. Opened from its row in *Tu página*.
//
// ⚠️ A MENU TOO LONG IS SAID, NEVER CUT: the box takes any length, since a paste cut at the limit
// would lose her last dishes without a word. ⚠️ EMPTY REMOVES IT, and it says so first.
// ⚠️ THE BOX OPENS ONCE HER MENU HAS BEEN READ, so saving never writes over one she was not shown.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================
export default function TuMenu() {
  const kitchen = useKitchen();
  const servicios = useServicios(kitchen?.id ?? null);
  const { menu, ofrecido } = useMenu(kitchen?.id ?? null);

  if (kitchen !== null && ofrecido && menu.data !== undefined) return <Form kitchen={kitchen} guardado={menu.data?.texto ?? ''} />;

  const apagado = servicios.data !== undefined && !ofrecido;
  const fallo = servicios.isError || menu.isError;
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={ES.menu.titulo} volver={{ label: ES.menu.volver, onPress: () => router.back() }} />
      <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
        {apagado ? (
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.loQueUsas.noDisponible}</Text>
        ) : fallo ? (
          <>
            <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.cocina.sinLeer}</Text>
            <BotonLleno
              label={ES.cocina.otraVez}
              busy={servicios.isFetching || menu.isFetching}
              onPress={() => void (servicios.isError ? servicios.refetch() : menu.refetch())}
            />
          </>
        ) : (
          <ActivityIndicator color={PALETTE.accion} />
        )}
      </View>
    </View>
  );
}

function Form({ kitchen, guardado }: { kitchen: Kitchen; guardado: string }) {
  const insets = useSafeAreaInsets();
  const { guardar, busy } = useGuardarMenu(kitchen.id);
  const [texto, setTexto] = useState(guardado);
  const [problema, setProblema] = useState<string | null>(null);
  const ahora = useAhora(60_000);

  const secciones = menuDe(texto);
  const quiet = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

  async function enviar() {
    if (busy) return;
    Keyboard.dismiss();
    if (!cabe(texto)) return setProblema(ES.menu.muyLargo(TEXTO_MAXIMO));
    const respuesta = await guardar(texto);
    setProblema(respuesta);
    if (respuesta === null) router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={ES.menu.titulo}
        antetitulo={kitchen.displayName}
        volver={{ label: ES.menu.volver, onPress: () => !busy && router.back() }}
      />
      <Formulario
        contentContainerStyle={{
          paddingHorizontal: SIZE.space * 2,
          paddingTop: SIZE.space * 2,
          paddingBottom: SIZE.space * 2 + insets.bottom,
          gap: SIZE.space,
        }}
      >
        <Text style={quiet}>{ES.menu.como}</Text>
        <Campo
          label={ES.menu.caja}
          value={texto}
          onChangeText={setTexto}
          placeholder={ES.menu.ejemplo}
          autoCapitalize="sentences"
          multiline
          alto={SIZE.tapTarget * 5}
          textAlignVertical="top"
          submitBehavior="newline"
          returnKeyType="default"
          editable={!busy}
        />
        <Text style={[quiet, { textAlign: 'right', marginTop: -SIZE.rowGap, color: cabe(texto) ? PALETTE.tintaApagada : PALETTE.error }]}>
          {ES.menu.cuenta(letrasDe(texto), TEXTO_MAXIMO)}
        </Text>

        <Text style={quiet}>{secciones.length === 0 ? ES.menu.vacio : ES.menu.aviso}</Text>
        {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
        <BotonLleno variante="principal" label={ES.menu.guardar} busy={busy} onPress={() => void enviar()} />

        {secciones.length > 0 && (
          <>
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada, marginTop: SIZE.rowGap }}>
              {ES.menu.asiSeVe}
            </Text>
            <SeccionMenu menu={secciones} dia={null} ahora={ahora} />
          </>
        )}
      </Formulario>
    </View>
  );
}
