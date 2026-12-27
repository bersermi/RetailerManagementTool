import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { deLaCocina, pedidosEnCola } from '@/api/cola';
import { esDuena } from '@/api/equipo';
import { useApartados, useElegirServicios, useKitchen, usePedidos, usePoderes, useSala, useServicios, useSuRol } from '@/api/hooks';
import { POR_COBRAR, type Pedido } from '@/api/pedidos';
import { sePuede } from '@/api/poderes';
import { enUso } from '@/api/servicios';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { ordenesDe } from '@/lib/apartados';
import { useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { useNota } from '@/lib/NotaProvider';
import {
  apartadosDelDia,
  ayerDe,
  canalTexto,
  canalesDe,
  conDias,
  cuandoTexto,
  deApartado,
  delCanal,
  filaDePedido,
  hoyDePedidos,
  losDeHoy,
  losPorCobrar,
  partesDePedidos,
  resumenDePedido,
  tituloDe,
  usaPedidos,
  type Canal,
  type Fila,
} from '@/lib/pedidos';
import { nombresDeSentadas } from '@/lib/sala';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { AsiFunciona, useAsiFunciona } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { MarcaDePedido } from '@/ui/DetalleDePedido';
import { Cuarto } from '@/ui/Cuarto';
import { Ficha } from '@/ui/Ficha';
import { Grupo } from '@/ui/Grupo';
import { NoEntro } from '@/ui/NoEntro';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, useAtras, type Marco, type UnPaso } from '@/ui/Paso';
import { PedidoPorPasos } from '@/ui/PedidoPorPasos';
import { PorAutorizar } from '@/ui/PorAutorizar';
import { Segmento } from '@/ui/Segmento';
import { SinSenal } from '@/ui/SinSenal';
import { Marca } from '@/ui/TarjetaOrden';
import { Text } from '@/ui/Texto';

// ============================================================================
// *PEDIDOS*: what is still to hand over on top, what was handed over under it. Card 137 of the
// board, on `0114`. ⚠️ Hers only while she uses it (*Lo que usas*) and Wera offers it; turned off, it
// is gone from everywhere and nothing of it is deleted. A helper sees it too: she takes and hands over.
// ⚠️ *Apartados* keeps its place and its name (card 138): an *apartado* is a row here too, the one that screen
// reads, and touching it opens its own screen (`/apartado/[id]`), where it is handed over as always.
//
// ⚠️ ON A PHONE an order opens a screen of its own (`/pedido`); IN A WIDE WINDOW, beside the list.
// ⚠️ `unknown` IS NOT `none`: a list not read says so, never *Todavía no hay pedidos hoy*.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

