import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { guardada } from '@/api/fotos';
import { useKitchen, usePlatillos, useServicios, useSuRol } from '@/api/hooks';
import { seOfrece } from '@/api/menu';
import type { Grupo as Lista, Platillo } from '@/api/platillos';
import { useNota } from '@/lib/NotaProvider';
import { enCuantos, opcionesTexto, reglaTexto } from '@/lib/opciones';
import { partesDe, precioTexto } from '@/lib/platillos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DosLados } from '@/ui/DosLados';
import { EditorDePlatillo } from '@/ui/EditorDePlatillo';
import { Fila } from '@/ui/Fila';
import { Foto } from '@/ui/Foto';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { HojaDeOpciones } from '@/ui/HojaDeOpciones';
import { Icono } from '@/ui/Icono';

// ============================================================================
// *MENÚ*: her dishes, by the parts of her menu. Card 129 of the board, on `0113`; ⚠️ off for
// everyone while Wera's switch `platillos` is off. A dish opens where it is changed; *Agregar
// platillo* asks its name and its price. A helper reads it, and its names and prices are not hers.
//
// ⚠️ ON A PHONE a dish opens a screen of its own (`/platillo`); IN A WIDE WINDOW it opens beside the
// list, which stays in sight. Another dish tapped with something unsaved asks first.
// ⚠️ `unknown` IS NOT `none`: a menu not read says so, never *Escribe lo que vendes*.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

/** What the box at the right holds: nothing, a new dish, or one of hers. `vuelta` empties it for another. */
interface Abierto {
  readonly platillo: Platillo | null;
  readonly vuelta: number;
  readonly recien?: string;
}

export default function Menu() {
  const insets = useSafeAreaInsets();
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const platillos = usePlatillos(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const conTexto = seOfrece(useServicios(kitchenId).data);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const { avisar } = useNota();
  const [opciones, setOpciones] = useState<Lista | null>(null);
  const [sucio, setSucio] = useState(false);
  // Where she was going when something was still unsaved; `volver` leaves the room.
  const [pendiente, setPendiente] = useState<Abierto | 'volver' | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const menu = platillos.data;
  const puede = rol === 'owner' || rol === 'manager';
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));

  function abrir(platillo: Platillo | null) {
    if (!ancha) return router.push(platillo === null ? '/platillo' : { pathname: '/platillo', params: { id: platillo.id } });
    if (platillo !== null && abierto?.platillo?.id === platillo.id) return;
    const destino = { platillo, vuelta: (abierto?.vuelta ?? 0) + 1 };
    if (sucio) setPendiente(destino);
    else setAbierto(destino);
  }

  const banda = (
    <Banda
      titulo={ES.platillos.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: ES.platillos.volver, onPress: () => (ancha && sucio ? setPendiente('volver') : salir()) }}
    />
  );

  if (kitchen === null || menu === undefined || !menu.seOfrecen) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {menu !== undefined && !menu.seOfrecen ? (
            <Text style={texto}>{ES.platillos.apagado}</Text>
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

  const lista = (
    <>
      {menu.platillos.length === 0 ? (
        <Text style={texto}>{ES.platillos.vacio}</Text>
      ) : (
        partesDe(menu).map((parte) => (
          <View key={parte.id ?? 'sin'} style={{ gap: SIZE.rowGap }}>
            {parte.nombre !== null && (
              <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
                {parte.nombre}
              </Text>
            )}
            <Grupo sinIconos>
              {parte.platillos.map((p) => (
                <Renglon key={p.id} platillo={p} pide={menu.grupos.filter((g) => p.grupos.includes(g.id)).map((g) => g.nombre)} elegido={ancha && abierto?.platillo?.id === p.id} onPress={puede ? () => abrir(p) : undefined} />
              ))}
            </Grupo>
          </View>
        ))
      )}
      {/* ⚠️ Only once she has written one: a kitchen of three dishes never meets the word. */}
      {menu.grupos.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
            {ES.opciones.titulo}
          </Text>
          <Grupo sinIconos>
            {menu.grupos.map((g) => (
              <RenglonDeOpciones key={g.id} lista={g} platillos={enCuantos(menu, g.id)} onPress={puede ? () => setOpciones(g) : undefined} />
            ))}
          </Grupo>
        </View>
      )}
      {rol !== undefined && !puede && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.platillos.soloMirar}</Text>}
      {puede && conTexto && (
        <Grupo>
          <Fila icono="pencil-outline" titulo={ES.platillos.menuEscrito} detalle={ES.platillos.menuEscritoDetalle} onPress={() => router.push('/menu')} />
        </Grupo>
      )}
    </>
  );
  const hoja = opciones !== null && (
    <HojaDeOpciones
      kitchenId={kitchen.id}
      menu={menu}
      abre={opciones}
      onCerrar={() => setOpciones(null)}
      onListo={({ kind, nombre }) => {
        setOpciones(null);
        avisar(kind === 'guardada' ? ES.opciones.guardaste(nombre) : ES.platillos.quitaste(nombre));
      }}
    />
  );
  const agregar = puede ? <BotonLleno variante="principal" icon="plus" label={ES.platillos.agregar} onPress={() => abrir(null)} /> : null;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          izquierda={lista}
          derecha={
            puede && (
              <>
                {agregar}
                {abierto === null ? (
                  menu.platillos.length > 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.platillos.eligeUno}</Text>
                ) : (
                  <EditorDePlatillo
                    key={abierto.vuelta}
                    enCaja
                    kitchen={kitchen}
                    menu={menu}
                    platillo={abierto.platillo}
                    recien={abierto.recien ?? null}
                    onCambio={onCambio}
                    onListo={(otro) => setAbierto(otro === null ? null : { platillo: null, vuelta: abierto.vuelta + 1, recien: otro })}
                  />
                )}
              </>
            )
          }
        />
        {hoja}
        <HojaConfirmar
          visible={pendiente !== null}
          titulo={ES.platillos.salirTitulo}
          texto={ES.platillos.salirTexto}
          confirmar={ES.platillos.salir}
          confirmando={ES.platillos.salir}
          cancelar={ES.platillos.seguir}
          ocupado={false}
          onConfirmar={async () => {
            const destino = pendiente;
            setPendiente(null);
            setSucio(false);
            if (destino === 'volver') salir();
            else setAbierto(destino);
            return null;
          }}
          onCerrar={() => setPendiente(null)}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {banda}
      <ScrollView contentContainerStyle={{ padding: SIZE.space * 2, gap: SIZE.space * 1.5 }}>{lista}</ScrollView>
      {agregar !== null && (
        <View style={{ paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space, paddingBottom: insets.bottom + SIZE.space, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
          {agregar}
        </View>
      )}
      {hoja}
    </View>
  );
}

