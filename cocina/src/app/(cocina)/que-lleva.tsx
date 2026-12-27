import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useGuardarInsumos, useGuardarReceta, useInsumos, useKitchen, usePlatillos, usePrecios, useRecetas, useServicios, useSuRol } from '@/api/hooks';
import type { LoQueLleva } from '@/api/recetas';
import { alVolver } from '@/lib/atras';
import { costoDe } from '@/lib/costos';
import { usaInsumos } from '@/lib/insumos';
import { useNota } from '@/lib/NotaProvider';
import { llevaTexto, partesDe, porEscribir, recetaDe, type Parte } from '@/lib/recetas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { CuantoCuesta } from '@/ui/CuantoCuesta';
import { DosLados } from '@/ui/DosLados';
import { EditorDeReceta } from '@/ui/EditorDeReceta';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// *QUÉ LLEVA* A DISH: the supplies it uses, of the dish itself, of each size and of each option it asks for. Card 206 of the
// board, on `0137`; opened from the dish. ⚠️ Hers only while she uses *Insumos*.
// ⚠️ A DISH WITH NO SIZES NOR OPTIONS OPENS ON ITS SUPPLIES; the others, on their parts.
// ⚠️ ON A PHONE a part takes the screen; IN A WIDE WINDOW it stands beside the list. Leaving with something written asks first.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/recetas`'.
// ============================================================================