export default function Pedidos() {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaPedidos(servicios);
  const duena = esDuena(useSuRol(kitchenId).data);
  const seVende = sePuede(usePoderes(kitchenId), 'pedir');
  const [ayer, setAyer] = useState(false);
  const [canal, setCanal] = useState<Canal>('todos');
  const [abierto, setAbierto] = useState<string | null>(null);
  const deHoy = usePedidos(kitchenId, { activa: usa, alDia: true });
  const ahora = useAhora(60_000);
  const hoy = deHoy.data === undefined ? null : hoyDePedidos(deHoy.data, ahora);
  const deAyer = usePedidos(kitchenId, { activa: usa && ayer && hoy !== null, dia: hoy === null ? null : ayerDe(hoy) });
  // Card 141: what is still to charge, today's and the days before's. ⚠️ Not read, today's alone is said.
  const sinCuadrar = usePedidos(kitchenId, { activa: usa, dia: POR_COBRAR });
  const apartados = useApartados(usa ? kitchenId : null);
  // Whose table each is, while its people are there.
  const mesas = nombresDeSentadas(useSala(kitchenId, { activa: servicios !== undefined && enUso(servicios).includes('mesas') }).data);
  useEnVivo(usa ? kitchenId : null);
  const senal = useSenal();
  const cola = useCola();
  const userId = useAuth().session?.user.id ?? null;
  const asi = useAsiFunciona(kitchenId ?? '', 'pedidos');
  const { elegir, busy: quitando } = useElegirServicios(kitchenId);
  const { avisar } = useNota();
  const [problema, setProblema] = useState<string | null>(null);

  const cerrarlo = useCallback(() => setAbierto(null), []);
  useAtras(!ancha && abierto !== null ? cerrarlo : null);

  // Not one of the things she uses: no such room.
  if (servicios !== undefined && !usa) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const lectura = ayer ? deAyer : deHoy;
  const leidos = lectura.data;
  const ordenes = apartados.data === undefined ? null : ordenesDe(apartados.data.reservas, apartados.data.vecinos, ahora);
  const deWera = ordenes === null || hoy === null ? [] : apartadosDelDia(ordenes, ayer ? ayerDe(hoy) : hoy, ahora, !ayer);
  const suyos = leidos === undefined || hoy === null ? null : ayer ? leidos.pedidos : losDeHoy(leidos, hoy);
  const delDia = suyos === null ? null : [...suyos.map(filaDePedido), ...deWera];
  const deben = deHoy.data === undefined ? [] : losPorCobrar(deHoy.data, sinCuadrar.data);
  // None when all there is to square is money to give back.
  const faltaCobrar = deben.reduce((suma, p) => suma + Math.max(0, p.debe ?? 0), 0);
  const deLosCanales = delDia === null ? [] : canalesDe(delDia);
  const canales: readonly Canal[] = deben.length === 0 ? deLosCanales : [...(deLosCanales.length === 0 ? ['todos'] : deLosCanales), 'porCobrar'];
  // A channel the day no longer has shows everything, never an empty list with nothing marked.
  const elegido = canales.includes(canal) ? canal : 'todos';
  const cobrando = elegido === 'porCobrar';
  const partes = delDia === null ? null : partesDePedidos(delCanal(delDia, elegido));
  const enLaCaja = [...(leidos?.pedidos ?? []), ...deben].find((p) => p.id === abierto);

  function abrir({ de }: Fila) {
    asi.usado();
    if ('apartado' in de) return router.push({ pathname: '/apartado/[id]', params: { id: de.apartado.id, desde: 'pedidos' } });
    const p = de.pedido;
    if (ancha) return setAbierto(p.id);
    router.push({ pathname: '/pedido', params: { id: p.id, ...(cobrando && !deHoy.data?.pedidos.some((x) => x.id === p.id) ? { dia: POR_COBRAR } : ayer && !cobrando ? { dia: p.dia } : null) } });
  }

  async function dejar() {
    setProblema(null);
    const fallo = await elegir({ pedidos: 'off' });
    if (fallo !== null) return setProblema(fallo);
    router.dismissTo('/');
    avisar(ES.pedidos.dejados, () => elegir({ pedidos: 'on' }), { hecho: ES.pedidos.vueltos, fallo: ES.pedidos.noVolvieron });
  }

  const parte = (titulo: string, filas: readonly Fila[]) =>
    filas.length > 0 &&
    hoy !== null && (
      <View style={{ gap: SIZE.rowGap }}>
        <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
          {titulo}
        </Text>
        <Grupo sinIconos>
          {filas.map((f) => (
            <Renglon mesas={mesas} key={f.id} fila={f} hoy={ayer && !cobrando ? ayerDe(hoy) : hoy} ahora={ahora} elegido={enLaCaja?.id === f.id} onPress={() => abrir(f)} />
          ))}
        </Grupo>
      </View>
    );

  const banda = <Banda titulo={ES.pedidos.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.pedidos.volver, onPress: salir }} />;
  const vender = seVende && <BotonLleno variante="principal" icon="cash-register" label={ES.vender.titulo} onPress={() => router.push('/vender')} />;
  const lista = (
    <>
      {senal === false && (
        <SinSenal sinSenal leidoEn={leidos === undefined ? null : new Date(lectura.dataUpdatedAt)} porEnviar={pedidosEnCola(deLaCocina(cola, userId, kitchenId))} ahora={ahora} />
      )}
      {kitchenId !== null && <NoEntro kitchenId={kitchenId} menos={enLaCaja?.id} suyos={deHoy.data?.pedidos} />}
      {kitchenId !== null && <PorAutorizar kitchenId={kitchenId} que="pedidos" menos={enLaCaja?.id} suyos={deHoy.data?.pedidos} />}
      {asi.visible && kitchenId !== null && <AsiFunciona servicio="pedidos" onCerrar={asi.cerrar} />}
      {deHoy.data !== undefined && hoy !== null && conDias(ayer ? 0 : (delDia?.length ?? 0), ayer) && (
        <Segmento<'hoy' | 'ayer'>
          mitades={[
            { valor: 'hoy', label: ES.pedidos.dias.hoy },
            { valor: 'ayer', label: ES.pedidos.dias.ayer },
          ]}
          valor={ayer ? 'ayer' : 'hoy'}
          onCambio={(dia) => {
            setAyer(dia === 'ayer');
            setAbierto(null);
          }}
        />
      )}
      {canales.length > 0 && (
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.pedidos.deDonde} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {canales.map((c) => (
            <Ficha key={c} texto={c === 'porCobrar' ? (faltaCobrar === 0 ? ES.pedidos.porDevolverMarca : ES.pedidos.porCobrarFiltro(formatMXN(faltaCobrar))) : canalTexto(c)} on={c === elegido} disabled={false} onPress={() => setCanal(c)} />
          ))}
        </View>
      )}
      {cobrando ? (
        parte(faltaCobrar === 0 ? ES.pedidos.porDevolverMarca : ES.pedidos.porCobrar, deben.map(filaDePedido))
      ) : partes !== null ? (
        <>
          {ordenes === null && apartados.isError && <Text style={texto}>{ES.pedidos.sinApartados}</Text>}
          {ordenes !== null && delDia?.length === 0 && <Text style={texto}>{ayer ? ES.pedidos.vacioAyer : ES.pedidos.vacioHoy}</Text>}
          {parte(ES.pedidos.pendientes, partes.pendientes)}
          {parte(ES.pedidos.yaEstan, partes.yaEstan)}
        </>
      ) : lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text style={texto}>{ES.pedidos.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <ActivityIndicator color={PALETTE.accion} />
          <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.pedidos.leyendo}</Text>
        </View>
      )}
      {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      {duena && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ES.pedidos.dejar}
          accessibilityState={{ disabled: quitando }}
          disabled={quitando}
          onPress={() => void dejar()}
          style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: SIZE.tapTarget, justifyContent: 'center', opacity: pressed || quitando ? 0.6 : 1 })}
        >
          <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.tintaApagada, textDecorationLine: 'underline' }}>
            {quitando ? ES.pedidos.dejando : ES.pedidos.dejar}
          </Text>
        </Pressable>
      )}
    </>
  );

  // Turned upright with one open, it stays open, as the whole screen.
  const enPantalla: Marco = ({ titulo, cuerpo, pie, atras }: UnPaso) => (
    <PantallaConPie
      bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
      banda={<Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: atras === null ? ES.pedidos.titulo : ES.vender.volver, onPress: atras ?? cerrarlo }} />}
      pie={pie}
      gap={SIZE.space * 1.5}
    >
      {cuerpo}
    </PantallaConPie>
  );
  return (
    <Cuarto
      banda={banda}
      lista={lista}
      sobre={vender}
      paso={
        enLaCaja !== undefined && kitchenId !== null && hoy !== null ? (
          <PedidoPorPasos key={enLaCaja.id} kitchenId={kitchenId} pedido={enLaCaja} hoy={hoy} marco={ancha ? EnCaja : enPantalla} />
        ) : null
      }
      sinPaso={delDia !== null && delDia.length > 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.pedidos.eligeUno}</Text>}
      angosto={
        <PantallaConPie banda={banda} pie={vender} gap={SIZE.space * 1.5}>
          {lista}
        </PantallaConPie>
      }
    />
  );
}

