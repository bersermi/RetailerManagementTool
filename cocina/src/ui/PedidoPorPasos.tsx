import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { noEntroDe, rechazoDePedido } from '@/api/cola';
import { useDomicilio, usePoderes, useSala, useServicios, useVender } from '@/api/hooks';
import { YA_LE_DESCONTARON, type EstadoDePedido, type Pedido } from '@/api/pedidos';
import { deEseLugar } from '@/api/domicilio';
import { NO_ES_DE_SU_PUESTO, sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { colaAhora, useCola } from '@/lib/cola';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { devolucionesDe, loYaPedido, metodosDe, platillosDe, porDevolver, quitarDe, seLleva, usaDomicilio, yaDescontado } from '@/lib/pedidos';
import { mesaDePedido, nombresDeSentadas } from '@/lib/sala';
import { cobradoTexto, descuentoDe } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cancelar, Devolver, PonerDescuento, Quitar } from '@/ui/CambiosDePedido';
import { Cobro } from '@/ui/Cobro';
import { CompartirTicket } from '@/ui/CompartirTicket';
import { NoEntro } from '@/ui/NoEntro';
import { DetalleDePedido, PasoDePedido } from '@/ui/DetalleDePedido';
import { PonerEnvio } from '@/ui/EnvioDelPedido';
import { Enlace, useAtras, type Marco } from '@/ui/Paso';
import { PorAutorizar } from '@/ui/PorAutorizar';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE ORDER AND WHAT IS DONE WITH IT: its next step, its charge, and what is put right on it (`@/ui/CambiosDePedido`).
// ⚠️ What a step changed is drawn on the order it goes back to, so no note is laid over its buttons.
// Cards 136, 137 and 141 to 143 of the board. A phone gives each the screen (`/pedido`), a wide window the box beside the list.
// ============================================================================

type Donde = 'pedido' | 'cobrar' | 'cancelar' | 'quitar' | 'descuento' | 'devolver' | 'envio';

