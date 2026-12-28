import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useHistorial, useKitchen, usePoderes, useServicios, useSuRol } from '@/api/hooks';
import { PLAZOS, diasDe, porDia, tieneHistorial, type Plazo } from '@/lib/historial';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DeCualSucursal, useNombreDeSucursal } from '@/ui/DeCualSucursal';
import { Ficha } from '@/ui/Ficha';
import { LineaDeHistorial } from '@/ui/LineaDeHistorial';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// *QUIÉN HIZO QUÉ*: what was cancelled, given back, discounted, moved in a till or counted with a difference; who, when and
// why. Card 154 of the board, on `0125`. Its door is *Mi cocina*, once she uses *Pedidos* or *Caja*.
//
// ⚠️ WHOEVER RUNS THE KITCHEN ALONE: a helper has no door to it, one who reaches it is sent to *Hoy*, and the database
// refuses her. ⚠️ NOTHING HERE ERASES OR HIDES A LINE.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/historial`'s.
// ============================================================================

export default function QuienHizoQue() {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const servicios = useServicios(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const suya = tieneHistorial(rol, servicios, poderes);
  const ahora = useAhora(60_000);
  const [plazo, setPlazo] = useState<Plazo>('semana');
  // Opened from one of her team (*Tu equipo*), it begins with that person's.
  const { persona: deUna } = useLocalSearchParams<{ persona?: string }>();
  const [persona, setPersona] = useState<string | null>(deUna ?? null);
  const [lugar, setLugar] = useState<string | null>(null);
  const sucursal = useNombreDeSucursal(kitchenId);
  const lectura = useHistorial(kitchenId, { activa: suya, ...diasDe(plazo, ahora), lugar, persona });
  // The people of the last answer stay while the next one comes, so the row does not jump.
  const [personas, setPersonas] = useState<readonly { readonly id: string; readonly nombre: string }[]>([]);
  const leidas = lectura.data?.pages[0]?.personas;
  const varias = lectura.data?.pages[0]?.varias === true;
  if (leidas !== undefined && leidas !== personas) setPersonas(leidas);

  // A helper's powers not read yet are not a no.
  if (rol !== undefined && servicios !== undefined && !suya && (rol !== 'staff' || poderes !== undefined)) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const etiqueta = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));
  const hechos = lectura.data?.pages.flatMap((p) => p.hechos);
  const sinLeer = lectura.isError || lectura.fetchStatus === 'paused';

  return (
    <PantallaConPie banda={<Banda titulo={ES.historial.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.historial.volver, onPress: volver }} />} pie={null} gap={SIZE.space * 1.5}>
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={etiqueta}>{ES.historial.cuando}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.historial.cuando} style={fila}>
          {PLAZOS.map((p) => (
            <Ficha key={p} texto={ES.historial.plazos[p]} on={p === plazo} disabled={false} onPress={() => setPlazo(p)} />
          ))}
        </View>
      </View>
      <DeCualSucursal kitchenId={kitchenId} de={lugar} onElegir={setLugar} />
      {personas.length > 0 && (varias || personas.length > 1 || persona !== null) && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={etiqueta}>{ES.historial.deQuien}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.historial.deQuien} style={fila}>
            <Ficha texto={ES.historial.todos} on={persona === null} disabled={false} onPress={() => setPersona(null)} />
            {personas.map((p) => (
              <Ficha key={p.id} texto={p.nombre} on={p.id === persona} disabled={false} onPress={() => setPersona(p.id)} />
            ))}
          </View>
        </View>
      )}
      {hechos !== undefined && hechos.length === 0 && lectura.hasNextPage !== true && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={{ ...texto, fontWeight: '600' }}>{ES.historial.nada}</Text>
          <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.historial.nadaDetalle}</Text>
        </View>
      )}
      {hechos !== undefined &&
        porDia(hechos, ahora).map((d) => (
          <View key={d.dia} style={{ gap: SIZE.rowGap }}>
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {d.titulo}
            </Text>
            <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
              {d.hechos.map((h, i) => (
                <LineaDeHistorial key={`${h.que}:${h.id}`} hecho={h} primera={i === 0} varias={varias} sucursal={lugar === null ? sucursal(h.lugar) : null} />
              ))}
            </View>
          </View>
        ))}
      {sinLeer ? (
        <>
          <Text accessibilityRole="alert" style={texto}>
            {ES.historial.sinLeer}
          </Text>
          <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void (hechos === undefined ? lectura.refetch() : lectura.fetchNextPage())} />
        </>
      ) : hechos === undefined ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <ActivityIndicator color={PALETTE.accion} />
          <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.historial.leyendo}</Text>
        </View>
      ) : (
        lectura.hasNextPage && <BotonLleno label={ES.historial.masAntes} busy={lectura.isFetchingNextPage} onPress={() => void lectura.fetchNextPage()} />
      )}
    </PantallaConPie>
  );
}
