import { View, type TextStyle } from 'react-native';

import type { EstadoDePedido, EstadoLeido, Pedido } from '@/api/pedidos';
import { useMoverPedido, usePoderes, useServicios } from '@/api/hooks';
import { sePuede } from '@/api/poderes';
import { formatMXN } from '@/format/mxn';
import { useNota } from '@/lib/NotaProvider';
import { canalTexto, cuandoTexto, historiaDe, pagoTexto, pideTexto, quitadoTexto, sigueDe, subtotalDe, usaComandas } from '@/lib/pedidos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cifra } from '@/ui/Cifra';
import { Marca } from '@/ui/TarjetaOrden';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE ORDER: what was asked for, how much, and its next step in one button. Card 137 of the board.
// A phone gives it a screen (`/pedido`); a wide window, the box beside the list.
// ⚠️ A STEP IS NEVER ASKED TWICE: it is on the phone at once, and *Deshacer* takes it back.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const COLORES: Readonly<Record<Exclude<EstadoLeido, 'otro'>, { readonly fondo: string; readonly tinta: string }>> = {
  tomado: { fondo: PALETTE.marcaSuave, tinta: PALETTE.marca },
  preparando: { fondo: PALETTE.banda, tinta: PALETTE.tinta },
  listo: { fondo: PALETTE.accionSuave, tinta: PALETTE.accion },
  entregado: { fondo: PALETTE.linea, tinta: PALETTE.tintaApagada },
  cancelado: { fondo: PALETTE.errorSuave, tinta: PALETTE.error },
};

const tachado = { color: PALETTE.tintaApagada, textDecorationLine: 'line-through' } as const;

/** How far along it is; nothing for a state this build does not know. */
export function MarcaDePedido({ estado }: { estado: Pedido['estado'] }) {
  return estado === 'otro' ? null : <Marca texto={ES.pedidos.estado[estado]} {...COLORES[estado]} />;
}

/** The order's next step. `onListo` is told which one was taken. */
export function PasoDePedido({ kitchenId, pedido, onListo }: { kitchenId: string; pedido: Pedido; onListo?: (estado: EstadoDePedido) => void }) {
  const mover = useMoverPedido(kitchenId);
  const { avisar } = useNota();
  const antes = pedido.estado;
  // Preparing and ready are the kitchen screen's words: whoever cooks and sells alone only hands over.
  const comandas = usaComandas(useServicios(kitchenId).data);
  const poderes = usePoderes(kitchenId);
  const sigue = sigueDe(pedido, comandas && sePuede(poderes, 'comandas'));
  if (sigue === null || antes === 'otro' || antes === 'cancelado') return null;
  return (
    <BotonLleno
      variante="principal"
      label={ES.pedidos.paso[sigue]}
      onPress={() => {
        mover(pedido.id, sigue);
        avisar(ES.pedidos.movido[sigue](pedido.folio), () => mover(pedido.id, antes), { hecho: ES.pedidos.deshecho, fallo: (porque) => porque });
        onListo?.(sigue);
      }}
    />
  );
}

