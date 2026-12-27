import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { Comandas } from '@/api/comandas';
import { useComandas, useGuardarEstaciones, useKitchen, usePlatillos, useSuRol } from '@/api/hooks';
import type { Categoria } from '@/api/platillos';
import { alVolver } from '@/lib/atras';
import { revisarEstaciones, type Estacion } from '@/lib/comandas';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// *ESTACIONES DE COCINA*, `/estaciones`: where each part of the menu is made. Card 210 of the board, on `0136`.
// ⚠️ OPTIONAL: a kitchen with none has one screen with everything, and never needs to come here.
// ⚠️ LEAVING WITH SOMETHING CHANGED ASKS FIRST; what is read meanwhile changes nothing under her.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

/** The database takes twelve. */
const HASTA = 12;

const salir = () => (router.canGoBack() ? router.back() : router.replace('/comandas'));

export default function Estaciones() {
  const t = ES.estaciones;
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const comandas = useComandas(kitchenId);
  const menu = usePlatillos(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const lleva = rol === 'owner' || rol === 'manager';
  const listo = kitchen !== null && comandas.data?.seOfrece === true && lleva && (menu.data !== undefined || menu.isError);
  if (listo) return <Editor kitchenId={kitchen.id} nombre={kitchen.displayName} leidas={comandas.data as Comandas} categorias={menu.data?.categorias ?? []} />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const sinLeer = (comandas.isError && comandas.data === undefined) || (suRol.isError && rol === undefined);
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={t.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: t.volver, onPress: salir }} />
      <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
        {sinLeer ? (
          <>
            <Text style={texto}>{ES.comandas.sinLeer}</Text>
            <BotonLleno
              label={ES.cocina.otraVez}
              busy={comandas.isFetching || suRol.isFetching}
              onPress={() => {
                void comandas.refetch();
                void suRol.refetch();
              }}
            />
          </>
        ) : comandas.data === undefined || rol === undefined ? (
          <ActivityIndicator color={PALETTE.accion} />
        ) : (
          <Text style={texto}>{!comandas.data.seOfrece ? ES.comandas.apagado : lleva ? ES.comandas.sinLeer : t.noPuedes}</Text>
        )}
      </View>
    </View>
  );
}

function Editor({ kitchenId, nombre, leidas, categorias }: { kitchenId: string; nombre: string; leidas: Comandas; categorias: readonly Categoria[] }) {
  const t = ES.estaciones;
  const [estaciones, setEstaciones] = useState<readonly Estacion[]>(leidas.estaciones);
  const [sucio, setSucio] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const { guardar, busy } = useGuardarEstaciones(kitchenId);
  const { avisar } = useNota();

  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  function cambiar(nuevas: readonly Estacion[]) {
    setEstaciones(nuevas);
    setSucio(true);
    setProblema(null);
  }
  const agregar = (n: string) => cambiar([...estaciones, { id: newId(), nombre: n, categorias: [] }]);
  /** A category goes out of one station; `null` is every one. */
  const poner = (categoria: string, en: string | null) =>
    cambiar(estaciones.map((e) => ({ ...e, categorias: [...e.categorias.filter((c) => c !== categoria), ...(e.id === en ? [categoria] : [])] })));

  async function onGuardar() {
    const falla = revisarEstaciones(estaciones);
    if (falla !== null) return setProblema(t[falla]);
    const porque = await guardar(estaciones);
    if (porque !== null) return setProblema(porque);
    setSucio(false);
    avisar(t.guardaste);
    salir();
  }

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const titulo = { ...letraEncabezado(SIZE), color: PALETTE.tinta } as const;
  const usados = estaciones.map((e) => e.nombre.trim().toLowerCase());
  const sugeridas = t.sugeridas.filter((s) => !usados.includes(s.toLowerCase()));
  const conNombre = estaciones.filter((e) => e.nombre.trim() !== '');
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      <PantallaConPie
        gap={SIZE.space * 2}
        banda={<Banda titulo={t.titulo} antetitulo={nombre} volver={{ label: t.volver, onPress: () => (sucio ? setSaliendo(true) : salir()) }} />}
        pie={
          <>
            {problema !== null && (
              <Text accessibilityLiveRegion="polite" style={{ ...texto, color: PALETTE.error }}>
                {problema}
              </Text>
            )}
            <BotonLleno variante="principal" label={t.guardar} busy={busy} onPress={() => void onGuardar()} />
          </>
        }
      >
        <Text style={texto}>{t.explica}</Text>
        {estaciones.map((e, i) => (
          <Campo
            key={e.id}
            label={t.nombre(i + 1)}
            value={e.nombre}
            maxLength={30}
            autoFocus={e.nombre === '' && sucio && i === estaciones.length - 1}
            accion={{ etiqueta: t.quitarSin, dice: e.nombre.trim() === '' ? undefined : t.quitar(e.nombre.trim()), onPress: () => cambiar(estaciones.filter((x) => x.id !== e.id)) }}
            onChangeText={(n) => cambiar(estaciones.map((x) => (x.id === e.id ? { ...x, nombre: n } : x)))}
          />
        ))}
        {estaciones.length < HASTA && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {sugeridas.map((s) => (
              <BotonLleno key={s} icon="plus" label={s} onPress={() => agregar(s)} />
            ))}
            <BotonLleno variante="discreto" icon="plus" label={t.agregar} onPress={() => agregar('')} />
          </View>
        )}
        {0 < conNombre.length && (
          <View style={{ gap: SIZE.space }}>
            <View style={{ gap: 2 }}>
              <Text accessibilityRole="header" style={titulo}>
                {t.queHace}
              </Text>
              <Text style={nota}>{categorias.length === 0 ? t.sinCategorias : t.queHaceDetalle}</Text>
            </View>
            {categorias.map((c) => {
              const suya = conNombre.find((e) => e.categorias.includes(c.id));
              return (
                <View key={c.id} style={{ gap: SIZE.rowGap }}>
                  <Text style={{ ...texto, fontWeight: '600' }}>{c.nombre}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel={c.nombre} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
                    <Ficha texto={t.enTodas} on={suya === undefined} disabled={busy} onPress={() => poner(c.id, null)} />
                    {conNombre.map((e) => (
                      <Ficha key={e.id} texto={e.nombre.trim()} on={e.id === suya?.id} disabled={busy} onPress={() => poner(c.id, e.id)} />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </PantallaConPie>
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
    </>
  );
}
