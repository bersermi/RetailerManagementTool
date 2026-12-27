import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, View } from 'react-native';

import { useGuardarPrecios, useKitchen, usePlatillos, useSuRol, useSucursales } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { alVolver } from '@/lib/atras';
import { conEnter } from '@/lib/conEnter';
import { useNota } from '@/lib/NotaProvider';
import { alAbrir, casillasDe, preciosDe, type Escrito } from '@/lib/preciosDeLugar';
import { abiertasDe } from '@/lib/sucursal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT A DISH COSTS AT EACH OF HER PLACES, a box for each. Card 227 of the board, on `0145`; opened from the dish.
// ⚠️ THE MENU'S PRICE IS NOT WRITTEN HERE: it stands in each empty box, and that is what the place charges.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/preciosDeLugar`'s.
// ============================================================================

export default function Precios() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const platillos = usePlatillos(kitchenId);
  const sucursales = useSucursales(kitchenId).data;
  const { guardar, busy } = useGuardarPrecios(kitchenId);
  const { avisar } = useNota();
  // What she typed over what each box said; the others say what was read.
  const [escrito, setEscrito] = useState<Escrito>({});
  const [problema, setProblema] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  const menu = platillos.data;
  const platillo = menu?.platillos.find((p) => p.id === id);
  const abiertas = abiertasDe(sucursales);
  const casillas = menu === undefined || platillo === undefined ? [] : abiertas.flatMap((s) => casillasDe(platillo, menu, s.id));
  const deAntes = alAbrir(casillas);
  const sucio = casillas.some((c) => escrito[c.clave] !== undefined && escrito[c.clave] !== deAntes[c.clave]);

  const salir = () => (router.canGoBack() ? router.back() : router.replace('/platillos'));
  const volver = () => (sucio ? setSaliendo(true) : salir());
  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  async function enviar() {
    if (busy || platillo === undefined) return;
    Keyboard.dismiss();
    const dicho = preciosDe(casillas, { ...deAntes, ...escrito }, (lugar) => abiertas.find((s) => s.id === lugar)?.nombre ?? '');
    if ('falta' in dicho) return setProblema(dicho.falta);
    if (dicho.precios.length > 0) {
      const mal = await guardar(dicho.precios);
      if (mal !== null) return setProblema(mal);
      avisar(ES.preciosDeLugar.guardaste(platillo.nombre));
    }
    salir();
  }

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const banda = <Banda titulo={ES.preciosDeLugar.titulo} antetitulo={platillo?.nombre ?? kitchen?.displayName ?? null} volver={{ label: ES.platillos.volver, onPress: volver }} />;
  const puede = rol === 'owner' || rol === 'manager';

  if (menu === undefined || rol === undefined || sucursales === undefined || platillo === undefined || !puede || abiertas.length < 2) {
    const dice = rol !== undefined && !puede ? ES.platillos.soloLaDuena : menu !== undefined && platillo === undefined ? ES.platillos.yaNoEsta : sucursales !== undefined && abiertas.length < 2 ? ES.preciosDeLugar.unaSola : null;
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {dice !== null ? (
            <Text style={texto}>{dice}</Text>
          ) : platillos.isError && menu === undefined ? (
            <>
              <Text style={texto}>{ES.platillos.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={platillos.isFetching} onPress={() => void platillos.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno variante="principal" label={busy ? ES.platillos.guardando : ES.platillos.guardar} busy={busy} onPress={() => void enviar()} />
    </>
  );

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={banda} pie={pie} gap={SIZE.space * 1.25}>
        <Text style={texto}>{ES.preciosDeLugar.intro}</Text>
        {abiertas.map((s) => (
          <View key={s.id} style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {s.nombre}
            </Text>
            {casillas
              .filter((c) => c.lugar === s.id)
              .map((c) => (
                <Campo
                  key={c.clave}
                  label={c.tamano ?? ES.platillos.precio}
                  accessibilityLabel={ES.preciosDeLugar.casilla(s.nombre, c.tamano)}
                  placeholder={ES.preciosDeLugar.elDelMenu(formatMXN(c.general))}
                  value={escrito[c.clave] ?? deAntes[c.clave]}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  autoComplete="off"
                  editable={!busy}
                  onSubmitEditing={conEnter(() => void enviar())}
                  onChangeText={(dicho) => {
                    setProblema(null);
                    setEscrito((antes) => ({ ...antes, [c.clave]: dicho }));
                  }}
                />
              ))}
          </View>
        ))}
      </PantallaConPie>
      <HojaConfirmar
        visible={saliendo}
        titulo={ES.platillos.salirTitulo}
        texto={ES.preciosDeLugar.salirTexto}
        confirmar={ES.platillos.salir}
        confirmando={ES.platillos.salir}
        cancelar={ES.platillos.seguir}
        ocupado={false}
        quedarse
        onConfirmar={async () => {
          setSaliendo(false);
          salir();
          return null;
        }}
        onCerrar={() => setSaliendo(false)}
      />
    </>
  );
}
