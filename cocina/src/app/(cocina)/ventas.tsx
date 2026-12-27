import { Redirect, router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useCajas, useDetalleDeVentas, useKitchen, usePlatillos, usePoderes, useServicios, useSuRol, useVentas } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { abiertas, parejas, usaCaja } from '@/lib/caja';
import { PLAZOS, diasDe, tieneHistorial, type Plazo } from '@/lib/historial';
import { usaInsumos } from '@/lib/insumos';
import { usaPedidos } from '@/lib/pedidos';
import { useAhora } from '@/lib/useAhora';
import {
  notaDeCobros,
  porCanal,
  porMetodo,
  porPersona,
  porSucursal,
  promedio,
  totalDeVentas,
  type Parte,
} from '@/lib/ventas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado, letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { PudieronSerUna } from '@/ui/CajasJuntas';
import { ComisionDeApps } from '@/ui/ComisionDeApps';
import { Corte, CorteAlLado, TablaDeCortes } from '@/ui/CortesDeCaja';
import { DeCualSucursal, useNombreDeSucursal } from '@/ui/DeCualSucursal';
import { DosLados } from '@/ui/DosLados';
import { Ficha } from '@/ui/Ficha';
import { Enlace } from '@/ui/Paso';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EstadoDelMes } from '@/ui/EstadoDelMes';
import { LoQueDeja } from '@/ui/LoQueDeja';
import { NumerosDeVentas } from '@/ui/NumerosDeVentas';
import { Rejilla } from '@/ui/Rejilla';
import { Text } from '@/ui/Texto';

// ============================================================================
// *VENTAS Y CORTES*: what was charged, how, from where and by whom; and each till closed, to send as a picture. Card
// wera-mx/pendientes E3-11, on `0126`. Its doors are *Mi cocina* and the foot of *Caja*.
//
// ⚠️ WHOEVER RUNS THE KITCHEN ALONE, as *Quién hizo qué*: the cash charged says what should be in the till.
// ⚠️ A WAY OF ADDING IT UP IS DRAWN ONLY WHEN IT TELLS SOMETHING APART: a kitchen of one person that sells over its counter reads
// how much and how it was paid.
// In a wide window the tills are a table, and the one she chose stands whole beside it, over the month's PDF.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); what it adds up is `@/lib/ventas`'s.
// ============================================================================