/** What its money still asks for: to charge it, or to give some back. */
const saldoTexto = (p: Pedido): string | null => ((p.debe ?? 0) > 0 ? ES.pedidos.porCobrar : (p.debe ?? 0) < 0 ? ES.pedidos.porDevolverMarca : null);

/** How far along it is, and whether it is still to charge. */
function Marcas({ pedido }: { pedido: Pedido }) {
  const saldo = saldoTexto(pedido);
  return (
    <>
      <MarcaDePedido estado={pedido.estado} />
      {saldo !== null && <Marca texto={saldo} fondo={PALETTE.marcaSuave} tinta={PALETTE.marca} />}
    </>
  );
}

/** What a row says, an order's or an *apartado*'s; `marca` is its mark aloud. */
function decirFila({ de }: Fila, hoy: string, ahora: Date, mesas: ReadonlyMap<string, string>) {
  if ('apartado' in de) {
    const { marca, ...dicho } = deApartado(de.apartado, ahora);
    return { ...dicho, ayuda: [ES.pedidos.abrirApartado(de.apartado.codigo), de.apartado.vecino?.nombre?.replace(/\.$/, '')].filter(Boolean).join('. '), marca: marca.texto };
  }
  const p = de.pedido;
  const mesa = p.sentada == null ? null : (mesas.get(p.sentada) ?? null);
  return {
    titulo: tituloDe(p, mesa),
    ayuda: `${ES.pedidos.abrirAyuda(p.folio)}. ${p.nombre ?? mesa ?? canalTexto(p.canal)}`,
    cuando: cuandoTexto(p, hoy, mesa),
    que: resumenDePedido(p),
    // A cancelled one comes to nothing: no amount, never *$0*.
    total: p.estado === 'cancelado' ? null : formatMXN(p.total),
    marca: [p.estado === 'otro' ? null : ES.pedidos.estado[p.estado], saldoTexto(p)].filter((x) => x !== null).join('. '),
  };
}

/** One row: whose, when, what, how much and how far along. It opens it. */
function Renglon({ fila, mesas, hoy, ahora, elegido, onPress }: { fila: Fila; mesas: ReadonlyMap<string, string>; hoy: string; ahora: Date; elegido: boolean; onPress: () => void }) {
  const grande = useLetraGrande();
  const detalle = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
  const { titulo, ayuda, cuando, que, total, marca } = decirFila(fila, hoy, ahora, mesas);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[ayuda, cuando, que, total, marca].filter((x) => x !== null).join('. ')}
      accessibilityState={{ selected: elegido }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + SIZE.rowGap,
        padding: SIZE.space,
        gap: SIZE.rowGap,
        backgroundColor: elegido ? PALETTE.accionSuave : pressed ? PALETTE.fondo : PALETTE.superficie,
        ...(grande ? null : { flexDirection: 'row' }),
      })}
    >
      <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{titulo}</Text>
        <Text style={detalle}>{cuando}</Text>
        <Text numberOfLines={2} style={{ ...detalle, color: PALETTE.tinta }}>
          {que}
        </Text>
      </View>
      <View style={{ gap: 6, alignItems: grande ? 'flex-start' : 'flex-end' }}>
        {total !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{total}</Text>}
        {'pedido' in fila.de ? <Marcas pedido={fila.de.pedido} /> : <Marca {...deApartado(fila.de.apartado, ahora).marca} />}
      </View>
    </Pressable>
  );
}
