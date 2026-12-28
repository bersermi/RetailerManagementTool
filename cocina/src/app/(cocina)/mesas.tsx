import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { deLaCocina, losQueNoEntran, pedidosEnCola } from '@/api/cola';
import { useKitchen, useMoverPedido, usePedidos, usePoderes, useSala, useServicios, useSinEnviar, useSuRol, useVender } from '@/api/hooks';
import { POR_COBRAR, type Pedido } from '@/api/pedidos';
import { llevaSuLugar, seDibuja, sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { losPorCobrar, pendiente, usaPedidos } from '@/lib/pedidos';
import { deMesas, gruposDe, nombresDeSentadas, planoDe, type Grupo, type PasoDeMesa } from '@/lib/sala';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { cobradoTexto, repartir } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cobro } from '@/ui/Cobro';
import { DejarDeUsar } from '@/ui/DejarDeUsar';
import { Fila } from '@/ui/Fila';
import { Grupo as Renglones } from '@/ui/Grupo';
import { NoEntro } from '@/ui/NoEntro';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, useAtras, type Marco } from '@/ui/Paso';
import { SalaDelDia } from '@/ui/SalaDelDia';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *MESAS*, `/mesas`: which are free, who is at the others and what they owe. Card 197 of the board, on
// `0133` and `0134`; ⚠️ off for everyone while Wera's switch `mesas` is off. The room is `@/ui/SalaDelDia`'s.
// ⚠️ WHAT A TABLE OWES IS ITS ORDERS', each charged on its own (`repartir`): one tap here pays them all, and each can
// still be given back by itself from *Pedidos*.
// ⚠️ Whoever takes orders opens and frees them; whoever does not, looks.
// ⚠️ KEPT ON THE PHONE (`PERSISTED_KEYS`): with no signal the room is there, and what she does waits.
// ============================================================================

const ESPERA_MS = 8_000;