export function PedidoPorPasos({ kitchenId, pedido, hoy, onEstado, marco }: { kitchenId: string; pedido: Pedido; hoy: string; onEstado?: (estado: EstadoDePedido) => void; marco: Marco }) {
  const [donde, setDonde] = useState<Donde>('pedido');
  const vender = useVender(kitchenId);
  const cola = useCola();
  const userId = useAuth().session?.user.id ?? null;
  const { avisar } = useNota();
  const alPedido = useCallback(() => setDonde('pedido'), []);
  useAtras(donde === 'pedido' ? null : alPedido);
  // ⚠️ Not taken, nothing of it is done nor charged: it shows what it holds, to write it again, and only its notice acts on it.
  const sinTomar = noEntroDe(cola.envios, pedido.id) === 'toma';
  const p: Pedido = sinTomar ? { ...pedido, pagos: [], debe: null } : pedido;
  const debe = p.debe ?? 0;
  const sala = useSala(kitchenId, { activa: p.sentada != null }).data;
  const mesa = mesaDePedido(p, nombresDeSentadas(sala));
  const poderes = usePoderes(kitchenId);
  // Off an order with money in it, taking something off is giving back.
  const pagado = p.total > debe;
  const seQuita = sePuede(poderes, 'pedir') && (!pagado || sePuede(poderes, 'devolver'));
  const rechazo = rechazoDePedido(cola, userId, p.id, new Date());
  // Card 214: what it is charged for delivering it, said now or said again.
  const servicios = useServicios(kitchenId).data;
  const conEnvio = seLleva(p) && (usaDomicilio(servicios) || p.envio != null);
  const tarifas = useDomicilio(conEnvio ? kitchenId : null);
  const vivo = p.estado !== 'cancelado' && p.estado !== 'otro';
  // ⚠️ An answer older than `0117` says nothing of the money, and then nothing here moves it.
  const seCambia = vivo && p.debe !== null;

  // ⚠️ What waits for a PIN is said by its card (`PorAutorizar`), and is not offered again until she puts it or takes it back.
  const ya = loYaPedido(p, cola.envios);

  function cancelar(porque: string) {
    vender?.cancelar(p.id, porque);
    // Paid, the next thing is the money: the step opens on its own.
    if (pagado) return setDonde('devolver');
    setDonde('pedido');
    avisar(ES.pedidos.canceladoYa(p.folio));
  }

  if (donde === 'cobrar' && debe > 0) {
    return (
      <Cobro
        kitchenId={kitchenId}
        debe={debe}
        pedidos={[p]}
        personas={sala?.sentadas?.find((s) => s.id === p.sentada)?.personas ?? null}
        metodos={metodosDe(p)}
        onAtras={alPedido}
        onCobrar={(pago, cambio) => {
          vender?.cobrar(p.id, pago);
          avisar(cobradoTexto(pago, cambio));
          if (debe - pago.monto <= 0) setDonde('pedido');
        }}
        marco={marco}
      />
    );
  }
  if (donde === 'cancelar' && seCambia && !ya.cancelar) return <Cancelar pedido={p} onAtras={alPedido} onCancelar={cancelar} marco={marco} />;
  if (donde === 'quitar' && seCambia && !ya.quitar) {
    return (
      <Quitar
        pedido={p}
        onAtras={alPedido}
        onQuitar={(r, cuantos, porque) => {
          // With nothing left in it, it is not an order.
          if (cuantos >= r.cantidad && p.renglones.filter((x) => !x.cancelado).length === 1) return cancelar(porque);
          if (!loYaPedido(p, colaAhora().envios).quitar) vender?.cambiar(p.id, quitarDe(r, cuantos, porque, newId()));
          setDonde('pedido');
        }}
        marco={marco}
      />
    );
  }
  if (donde === 'descuento' && seCambia && !ya.descuento && platillosDe(p) > 0) {
    return (
      <PonerDescuento
        subtotal={platillosDe(p)}
        onAtras={alPedido}
        onListo={(d) => {
          // Another screen asked for one meanwhile: this one takes its place (`encolar`), and she is told.
          if (loYaPedido(p, colaAhora().envios).descuento) avisar(ES.permiso.enLugar);
          vender?.descontar(p.id, { id: newId(), monto: descuentoDe(platillosDe(p), d), porque: d.porque, quita: false, visto: yaDescontado(p) });
          setDonde('pedido');
        }}
        marco={marco}
      />
    );
  }
  if (donde === 'envio' && seCambia && conEnvio) {
    return (
      <PonerEnvio
        tarifa={deEseLugar(tarifas.data, pedido.lugar)}
        envio={p.envio ?? null}
        platillos={platillosDe(p)}
        onAtras={alPedido}
        onListo={(envio) => {
          vender?.llevar(p.id, envio);
          setDonde('pedido');
        }}
        marco={marco}
      />
    );
  }
  if (donde === 'devolver' && porDevolver(ya.conLoDevuelto).monto > 0) {
    return (
      <Devolver
        kitchenId={kitchenId}
        pedido={ya.conLoDevuelto}
        onAtras={alPedido}
        onDevolver={(como, conPropina) => {
          for (const d of devolucionesDe(loYaPedido(p, colaAhora().envios).conLoDevuelto, como, conPropina, newId)) vender?.devolver(p.id, d);
          setDonde('pedido');
        }}
        marco={marco}
      />
    );
  }

  const descuentos = p.descuentos.filter((d) => !d.quitado);
  return marco({
    titulo: ES.pedidos.pedido(p.folio),
    cuerpo: (
      <>
        <NoEntro kitchenId={kitchenId} de={p.id} onCobrar={() => setDonde('cobrar')} />
        <PorAutorizar kitchenId={kitchenId} de={p.id} suyos={[p]} pide />
        {rechazo !== undefined && (
          <Text accessibilityLiveRegion="polite" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.marcaSuave, fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>
            {rechazo.codigo === NO_ES_DE_SU_PUESTO ? ES.permiso.noEsTuyo : rechazo.codigo === YA_LE_DESCONTARON ? ES.pedidos.yaLeDescontaron : ES.pedidos.noSePudo}
          </Text>
        )}
        <DetalleDePedido pedido={p} hoy={hoy} mesa={mesa} />
        {!sinTomar && <CompartirTicket pedido={p} />}
        {seCambia && !ya.cancelar && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
            {sePuede(poderes, 'pedir') && <Enlace texto={ES.pedidos.agregar} onPress={() => router.push({ pathname: '/vender', params: { pedido: p.id, folio: p.folio } })} />}
            {conEnvio && sePuede(poderes, 'pedir') && <Enlace texto={p.envio?.costo == null ? ES.domicilio.enPedido.poner : ES.domicilio.enPedido.cambiar} onPress={() => setDonde('envio')} />}
            {seQuita && !ya.quitar && <Enlace texto={ES.pedidos.quitar} onPress={() => setDonde('quitar')} />}
            {p.promo != null && p.promo.quita > 0 && <Enlace texto={ES.pedidos.quitarPromo(p.promo.nombre)} onPress={() => p.promo != null && vender?.descontar(p.id, { promo: true, id: p.promo.id, monto: p.promo.quita, porque: p.promo.nombre, quita: true })} />}
            {descuentos.length > 0 ? (
              <Enlace
                texto={ES.pedidos.quitarDescuento}
                onPress={() => {
                  for (const d of descuentos) vender?.descontar(p.id, { ...d, quita: true });
                }}
              />
            ) : (
              platillosDe(p) > 0 &&
              !ya.descuento &&
              sePuede(poderes, 'descuento') && <Enlace texto={ES.pedidos.descuento} onPress={() => setDonde('descuento')} />
            )}
            {seQuita && <Enlace apagado texto={ES.pedidos.cancelar} onPress={() => setDonde('cancelar')} />}
          </View>
        )}
      </>
    ),
    pie:
      debe > 0 || porDevolver(ya.conLoDevuelto).monto > 0 || (vivo && p.estado !== 'entregado' && !sinTomar) ? (
        <>
          <PasoDePedido kitchenId={kitchenId} pedido={p} onListo={onEstado} />
          {debe > 0 && sePuede(poderes, 'cobrar', p.comer === 'domicilio') && <BotonLleno variante={p.estado === 'entregado' ? 'principal' : 'suave'} label={ES.vender.cobrar(formatMXN(debe))} onPress={() => setDonde('cobrar')} />}
          {porDevolver(ya.conLoDevuelto).monto > 0 && sePuede(poderes, 'devolver') && <BotonLleno variante={vivo && p.estado !== 'entregado' ? 'suave' : 'principal'} label={ES.pedidos.devolverTitulo} onPress={() => setDonde('devolver')} />}
        </>
      ) : null,
    atras: null,
  });
}
