import { useState } from 'react';
import { View } from 'react-native';

import { useMargen } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { dejoTexto, detalleDeLoQueDejo, nombreDe, perdidasDe, seSabeAlgo, sinSaber } from '@/lib/costos';
import { DE_ENTRADA } from '@/lib/ventas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado, letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT IS LEFT OF WHAT SHE SOLD, inside *Ventas y cortes*. Card 185 of the board, on `0143`.
//
// ⚠️ THE AMOUNT COUNTS ONLY WHAT HAS ITS WHOLE COST, and says how much was sold beside it that does not.
// ⚠️ NOTHING IS DRAWN for whoever may not see the numbers, nor while Wera does not offer writing what was bought.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); what it says is `@/lib/costos`'s.
// ============================================================================

export function LoQueDeja({ kitchenId, desde, hasta, lugar }: { kitchenId: string | null; desde: string; hasta: string; lugar: string | null }) {
  const [todos, setTodos] = useState(false);
  const grande = useLetraGrande();
  const { data: m, isError, isFetching, noEsSuyo, refetch } = useMargen(kitchenId, { activa: true, desde, hasta, lugar });
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const tarjeta = { borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie } as const;
  if (noEsSuyo || (m === undefined && !isError) || m?.seOfrece === false) return null;
  const titulo = (
    <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
      {ES.costos.loQueDeja}
    </Text>
  );
  if (m === undefined) {
    return (
      <View style={{ gap: SIZE.rowGap }}>
        {titulo}
        <Text accessibilityRole="alert" style={texto}>
          {ES.costos.sinLeer}
        </Text>
        <BotonLleno label={ES.cocina.otraVez} busy={isFetching} onPress={() => void refetch()} />
      </View>
    );
  }
  const perdidas = perdidasDe(m);
  if (m.platillos.length === 0 && perdidas.length === 0) return null;
  const algo = seSabeAlgo(m);
  const deja = m.conocido.vendido - m.conocido.costo;
  const falta = sinSaber(m);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      {titulo}
      {algo ? (
        <View accessible style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
          <Text style={{ ...letraNumero(SIZE), color: PALETTE.accion }}>{deja < 0 ? ES.costos.perdiste(formatMXN(-deja)) : formatMXN(deja)}</Text>
          <Text style={texto}>{ES.costos.deVendido(formatMXN(m.conocido.vendido), formatMXN(m.conocido.costo))}</Text>
          {falta > 0 && <Text style={texto}>{ES.costos.faltaSaber(formatMXN(falta))}</Text>}
        </View>
      ) : (
        m.platillos.length > 0 && <Text style={texto}>{ES.costos.paraEmpezar}</Text>
      )}
      {m.platillos.length > 0 && (
        <View style={tarjeta}>
          {(todos ? m.platillos : m.platillos.slice(0, DE_ENTRADA)).map((p, i) => (
            <View
              key={`${p.platillo}-${p.tamano}-${p.nombre}`}
              accessible
              style={{ columnGap: SIZE.space, padding: SIZE.space, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }), borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}
            >
              <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
                <Text style={{ ...texto, fontWeight: '600' }}>{nombreDe(p)}</Text>
                <Text style={quieto}>{detalleDeLoQueDejo(p).join(' · ')}</Text>
              </View>
              <Text style={{ ...texto, fontWeight: '700', fontVariant: ['tabular-nums'], color: p.costo === null ? PALETTE.tintaApagada : p.vendido < p.costo ? PALETTE.marca : PALETTE.tinta }}>{dejoTexto(p)}</Text>
            </View>
          ))}
          {DE_ENTRADA < m.platillos.length && (
            <View style={{ paddingHorizontal: SIZE.space }}>
              <Enlace texto={todos ? ES.costos.verMenos : ES.costos.verTodo(m.platillos.length)} onPress={() => setTodos(!todos)} />
            </View>
          )}
        </View>
      )}
      {perdidas.length > 0 && (
        <View style={{ ...tarjeta, gap: SIZE.rowGap, padding: SIZE.space }}>
          <Text style={{ ...texto, fontWeight: '600' }}>{ES.costos.aparte}</Text>
          {perdidas.map((p) => (
            <View key={p.nombre} accessible style={{ columnGap: SIZE.space, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }) }}>
              <Text style={{ ...texto, flex: grande ? undefined : 1 }}>{p.nombre}</Text>
              <Text style={{ ...texto, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{p.cuanto}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={quieto}>{ES.costos.nota}</Text>
    </View>
  );
}
