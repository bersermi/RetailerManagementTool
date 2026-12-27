import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { useVender } from '@/api/hooks';
import type { EstadoDePedido, Pedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cobro } from '@/ui/Cobro';
import { DetalleDePedido, PasoDePedido } from '@/ui/DetalleDePedido';
import { Ficha } from '@/ui/Ficha';
import { Enlace, useAtras, type Marco } from '@/ui/Paso';

// ============================================================================
// ONE ORDER AND WHAT IS DONE WITH IT: its next step, its charge and its cancel. Cards 137, 141 and 143 of the board. A
// phone gives each the screen (`/pedido`), a wide window the box beside the list.
// ⚠️ ONE ALREADY PAID, whole or in part, HAS NO *Cancelar* HERE: the money is given back first, and that is card 142.
// ============================================================================

export function PedidoPorPasos({ kitchenId, pedido: p, hoy, onEstado, marco }: { kitchenId: string; pedido: Pedido; hoy: string; onEstado?: (estado: EstadoDePedido) => void; marco: Marco }) {
  const [donde, setDonde] = useState<'pedido' | 'cobrar' | 'cancelar'>('pedido');
  const vender = useVender(kitchenId);
  const { avisar } = useNota();
  const alPedido = useCallback(() => setDonde('pedido'), []);
  useAtras(donde === 'pedido' ? null : alPedido);
  const debe = p.debe ?? 0;

  if (donde === 'cobrar' && debe > 0) {
    return (
      <Cobro
        key={debe}
        debe={debe}
        onAtras={alPedido}
        onCobrar={(pago, cambio) => {
          vender?.cobrar(p.id, pago);
          if (debe - pago.monto > 0) return;
          setDonde('pedido');
          avisar([ES.vender.quedoCobrado(formatMXN(pago.monto + pago.propina)), cambio > 0 ? `${ES.cobrar.cambio} ${formatMXN(cambio)}` : null].filter((x) => x !== null).join(' · '));
        }}
        marco={marco}
      />
    );
  }
  if (donde === 'cancelar') {
    return (
      <PorQueSeCancela
        onAtras={alPedido}
        onCancelar={(porque) => {
          vender?.cancelar(p.id, porque);
          setDonde('pedido');
          avisar(ES.pedidos.canceladoYa(p.folio));
        }}
        marco={marco}
      />
    );
  }
  const vivo = p.estado !== 'cancelado' && p.estado !== 'otro';
  return marco({
    titulo: ES.pedidos.pedido(p.folio),
    cuerpo: (
      <>
        <DetalleDePedido pedido={p} hoy={hoy} />
        {vivo && p.pagos.length === 0 && p.debe !== null && <Enlace apagado texto={ES.pedidos.cancelar} onPress={() => setDonde('cancelar')} />}
      </>
    ),
    pie:
      vivo && (debe > 0 || p.estado !== 'entregado') ? (
        <>
          <PasoDePedido kitchenId={kitchenId} pedido={p} onListo={onEstado} />
          {debe > 0 && <BotonLleno variante={p.estado === 'entregado' ? 'principal' : 'suave'} label={ES.vender.cobrar(formatMXN(debe))} onPress={() => setDonde('cobrar')} />}
        </>
      ) : null,
    atras: null,
  });
}

function PorQueSeCancela({ onCancelar, onAtras, marco }: { onCancelar: (porque: string) => void; onAtras: () => void; marco: Marco }) {
  const [porque, setPorque] = useState<string | null>(null);
  const [otro, setOtro] = useState<string | null>(null);
  const [falta, setFalta] = useState(false);
  const dicho = (otro ?? porque ?? '').trim();
  const cuerpo = (
    <View style={{ gap: SIZE.space }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.pedidos.cancelarTitulo} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {ES.pedidos.motivos.map((m) => (
          <Ficha
            key={m}
            texto={m}
            on={otro === null && porque === m}
            disabled={false}
            onPress={() => {
              setOtro(null);
              setPorque(m);
            }}
          />
        ))}
        <Ficha texto={ES.pedidos.otroMotivo} on={otro !== null} disabled={false} onPress={() => setOtro('')} />
      </View>
      {otro !== null && <Campo label={ES.pedidos.otroMotivo} autoFocus maxLength={200} value={otro} onChangeText={setOtro} />}
    </View>
  );
  const pie = (
    <>
      {falta && dicho === '' && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{ES.pedidos.faltaMotivo}</Text>}
      <BotonLleno variante="principal" label={ES.pedidos.cancelarSi} onPress={() => (dicho === '' ? setFalta(true) : onCancelar(dicho))} />
    </>
  );
  return marco({ titulo: ES.pedidos.cancelarTitulo, cuerpo, pie, atras: onAtras });
}
