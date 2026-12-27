import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import type { Caja } from '@/api/caja';
import { useDetalleDeVentas, useHojaDeCaja, useKitchen, usePlatillos, useServicios, useSuRol, useVentas } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { cierreDe, diferenciaTexto, usaCaja } from '@/lib/caja';
import { PLAZOS, diasDe, tieneHistorial, type Plazo } from '@/lib/historial';
import { usaInsumos } from '@/lib/insumos';
import { fecha, usaPedidos } from '@/lib/pedidos';
import { useAhora } from '@/lib/useAhora';
import { momentOf } from '@/lib/ventana';
import {
  conSigno,
  corteDe,
  cruzoDeDia,
  notaDeCobros,
  porCanal,
  porMetodo,
  porPersona,
  promedio,
  restoDelCorte,
  totalDeVentas,
  type LineaDeCorte,
  type Parte,
} from '@/lib/ventas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado, letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { ComisionDeApps } from '@/ui/ComisionDeApps';
import { CompartirImagen } from '@/ui/CompartirImagen';
import { Ficha } from '@/ui/Ficha';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EstadoDelMes } from '@/ui/EstadoDelMes';
import { LoQueDeja } from '@/ui/LoQueDeja';
import { NumerosDeVentas } from '@/ui/NumerosDeVentas';
import { Enlace } from '@/ui/Paso';

// ============================================================================
// *VENTAS Y CORTES*: what was charged, how, from where and by whom; and each till closed, to send as a picture. Card
// wera-mx/pendientes E3-11, on `0126`. Its doors are *Mi cocina* and the foot of *Caja*.
//
// ⚠️ WHOEVER RUNS THE KITCHEN ALONE, as *Quién hizo qué*: the cash charged says what should be in the till.
// ⚠️ A WAY OF ADDING IT UP IS DRAWN ONLY WHEN IT TELLS SOMETHING APART: a kitchen of one person that sells over its counter reads
// how much and how it was paid.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); what it adds up is `@/lib/ventas`'s.
// ============================================================================

export default function VentasYCortes() {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const servicios = useServicios(kitchenId).data;
  const suya = tieneHistorial(rol, servicios);
  const ahora = useAhora(60_000);
  const [plazo, setPlazo] = useState<Plazo>('hoy');
  const dias = diasDe(plazo, ahora);
  const lectura = useVentas(kitchenId, { activa: suya, ...dias });
  const platillos = usePlatillos(suya ? kitchenId : null).data;
  const detalle = useDetalleDeVentas(kitchenId, { activa: suya && lectura.data !== undefined && lectura.data.ventas !== null && lectura.data.ventas.length > 0, ...dias }).data;
  if (rol !== undefined && servicios !== undefined && !suya) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));
  const leidas = lectura.data;
  const ventas = leidas?.ventas ?? [];
  const total = totalDeVentas(ventas);
  const cadaUna = detalle === undefined ? null : promedio(total.monto, detalle.ventas);
  const [canales, personas] = [porCanal(ventas), porPersona(ventas)];

  return (
    <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={<Banda titulo={ES.ventas.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.ventas.volver, onPress: volver }} />} pie={null} gap={SIZE.space * 1.5}>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.historial.cuando} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {PLAZOS.map((p) => (
          <Ficha key={p} texto={ES.historial.plazos[p]} on={p === plazo} disabled={false} onPress={() => setPlazo(p)} />
        ))}
      </View>
      {leidas === undefined ? (
        lectura.isError || lectura.fetchStatus === 'paused' ? (
          <>
            <Text accessibilityRole="alert" style={texto}>
              {ES.ventas.sinLeer}
            </Text>
            <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
            <ActivityIndicator color={PALETTE.accion} />
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.ventas.leyendo}</Text>
          </View>
        )
      ) : (
        <>
          {ventas.length > 0 ? (
            <>
              <View accessible style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
                <Text style={texto}>{ES.ventas.cobrado}</Text>
                <Text style={{ ...letraNumero(SIZE), color: PALETTE.accion }}>{formatMXN(total.monto)}</Text>
                {detalle !== undefined && cadaUna !== null && <Text style={texto}>{ES.ventas.enPromedio(ES.ventas.ventas(detalle.ventas), formatMXN(cadaUna))}</Text>}
                {total.propina > 0 && <Text style={texto}>{ES.ventas.conPropinas(formatMXN(total.propina))}</Text>}
                {total.devuelto > 0 && <Text style={texto}>{ES.ventas.yaSinDevuelto(formatMXN(total.devuelto))}</Text>}
              </View>
              <Partes titulo={ES.ventas.como} partes={porMetodo(ventas)} nota={detalle === undefined ? undefined : notaDeCobros(ventas, detalle.ventas)} />
              {canales.length > 1 && <Partes titulo={ES.ventas.deDonde} partes={canales} />}
              {personas.length > 1 && <Partes titulo={ES.ventas.quien} partes={personas} />}
              {detalle !== undefined && <NumerosDeVentas key={plazo} detalle={detalle} menu={platillos?.platillos} {...dias} />}
            </>
          ) : (
            leidas?.ventas !== null && usaPedidos(servicios) && <Text style={texto}>{ES.ventas.nada}</Text>
          )}
          {leidas.ventas !== null && usaPedidos(servicios) && usaInsumos(servicios) && <LoQueDeja key={`deja-${plazo}`} kitchenId={kitchenId} {...dias} />}
          {kitchenId !== null && leidas.ventas !== null && usaPedidos(servicios) && <ComisionDeApps kitchenId={kitchenId} {...dias} />}
          {(usaCaja(servicios) || leidas.cajas.length > 0) && (
            <View style={{ gap: SIZE.rowGap }}>
              <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
                {ES.ventas.cortes}
              </Text>
              {leidas.cajas.length === 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.ventas.sinCortes}</Text>}
              {leidas.cajas.map((c) => (
                <Corte key={c.id} kitchenId={kitchenId} caja={c} cocina={kitchen?.displayName ?? ''} ahora={ahora} />
              ))}
            </View>
          )}
          {leidas.ventas !== null && usaPedidos(servicios) && <EstadoDelMes ahora={ahora} />}
        </>
      )}
    </PantallaConPie>
  );
}

