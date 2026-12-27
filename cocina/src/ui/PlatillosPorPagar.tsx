import { Pressable, View } from 'react-native';

import type { Pedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { porPagar, valorDe, type Elegidos } from '@/lib/dividir';
import { pideTexto, subtotalDe } from '@/lib/pedidos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Cuantos } from '@/ui/Cuantos';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// WHAT THIS ONE HAD, to tick (card 198): what nobody paid yet, order by order. Of several alike it begins with one, theirs.
export function PlatillosPorPagar({ pedidos, elegidos, onElegir }: { pedidos: readonly Pedido[]; elegidos: Elegidos; onElegir: (renglon: string, cuantos: number) => void }) {
  const grande = useLetraGrande();
  const faltan = porPagar(pedidos);
  const suyos = pedidos.filter((p) => faltan.some((x) => x.pedido === p.id));
  const pagados = pedidos.flatMap((p) => p.renglones.filter((r) => !r.cancelado && 0 < (r.cubiertos ?? 0)).map((r) => `${r.cubiertos} × ${r.nombre}`));
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '600' }}>{ES.cobrar.queComio}</Text>
      {suyos.some((p) => p.total < subtotalDe(p)) && <Text style={quieto}>{ES.cobrar.conSuDescuento}</Text>}
      {suyos.map((p) => (
        <View key={p.id} style={{ gap: SIZE.rowGap }}>
          {1 < suyos.length && <Text style={quieto}>{ES.sala.verPedido(p.folio)}</Text>}
          <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie, overflow: 'hidden' }}>
            {faltan
              .filter((x) => x.pedido === p.id)
              .map(({ renglon: r, quedan }, i) => {
                const van = Math.min(quedan, elegidos[r.id] ?? 0);
                const on = 0 < van;
                const pide = pideTexto(r);
                const detalle = [...(pide === null ? [] : [pide]), ...(quedan === 1 ? [] : [ES.cobrar.deCuantos(quedan, formatMXN(valorDe(p, r, 1)))])];
                const monto = formatMXN(valorDe(p, r, on ? van : quedan));
                return (
                  <View key={r.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea, backgroundColor: on ? PALETTE.accionSuave : undefined }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityLabel={[r.nombre, ...detalle, monto].join(', ')}
                      accessibilityState={{ checked: on }}
                      aria-checked={on}
                      onPress={() => onElegir(r.id, on ? 0 : 1)}
                      style={{ minHeight: SIZE.tapTarget, flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, padding: SIZE.rowGap }}
                    >
                      <Icono name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={SIZE.iconSize} color={on ? PALETTE.accion : PALETTE.tintaApagada} />
                      <View style={{ flex: 1, flexDirection: grande ? 'column' : 'row', gap: grande ? 2 : SIZE.space }}>
                        <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
                          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{r.nombre}</Text>
                          {detalle.map((d) => (
                            <Text key={d} style={quieto}>
                              {d}
                            </Text>
                          ))}
                        </View>
                        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{monto}</Text>
                      </View>
                    </Pressable>
                    {on && 1 < quedan && (
                      <View style={{ alignItems: 'flex-end', paddingHorizontal: SIZE.rowGap, paddingBottom: SIZE.rowGap }}>
                        <Cuantos label={r.nombre} valor={van} hasta={quedan} onCambiar={(n) => onElegir(r.id, n)} />
                      </View>
                    )}
                  </View>
                );
              })}
          </View>
        </View>
      ))}
      {0 < pagados.length && <Text style={quieto}>{ES.cobrar.yaPagados(pagados.join(', '))}</Text>}
    </View>
  );
}