export default function QueLleva() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const activa = usaInsumos(servicios);
  const rol = useSuRol(kitchenId).data;
  const menu = usePlatillos(kitchenId).data;
  const lectura = useRecetas(kitchenId, { activa });
  const lecturaInsumos = useInsumos(kitchenId, { activa });
  const precios = usePrecios(kitchenId, { activa: activa && lecturaInsumos.data?.compras === true }).data;
  const { guardar, busy } = useGuardarReceta(kitchenId);
  const deInsumos = useGuardarInsumos(kitchenId);
  const { avisar } = useNota();
  const [elegida, setElegida] = useState<string | null>(null);
  const [sucio, setSucio] = useState(false);
  // Where she was going with something unsaved: another part, its list (`null`), or out.
  const [pendiente, setPendiente] = useState<{ readonly a: string | null } | 'salir' | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const salir = () => (router.canGoBack() ? router.back() : router.replace('/platillos'));
  const platillo = menu?.platillos.find((p) => p.id === id);
  const partes = platillo === undefined || menu === undefined ? [] : partesDe(platillo, menu);
  const sola = partes.length === 1;
  const abierta = partes.find((p) => p.id === elegida) ?? (sola ? partes[0] : undefined);

  const ir = (a: string | null) => (sucio ? setPendiente({ a }) : setElegida(a));
  const volver = () => (sucio ? setPendiente('salir') : salir());
  // A phone's step back from a part is its list.
  const atras = !ancha && !sola && abierta !== undefined ? () => ir(null) : null;
  const atrapa = pendiente === null && (sucio || atras !== null);
  useEffect(() => {
    if (!atrapa) return undefined;
    const sub = alVolver(() => {
      if (atras !== null) atras();
      else setPendiente('salir');
      return true;
    });
    return () => sub.remove();
  });

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const banda = <Banda titulo={ES.recetas.titulo} antetitulo={platillo?.nombre ?? kitchen?.displayName ?? null} volver={{ label: ES.recetas.volver, onPress: atras ?? volver }} />;
  const recetas = lectura.data;
  const insumos = lecturaInsumos.data;
  const fallo = (lectura.isError && recetas === undefined) || (lecturaInsumos.isError && insumos === undefined);
  const puede = rol === 'owner' || rol === 'manager';

  const pregunta = (
    <HojaConfirmar
      visible={pendiente !== null}
      titulo={ES.platillos.salirTitulo}
      texto={ES.recetas.salirTexto}
      confirmar={ES.platillos.salir}
      confirmando={ES.platillos.salir}
      cancelar={ES.platillos.seguir}
      ocupado={false}
      quedarse
      onConfirmar={async () => {
        const destino = pendiente;
        setPendiente(null);
        setSucio(false);
        if (destino === 'salir') salir();
        else if (destino !== null) setElegida(destino.a);
        return null;
      }}
      onCerrar={() => setPendiente(null)}
    />
  );

  if (kitchen === null || menu === undefined || platillo === undefined || recetas === undefined || insumos === undefined || !recetas.seOfrece || !activa || !puede) {
    const dice = servicios !== undefined && !activa ? ES.recetas.noSeOfrece : rol !== undefined && !puede ? ES.recetas.soloQuienLleva : recetas?.seOfrece === false ? ES.recetas.noSeOfrece : menu !== undefined && platillo === undefined ? ES.recetas.yaNoEsta : null;
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {dice !== null ? (
            <Text style={texto}>{dice}</Text>
          ) : fallo ? (
            <>
              <Text style={texto}>{ES.recetas.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching || lecturaInsumos.isFetching} onPress={() => void Promise.all([lectura.refetch(), lecturaInsumos.refetch()])} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const costo = precios?.seOfrece === true ? costoDe(platillo, menu, recetas, insumos, precios) : null;
  // ⚠️ It is of what is saved: with something else written it would not be true.
  const cuesta = costo === null || sucio ? null : <CuantoCuesta costo={costo} />;

  const editor = (marco: Marco) =>
    abierta === undefined ? null : (
      <EditorDeReceta
        key={abierta.id}
        parte={abierta}
        titulo={abierta.nombre}
        lleva={recetaDe(recetas, abierta.id)}
        insumos={insumos}
        busy={busy || deInsumos.busy}
        onInsumos={deInsumos.guardar}
        onCambio={onCambio}
        onGuardar={async (receta) => {
          const mal = await guardar(receta);
          if (mal !== null) return mal;
          setSucio(false);
          avisar(ES.recetas.guardaste(abierta.de === 'platillo' ? platillo.nombre : abierta.nombre));
          if (sola) salir();
          else setElegida(null);
          return null;
        }}
        onAtras={null}
        marco={marco}
      />
    );

  const lista = (
    <>
      <Text style={quieto}>{sola ? ES.recetas.introUno : ES.recetas.intro}</Text>
      {porGrupos(partes).map(({ grupo, suyas }) => (
        <View key={grupo ?? ''} style={{ gap: SIZE.rowGap }}>
          {grupo !== null && (
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {grupo}
            </Text>
          )}
          <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
            {suyas.map((p, n) => (
              <UnaParte key={p.id} parte={p} lleva={recetaDe(recetas, p.id)} dice={llevaTexto(recetaDe(recetas, p.id), insumos)} primero={n === 0} abierta={ancha && abierta?.id === p.id} onPress={() => abierta?.id !== p.id && ir(p.id)} />
            ))}
          </View>
        </View>
      ))}
      {cuesta}
    </>
  );

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        <Stack.Screen options={{ gestureEnabled: !sucio }} />
        {banda}
        <DosLados conPie izquierda={lista} derecha={editor(EnCaja) ?? <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.recetas.eligeUna}</Text>} />
        {pregunta}
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !sucio && atras === null }} />
      {editor(({ titulo, cuerpo, pie }) => (
        <PantallaConPie banda={banda} pie={pie} gap={SIZE.space * 1.25}>
          {sola ? (
            <Text style={quieto}>{ES.recetas.introUno}</Text>
          ) : (
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {titulo}
            </Text>
          )}
          {cuerpo}
          {sola && cuesta}
        </PantallaConPie>
      )) ?? (
        <PantallaConPie banda={banda} pie={null} gap={SIZE.space * 1.5}>
          {lista}
        </PantallaConPie>
      )}
      {pregunta}
    </>
  );
}

/** Its own and its sizes first, under no heading; then each list of options under its name. */
function porGrupos(partes: readonly Parte[]): readonly { readonly grupo: string | null; readonly suyas: readonly Parte[] }[] {
  const grupos = [...new Set(partes.map((p) => p.grupo))];
  return grupos.map((grupo) => ({ grupo, suyas: partes.filter((p) => p.grupo === grupo) }));
}

function UnaParte({ parte: p, lleva, dice, primero, abierta, onPress }: { parte: Parte; lleva: readonly LoQueLleva[]; dice: string | null; primero: boolean; abierta: boolean; onPress: () => void }) {
  const mal = porEscribir(lleva);
  const detalle = mal ? ES.recetas.otraVez : (dice ?? ES.recetas.sinEscribir);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.nombre}. ${detalle}`}
      accessibilityState={{ selected: abierta }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + SIZE.rowGap,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.rowGap,
        padding: SIZE.space,
        borderTopWidth: primero ? 0 : 1,
        borderTopColor: PALETTE.linea,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: abierta ? PALETTE.accion : PALETTE.tinta }}>{p.nombre}</Text>
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: mal ? PALETTE.marca : PALETTE.tintaApagada }}>{detalle}</Text>
      </View>
      <Icono name="chevron-right" size={18} color={PALETTE.tintaApagada} />
    </Pressable>
  );
}