/** One way of adding it up: a line for each, with its tips under it. */
function Partes({ titulo, partes, nota }: { titulo: string; partes: readonly Parte[]; nota?: string }) {
  const grande = useLetraGrande();
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {titulo}
      </Text>
      <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {partes.map((p, i) => (
          <View
            key={p.nombre}
            accessible
            style={{ gap: SIZE.rowGap, padding: SIZE.space, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }) }}
          >
            <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{p.nombre}</Text>
              <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
                {[ES.ventas.cobros(p.cobros), p.propina > 0 ? ES.ventas.propina(formatMXN(p.propina)) : null].filter((x) => x !== null).join(' · ')}
              </Text>
            </View>
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{formatMXN(p.monto)}</Text>
          </View>
        ))}
      </View>
      {nota !== undefined && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{nota}</Text>}
    </View>
  );
}

/** One till closed: whether it squared, who counted it, and its sheet to send. */
function Corte({ kitchenId, caja, cocina, ahora }: { kitchenId: string | null; caja: Caja; cocina: string; ahora: Date }) {
  const [abierto, setAbierto] = useState(false);
  const lectura = useHojaDeCaja(kitchenId, caja.id, { activa: abierto });
  const cierre = cierreDe(caja);
  if (cierre === null) return null;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const dice = diferenciaTexto(cierre);
  const dosDias = cruzoDeDia(caja);
  const leida = lectura.data;
  const resto = leida === undefined ? null : restoDelCorte(leida);
  const hoja = leida === undefined ? null : corteDe(cocina, caja, leida);
  return (
    <View style={{ gap: 4, padding: SIZE.space, paddingBottom: 0, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <View accessible style={{ gap: 4 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: cierre.diferencia === 0 ? PALETTE.accion : PALETTE.marca }}>{dice ?? ES.caja.contaste(formatMXN(cierre.contado))}</Text>
        <Text style={quieto}>{[caja.nombre === ES.caja.titulo ? null : caja.nombre, momentOf(cierre.en, ahora), cierre.quien].filter((x) => x !== null).join(' · ')}</Text>
        {cierre.debia !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`${ES.caja.contaste(formatMXN(cierre.contado))} · ${ES.caja.debia(formatMXN(cierre.debia))}`}</Text>}
        {cierre.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${cierre.nota}»`}</Text>}
        {dosDias !== null && <Text style={quieto}>{dosDias}</Text>}
      </View>
      {!abierto ? (
        <Enlace texto={ES.ventas.verCorte} onPress={() => setAbierto(true)} />
      ) : lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text accessibilityRole="alert" style={{ ...quieto, color: PALETTE.tinta }}>
            {ES.ventas.sinLeer}
          </Text>
          <Enlace texto={ES.cocina.otraVez} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        resto === null && <Text style={{ ...quieto, paddingBottom: SIZE.space }}>{ES.ventas.leyendo}</Text>
      )}
      {resto !== null && (
        <>
          <Lineas titulo={ES.ventas.ademas} lineas={resto.otras} />
          {resto.nota !== null && <Text style={quieto}>{resto.nota}</Text>}
          <Lineas titulo={ES.ventas.quienConPropinas} lineas={resto.personas} />
        </>
      )}
      {hoja === null ? resto !== null && <View style={{ height: SIZE.space }} /> : <CompartirImagen texto={ES.ventas.compartir} hoja={() => hoja} nombre={ES.ventas.archivo(fecha(cierre.en))} dice={ES.ventas} />}
    </View>
  );
}

function Lineas({ titulo, lineas }: { titulo: string; lineas: readonly LineaDeCorte[] }) {
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta } as const;
  if (lineas.length === 0) return null;
  return (
    <View style={{ gap: 2, paddingTop: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '700' }}>{titulo}</Text>
      {lineas.map((l) => (
        <View key={l.texto} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
          <Text style={quieto}>{l.texto}</Text>
          <Text style={{ ...quieto, fontVariant: ['tabular-nums'] }}>{conSigno(l.monto)}</Text>
        </View>
      ))}
    </View>
  );
}