export function DetalleDePedido({ pedido: p, hoy, mesa = null }: { pedido: Pedido; hoy: string; mesa?: string | null }) {
  const promo = p.promo != null && p.promo.quita > 0 ? p.promo : null;
  const envio = p.envio ?? null;
  const grande = useLetraGrande();
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const fila = grande ? { gap: 2 } : ({ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space } as const);
  const monto = { fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums' as const], color: PALETTE.tinta } satisfies TextStyle;
  return (
    <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <View style={{ gap: 6, alignItems: 'flex-start' }}>
        <MarcaDePedido estado={p.estado} />
        <Text style={{ fontSize: SIZE.bodySize + 1, fontWeight: '700', color: PALETTE.tinta }}>{p.nombre ?? mesa ?? canalTexto(p.canal)}</Text>
        <Text style={quieto}>{cuandoTexto(p, hoy, mesa)}</Text>
        {historiaDe(p).map((linea) => (
          <Text key={linea} style={quieto}>
            {linea}
          </Text>
        ))}
      </View>
      {p.nota !== null && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{`«${p.nota}»`}</Text>}
      {p.renglones.map((r) => {
        const pide = pideTexto(r);
        return (
          <View key={r.id} accessible style={{ ...fila, paddingTop: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
            <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', ...(r.cancelado ? tachado : { color: PALETTE.tinta }) }}>{`${r.cantidad} × ${r.nombre}`}</Text>
              {r.cancelado && <Text style={quieto}>{quitadoTexto(r)}</Text>}
              {pide !== null && <Text style={quieto}>{pide}</Text>}
              {r.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${r.nota}»`}</Text>}
            </View>
            <Text style={[monto, r.cancelado && tachado]}>{formatMXN(r.total)}</Text>
          </View>
        );
      })}
      {(p.descuentos.length > 0 || promo !== null || envio !== null) && (
        <View style={{ gap: 6, paddingTop: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
          {p.estado !== 'cancelado' && (
            <View accessible style={{ ...fila, justifyContent: 'space-between' }}>
              <Text style={quieto}>{ES.pedidos.subtotal}</Text>
              <Text style={quieto}>{formatMXN(subtotalDe(p))}</Text>
            </View>
          )}
          {promo !== null && (
            <View accessible style={{ ...fila, justifyContent: 'space-between' }}>
              <Text style={[quieto, { flex: grande ? undefined : 1, color: PALETTE.tinta }]}>{promo.nombre}</Text>
              <Text style={[quieto, { color: PALETTE.tinta }]}>{`−${formatMXN(promo.quita)}`}</Text>
            </View>
          )}
          {p.descuentos.map((d) => (
            <View key={d.id} accessible style={{ ...fila, justifyContent: 'space-between' }}>
              <Text style={[quieto, { flex: grande ? undefined : 1, color: PALETTE.tinta }, d.quitado && tachado]}>{ES.pedidos.descuentoLinea(d.porque)}</Text>
              <Text style={[quieto, { color: PALETTE.tinta }, d.quitado && tachado]}>{`−${formatMXN(d.monto)}`}</Text>
            </View>
          ))}
          {envio !== null && (
            <View accessible style={{ ...fila, justifyContent: 'space-between' }}>
              <Text style={[quieto, { flex: grande ? undefined : 1, color: PALETTE.tinta }]}>{[ES.domicilio.enPedido.linea, envio.zona].filter((x) => x !== null).join(' · ')}</Text>
              <Text style={[quieto, envio.costo === null ? { color: PALETTE.marca, fontWeight: '700' } : { color: PALETTE.tinta }, p.estado === 'cancelado' && tachado]}>{envio.costo === null ? ES.domicilio.enPedido.porVer : formatMXN(envio.costo)}</Text>
            </View>
          )}
        </View>
      )}
      <View
        accessible
        style={{ ...fila, alignItems: grande ? 'flex-start' : 'baseline', justifyContent: 'space-between', paddingTop: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea }}
      >
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.pedidos.total}</Text>
        <Cifra texto={formatMXN(p.total)} color={PALETTE.tinta} />
      </View>
      {p.pagos.map((y) => (
        <Text key={y.id} style={quieto}>
          {pagoTexto(y)}
        </Text>
      ))}
      {p.debe !== null && (p.debe !== 0 || p.pagos.length > 0) && (
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: p.debe === 0 ? PALETTE.accion : PALETTE.marca }}>
          {p.debe === 0 ? (p.estado === 'cancelado' ? ES.pedidos.todoDevuelto : ES.pedidos.cobrado) : p.debe > 0 ? ES.pedidos.faltaCobrar(formatMXN(p.debe)) : ES.pedidos.porDevolver(formatMXN(-p.debe))}
        </Text>
      )}
    </View>
  );
}