const LADO_DE_FOTO = 44;

function Renglon({ platillo: p, pide, elegido, onPress }: { platillo: Platillo; pide: readonly string[]; elegido: boolean; onPress?: () => void }) {
  const precio = precioTexto(p);
  const apagado = p.activo ? null : ES.platillos.noSeVende;
  const contenido = (
    <>
      {p.foto !== null && (
        <View style={{ width: LADO_DE_FOTO, height: LADO_DE_FOTO, borderRadius: ESQUINA.hoja, overflow: 'hidden', backgroundColor: PALETTE.banda }}>
          <Foto foto={guardada(p.foto)} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: p.activo ? PALETTE.tinta : PALETTE.tintaApagada }}>{p.nombre}</Text>
        {p.descripcion !== null && (
          <Text numberOfLines={2} style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>
            {p.descripcion}
          </Text>
        )}
        {pide.length > 0 && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{pide.join(' · ')}</Text>}
        {p.tamanos.length > 0 && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{precio}</Text>}
        {apagado !== null && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{apagado}</Text>}
      </View>
      {p.tamanos.length === 0 && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{precio}</Text>}
      {onPress !== undefined && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </>
  );
  const fila = {
    minHeight: SIZE.tapTarget + SIZE.rowGap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZE.space,
    paddingHorizontal: SIZE.space,
    paddingVertical: SIZE.rowGap,
  } as const;
  if (onPress === undefined) return <View style={fila}>{contenido}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[ES.platillos.editarAyuda(p.nombre), precio, apagado].filter((x) => x !== null).join('. ')}
      accessibilityState={{ selected: elegido }}
      onPress={onPress}
      style={({ pressed }) => [fila, { backgroundColor: elegido ? PALETTE.accionSuave : pressed ? PALETTE.fondo : PALETTE.superficie }]}
    >
      {contenido}
    </Pressable>
  );
}

/** One of her lists: its name, what is in it and in how many dishes. */
function RenglonDeOpciones({ lista, platillos, onPress }: { lista: Lista; platillos: number; onPress?: () => void }) {
  const detalle = `${reglaTexto(lista)} · ${ES.opciones.enUso(platillos)}`;
  return (
    <Pressable
      accessibilityRole={onPress === undefined ? undefined : 'button'}
      accessibilityLabel={`${lista.nombre}. ${opcionesTexto(lista)}. ${detalle}`}
      disabled={onPress === undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + SIZE.rowGap,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.rowGap,
        backgroundColor: pressed ? PALETTE.fondo : PALETTE.superficie,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{lista.nombre}</Text>
        <Text numberOfLines={2} style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tinta }}>
          {opcionesTexto(lista)}
        </Text>
        <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{detalle}</Text>
      </View>
      {onPress !== undefined && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </Pressable>
  );
}
