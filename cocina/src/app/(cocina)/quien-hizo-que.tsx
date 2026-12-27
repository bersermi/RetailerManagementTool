import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import type { Hecho } from '@/api/historial';
import { useHistorial, useKitchen, useServicios, useSuRol } from '@/api/hooks';
import { PLAZOS, detallesDe, diasDe, montoTexto, porDia, queTexto, tieneHistorial, type Plazo } from '@/lib/historial';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Ficha } from '@/ui/Ficha';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';

// ============================================================================
// *QUIÉN HIZO QUÉ*: what was cancelled, given back, discounted, moved in a till or counted with a difference; who, when and
// why. Card 154 of the board, on `0123`. Its door is *Mi cocina*, once she uses *Pedidos* or *Caja*.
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
  const suya = tieneHistorial(rol, servicios);
  const ahora = useAhora(60_000);
  const [plazo, setPlazo] = useState<Plazo>('semana');
  const [persona, setPersona] = useState<string | null>(null);
  const lectura = useHistorial(kitchenId, { activa: suya, ...diasDe(plazo, ahora), persona });
  // The people of the last answer stay while the next one comes, so the row does not jump.
  const [personas, setPersonas] = useState<readonly { readonly id: string; readonly nombre: string }[]>([]);
  const leidas = lectura.data?.pages[0]?.personas;
  const varias = lectura.data?.pages[0]?.varias === true;
  if (leidas !== undefined && leidas !== personas) setPersonas(leidas);

  if (rol !== undefined && servicios !== undefined && !suya) return <Redirect href="/" />;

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
                <Linea key={`${h.que}:${h.id}`} hecho={h} primera={i === 0} varias={varias} />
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

/** One thing done. An order's opens it. */
function Linea({ hecho, primera, varias }: { hecho: Hecho; primera: boolean; varias: boolean }) {
  const grande = useLetraGrande();
  const { pedido } = hecho;
  const monto = montoTexto(hecho);
  const detalles = detallesDe(hecho, varias);
  const caja = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZE.space,
    padding: SIZE.space,
    minHeight: SIZE.tapTarget,
    borderTopWidth: primera ? 0 : 1,
    borderTopColor: PALETTE.linea,
  } as const;
  const dentro = (
    <>
      <View style={{ flex: 1, gap: SIZE.rowGap, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }) }}>
        <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{queTexto(hecho)}</Text>
          {detalles.map((d) => (
            <Text key={d} style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
              {d}
            </Text>
          ))}
        </View>
        {monto !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{monto}</Text>}
      </View>
      {pedido !== null && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </>
  );
  if (pedido === null) {
    return (
      <View accessible style={caja}>
        {dentro}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[queTexto(hecho), monto, ...detalles].filter((x) => x !== null).join('. ')}
      accessibilityHint={ES.historial.verPedido}
      onPress={() => router.push({ pathname: '/pedido', params: { id: pedido.id, dia: pedido.dia, desde: 'historial' } })}
      style={caja}
    >
      {dentro}
    </Pressable>
  );
}
