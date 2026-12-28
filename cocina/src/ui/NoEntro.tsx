import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { deLaCocina, losQueNoEntran, temaDe, type CobroEnCola, type TomaEnCola } from '@/api/cola';
import type { Pedido } from '@/api/pedidos';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { colaAhora, mandarAutorizados, soltarEnvios, useCola } from '@/lib/cola';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// AN ORDER OR A CHARGE THE DATABASE WILL NOT TAKE AS IT IS (`@/api/cola`'s `NUNCA`), over the order it is about. ⚠️ A charge is not
// drawn as made: the order asks for its money again, and one tap opens it. ⚠️ NOTHING LEAVES THIS PHONE BUT BY HER TAP.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); which they are is `test/cola.test.ts`'s.
// ============================================================================

export function NoEntro({ kitchenId, de, menos, suyos = [], onCobrar }: { kitchenId: string; de?: string; menos?: string; suyos?: readonly Pedido[]; onCobrar?: () => void }) {
  const userId = useAuth().session?.user.id ?? null;
  const lista = losQueNoEntran(deLaCocina(useCola(), userId, kitchenId)).filter((e) => (de === undefined || temaDe(e) === de) && temaDe(e) !== menos);
  return lista.map((e) => <Uno key={e.reserva} envio={e} pedido={suyos.find((p) => p.id === temaDe(e))} aqui={de !== undefined} onCobrar={onCobrar} />);
}

function Uno({ envio, pedido, aqui, onCobrar }: { envio: TomaEnCola | CobroEnCola; pedido: Pedido | undefined; aqui: boolean; onCobrar?: () => void }) {
  const [quitando, setQuitando] = useState(false);
  const t = ES.noEntro;
  // Not taken yet, it has no number: empty, and said as none.
  const folio = aqui ? null : pedido?.folio || (envio.tipo === 'toma' ? envio.nuevo.folio : null) || null;
  const dice =
    envio.tipo === 'toma'
      ? t.toma(folio)
      : t.cobro(formatMXN(envio.pagos.reduce((n, y) => n + y.monto + y.propina, 0)), [...new Set(envio.pagos.map((y) => ES.cobrar.metodo[y.metodo]))].join(' + '), folio);
  const reintentar = <Enlace apagado texto={t.reintentar} onPress={() => mandarAutorizados([envio])} />;
  return (
    <View accessibilityRole="alert" style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{dice}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
        {!aqui && pedido !== undefined && <Enlace texto={t.ver} onPress={() => router.push({ pathname: '/pedido', params: { id: pedido.id, dia: pedido.dia } })} />}
        {envio.tipo === 'cobro' ? (
          aqui && (
            <Enlace
              texto={t.cobrar}
              onPress={() => {
                soltarEnvios([envio]);
                onCobrar?.();
              }}
            />
          )
        ) : quitando ? (
          <>
            {/* With its charges, which are of an order that never was. */}
            <Enlace texto={t.quitarSi} onPress={() => soltarEnvios(colaAhora().envios.filter((e) => e.usuario === envio.usuario && temaDe(e) === envio.nuevo.id))} />
            <Enlace apagado texto={t.quitarNo} onPress={() => setQuitando(false)} />
          </>
        ) : (
          <Enlace texto={t.quitar} onPress={() => setQuitando(true)} />
        )}
        {!quitando && reintentar}
      </View>
    </View>
  );
}