export default function VentasYCortes() {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const servicios = useServicios(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const suya = tieneHistorial(rol, servicios, poderes);
  const ahora = useAhora(60_000);
  const ancha = useAncha();
  const [plazo, setPlazo] = useState<Plazo>('hoy');
  const [elegida, setElegida] = useState<string | null>(null);
  const [lugar, setLugar] = useState<string | null>(null);
  const sucursal = useNombreDeSucursal(kitchenId);
  const dias = { ...diasDe(plazo, ahora), lugar };
  const lectura = useVentas(kitchenId, { activa: suya, ...dias });
  // One may have been closed last night and the other be open still.
  const deHoy = useCajas(kitchenId, { activa: suya && usaCaja(servicios) }).data;
  const platillos = usePlatillos(suya ? kitchenId : null).data;
  const detalle = useDetalleDeVentas(kitchenId, { activa: suya && lectura.data !== undefined && lectura.data.ventas !== null && lectura.data.ventas.length > 0, ...dias }).data;
  // A helper's powers not read yet are not a no.
  if (rol !== undefined && servicios !== undefined && !suya && (rol !== 'staff' || poderes !== undefined)) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));
  const leidas = lectura.data;
  const ventas = leidas?.ventas ?? [];
  const total = totalDeVentas(ventas);
  const cadaUna = detalle === undefined ? null : promedio(total.monto, detalle.ventas);
  const [canales, personas] = [porCanal(ventas), porPersona(ventas)];

  const banda = <Banda titulo={ES.ventas.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.ventas.volver, onPress: volver }} />;
  const cuando = (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.historial.cuando} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {PLAZOS.map((p) => (
          <Ficha key={p} texto={ES.historial.plazos[p]} on={p === plazo} disabled={false} onPress={() => setPlazo(p)} />
        ))}
      </View>
      <DeCualSucursal kitchenId={kitchenId} de={lugar} onElegir={setLugar} />
    </>
  );
  if (leidas === undefined) {
    return (
      <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={banda} pie={null} gap={SIZE.space * 1.5}>
        {cuando}
        {lectura.isError || lectura.fetchStatus === 'paused' ? (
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
        )}
      </PantallaConPie>
    );
  }

  const veNumeros = leidas.ventas !== null && usaPedidos(servicios);
  const cobrado = (
    <View accessible style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
      <Text style={texto}>{ES.ventas.cobrado}</Text>
      <Text style={{ ...letraNumero(SIZE), color: PALETTE.accion }}>{formatMXN(total.monto)}</Text>
      {detalle !== undefined && cadaUna !== null && <Text style={texto}>{ES.ventas.enPromedio(ES.ventas.ventas(detalle.ventas), formatMXN(cadaUna))}</Text>}
      {total.propina > 0 && <Text style={texto}>{ES.ventas.conPropinas(formatMXN(total.propina))}</Text>}
      {total.devuelto > 0 && <Text style={texto}>{ES.ventas.yaSinDevuelto(formatMXN(total.devuelto))}</Text>}
    </View>
  );
  const sucursales = porSucursal(leidas.lugares, sucursal);
  const partes = [
    ...(sucursales.length > 0 ? [<Partes key="sucursal" titulo={ES.ventas.porSucursal} partes={sucursales} />] : []),
    <Partes key="como" titulo={ES.ventas.como} partes={porMetodo(ventas)} nota={detalle === undefined ? undefined : notaDeCobros(ventas, detalle.ventas)} />,
    ...(canales.length > 1 ? [<Partes key="donde" titulo={ES.ventas.deDonde} partes={canales} />] : []),
    ...(personas.length > 1 ? [<Partes key="quien" titulo={ES.ventas.quien} partes={personas} />] : []),
  ];
  const nada = veNumeros && <Text style={texto}>{ES.ventas.nada}</Text>;
  const numeros = ventas.length > 0 && detalle !== undefined && <NumerosDeVentas key={`${plazo}-${lugar}`} detalle={detalle} menu={platillos?.platillos} {...dias} />;
  const deja = veNumeros && usaInsumos(servicios) && <LoQueDeja key={`deja-${plazo}-${lugar}`} kitchenId={kitchenId} {...dias} />;
  const asi = kitchenId !== null && veNumeros && <AsiFuncionaVacia kitchenId={kitchenId} servicio="ventas" vacia={ventas.length === 0} />;
  const comision = kitchenId !== null && veNumeros && <ComisionDeApps kitchenId={kitchenId} {...dias} />;
  const estado = veNumeros && <EstadoDelMes ahora={ahora} de={lugar} />;
  const cocina = kitchen?.displayName ?? '';
  const dobles = deHoy === undefined || deHoy.aCiegas ? [] : parejas([...leidas.cajas, ...abiertas(deHoy).filter((c) => !leidas.cajas.some((x) => x.id === c.id))], ahora);
  const cortes = (cajas: ReactNode) =>
    (usaCaja(servicios) || leidas.cajas.length > 0) && (
      <View style={{ gap: SIZE.rowGap }}>
        <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
          {ES.ventas.cortes}
        </Text>
        <PudieronSerUna parejas={dobles} ahora={ahora} />
        {leidas.cajas.length === 0 ? <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.ventas.sinCortes}</Text> : cajas}
      </View>
    );

  // ⚠️ Its row in *Mi cocina* waits for a second person: this one stays, for who works alone and for what somebody who left did.
  const historial = (
    <View>
      <Enlace texto={ES.ventas.quitado} onPress={() => router.push('/quien-hizo-que')} />
    </View>
  );

  if (ancha) {
    // The latest until she chooses, and again when the days she reads no longer hold the one she chose.
    const caja = leidas.cajas.find((c) => c.id === elegida) ?? leidas.cajas[0];
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          izquierda={
            <>
              {cuando}
              {asi}
              {ventas.length > 0 ? cobrado : nada}
              {ventas.length > 0 && <Rejilla>{partes}</Rejilla>}
              {cortes(<TablaDeCortes kitchenId={kitchenId} cajas={leidas.cajas} elegida={caja?.id ?? null} ahora={ahora} onElegir={setElegida} />)}
              {numeros}
              {deja}
              {comision}
              {historial}
            </>
          }
          derecha={
            <>
              {caja !== undefined && <CorteAlLado key={caja.id} kitchenId={kitchenId} caja={caja} cocina={cocina} ahora={ahora} />}
              {estado}
            </>
          }
        />
      </View>
    );
  }
  return (
    <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={banda} pie={null} gap={SIZE.space * 1.5}>
      {cuando}
      {asi}
      {ventas.length > 0 ? (
        <>
          {cobrado}
          {partes}
          {numeros}
        </>
      ) : (
        nada
      )}
      {deja}
      {comision}
      {cortes(leidas.cajas.map((c) => <Corte key={c.id} kitchenId={kitchenId} caja={c} cocina={cocina} ahora={ahora} />))}
      {historial}
      {estado}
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