export default function Mesas() {
  const t = ES.sala;
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const sala = useSala(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const ahora = useAhora(20_000);
  const senal = useSenal();
  const ancha = useAncha();
  const { avisar } = useNota();
  const sinEnviar = useSinEnviar(kitchenId);
  const cola = useCola();
  const userId = useAuth().session?.user.id ?? null;
  const usa = usaPedidos(useServicios(kitchenId).data);
  const deHoy = usePedidos(kitchenId, { activa: usa });
  const sinCuadrar = usePedidos(kitchenId, { activa: usa, dia: POR_COBRAR });
  const vender = useVender(kitchenId);
  const mover = useMoverPedido(kitchenId);
  /** What freeing a table handed over, by who was at it. */
  const entregados = useRef(new Map<string, readonly Pedido[]>());
  /** Whoever sat first of those being charged. */
  const [cobrando, setCobrando] = useState<string | null>(null);
  const dejarCobro = useCallback(() => setCobrando(null), []);
  useAtras(cobrando === null ? null : dejarCobro);

  const mesas = sala.data;
  useEnVivo(mesas?.seOfrece === true ? kitchenId : null);
  const plano = mesas === undefined ? undefined : planoDe(mesas);
  const lleva = llevaSuLugar(rol, poderes, 'menu');
  const aPlano = () => router.push('/plano');
  const banda = (
    <Banda
      titulo={t.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: t.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
    />
  );
  const alPie = rol === 'owner' && usa && kitchenId !== null && <DejarDeUsar kitchenId={kitchenId} servicio="mesas" />;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  // Those whose table was taken off the plan are drawn too, so a plan left with none is not *no tables yet*.
  const hay = plano !== undefined && (plano.zonas.some((z) => 0 < z.mesas.length) || (mesas?.sentadas ?? []).some((s) => s.lugarId === plano.lugarId));

  if (mesas?.seOfrece !== true || plano === undefined || !hay) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {mesas !== undefined ? (
            <>
              <Text style={texto}>{!mesas.seOfrece ? ES.plano.apagado : lleva ? t.ninguna : t.ningunaAyudante}</Text>
              {mesas.seOfrece && lleva && kitchenId !== null && <AsiFuncionaVacia kitchenId={kitchenId} servicio="mesas" vacia />}
              {mesas.seOfrece && lleva && <BotonLleno variante="principal" label={t.ponerlas} onPress={aPlano} />}
              {alPie}
            </>
          ) : senal === false ? (
            <Text style={texto}>{t.sinDatos}</Text>
          ) : sala.isError ? (
            <>
              <Text style={texto}>{ES.plano.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={sala.isFetching} onPress={() => void sala.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const deben = deHoy.data === undefined ? [] : losPorCobrar(deHoy.data, sinCuadrar.data);
  const deEsoDias = deHoy.data === undefined ? [] : [...deben.filter((p) => !deHoy.data?.pedidos.some((x) => x.id === p.id)), ...deHoy.data.pedidos];
  const delGrupo = (ids: readonly string[]) => deEsoDias.filter((p) => p.sentada != null && ids.includes(p.sentada)).sort((a, b) => a.tomadoEn.getTime() - b.tomadoEn.getTime());
  const deQuienes = (g: Grupo) => [g.raiz, ...g.otras].map((s) => s.id);
  const loQueDeben = (suyos: readonly Pedido[]) => suyos.reduce((n, p) => n + Math.max(p.debe ?? 0, 0), 0);
  const cobra = sePuede(poderes, 'cobrar');

  /** ⚠️ Those who left were served: what nobody marked would wait in *Pedidos* for ever. Undone, each goes back to how it was. */
  function hacer(paso: PasoDeMesa) {
    if (paso.que === 'liberar') {
      const faltan = (paso.pedidos ?? []).flatMap((id) => deEsoDias.filter((p) => p.id === id && pendiente(p)));
      entregados.current.set(paso.sentada, faltan);
      for (const p of faltan) mover(p.id, 'entregado');
    }
    sala.hacer(paso);
    if (paso.que === 'reabrir') {
      for (const p of entregados.current.get(paso.sentada) ?? []) if (p.estado !== 'otro' && p.estado !== 'cancelado') mover(p.id, p.estado);
      entregados.current.delete(paso.sentada);
    }
  }

  const acciones = (g: Grupo, cerrar: () => void) => {
    const suyos = delGrupo(deQuienes(g));
    const debe = loQueDeben(suyos);
    const pide = sePuede(poderes, 'pedir');
    return (
      <>
        {pide && (
          <BotonLleno
            variante={0 < debe && cobra ? 'suave' : g.pedidos === 0 || 0 < debe ? 'principal' : 'suave'}
            label={t.pedir}
            onPress={() => {
              cerrar();
              router.push({ pathname: '/vender', params: { mesa: g.raiz.id } });
            }}
          />
        )}
        {0 < debe && cobra && <BotonLleno variante="principal" label={ES.vender.cobrar(formatMXN(debe))} onPress={() => setCobrando(g.raiz.id)} />}
        {0 < suyos.length && (
          <Renglones>
            {suyos.map((p) => (
              <Fila
                key={p.id}
                icono="silverware-fork-knife"
                titulo={[t.verPedido(p.folio), ...(p.nombre === null ? [] : [p.nombre])].join(' · ')}
                detalle={[formatMXN(p.total), ...(p.estado === 'otro' ? [] : [ES.pedidos.estado[p.estado]]), ...(0 < p.total && p.debe !== null && p.debe <= 0 ? [t.pagado] : [])].join(' · ')}
                onPress={() => {
                  cerrar();
                  router.push({ pathname: '/pedido', params: { id: p.id, desde: 'mesas', ...(deHoy.data?.pedidos.some((x) => x.id === p.id) ? null : { dia: POR_COBRAR }) } });
                }}
              />
            ))}
          </Renglones>
        )}
      </>
    );
  };

  // Those joined to them are charged with them.
  const cobrados = cobrando === null ? [] : delGrupo((mesas.sentadas ?? []).filter((s) => s.id === cobrando || s.con === cobrando).map((s) => s.id));
  const aCobrar = loQueDeben(cobrados);
  const enPantalla: Marco = ({ titulo, cuerpo, pie, atras }) => (
    <PantallaConPie banda={<Banda titulo={titulo} antetitulo={cobrando === null ? null : (nombresDeSentadas(mesas).get(cobrando) ?? null)} volver={{ label: t.volver, onPress: atras ?? dejarCobro }} />} pie={pie} gap={SIZE.space * 1.5}>
      {cuerpo}
    </PantallaConPie>
  );
  const paso = (cerrar: () => void) => (
    <Cobro
      kitchenId={kitchenId ?? ''}
      debe={aCobrar}
      pedidos={cobrados}
      personas={gruposDe(mesas.sentadas ?? []).find((g) => g.raiz.id === cobrando)?.personas ?? null}
      onAtras={dejarCobro}
      onCobrar={(pago, cambio, de) => {
        if (vender === null) return;
        const partes = repartir(pago, cobrados.map((p) => ({ id: p.id, debe: p.debe ?? 0 })), newId, de);
        for (const parte of partes) vender.cobrar(parte.pedido, parte.pago);
        if (pago.monto < aCobrar) return avisar(cobradoTexto(pago, cambio));
        setCobrando(null);
        cerrar();
        avisar(cobradoTexto(pago, cambio));
      }}
      marco={ancha ? EnCaja : enPantalla}
    />
  );

  const { rechazo } = sala;
  // A phone may say it has a network and reach nothing: what has waited a while is said, whatever it says.
  const espera = sala.porEnviar.some((e) => ESPERA_MS < ahora.getTime() - new Date(e.en).getTime());
  const porque = rechazo?.resultado === 'ocupada' ? t.noSeHizo.ocupada : rechazo?.resultado === 'libre' ? t.noSeHizo.libre : t.noSeHizo.otro;
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <SalaDelDia
        plano={plano}
        sentadas={mesas.sentadas ?? []}
        pedidos={deMesas(deEsoDias, sinEnviar)}
        ahora={ahora}
        banda={banda}
        aviso={senal === false || espera ? <SinSenal sinSenal={senal === false} leidoEn={new Date(sala.dataUpdatedAt)} porEnviar={[...sala.porEnviar, ...pedidosEnCola(deLaCocina(cola, userId, kitchenId))]} ahora={ahora} /> : null}
        arriba={
          <>
            {kitchenId !== null && seDibuja(poderes, 'pedir') && <AsiFuncionaVacia kitchenId={kitchenId} servicio="mesas" vacia={mesas.sentadas === undefined ? undefined : mesas.sentadas.length === 0} />}
            {(rechazo !== undefined || losQueNoEntran(cola.envios).length > 0) && (
              <View style={{ gap: SIZE.rowGap }}>
                {kitchenId !== null && <NoEntro kitchenId={kitchenId} suyos={deEsoDias} />}
                {rechazo !== undefined && (
                  <View accessibilityLiveRegion="polite" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
                    <Text style={texto}>{porque}</Text>
                  </View>
                )}
              </View>
            )}
          </>
        }
        onPaso={seDibuja(poderes, 'pedir') ? hacer : null}
        acciones={usa ? acciones : undefined}
        paso={cobrando !== null && 0 < aCobrar ? paso : null}
        alPie={alPie}
        onAcomodar={lleva ? aPlano : null}
      />
    </View>
  );
}
