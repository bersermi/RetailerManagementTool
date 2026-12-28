import { useState } from 'react';
import { View } from 'react-native';

import type { DetalleDeVentas } from '@/api/caja';
import type { Platillo } from '@/api/platillos';
import { cifra } from '@/lib/numeros';
import { DE_ENTRADA, conSigno, diasEntre, elMasFuerte, loQueMenosSeVende, porDias, porHoras, type Tramo, type Vendido } from '@/lib/ventas';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHEN SHE SELLS AND WHAT, inside *Ventas y cortes*. Card wera-mx/pendientes E7-4, on `0130`.
//
// ⚠️ THE ANSWER FIRST, THE LIST WHEN SHE ASKS: her strongest day and hour in a line, and what sold most in five; the rest opens.
// ⚠️ A list says in what day or hour an amount counts, for a refund and a till past midnight fall on another.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); what it says is `@/lib/ventas`'s.
// ============================================================================

export function NumerosDeVentas({ detalle, menu, desde, hasta }: { detalle: DetalleDeVentas; menu: readonly Platillo[] | undefined; desde: string; hasta: string }) {
  const [todos, setTodos] = useState(false);
  const { platillos, envios } = detalle;
  const menos = loQueMenosSeVende(detalle, menu, diasEntre(desde, hasta));
  return (
    <>
      {envios != null && (
        <View style={{ gap: SIZE.rowGap }}>
          <Encabezado texto={ES.ventas.envios} />
          <View accessible style={{ ...TARJETA, gap: 2, padding: SIZE.space }}>
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{formatMXN(envios.monto)}</Text>
            <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.ventas.enviosDe(envios.pedidos)}</Text>
          </View>
        </View>
      )}
      <Tramos titulo={ES.ventas.porDia} abrir={ES.ventas.verDias} nota={ES.ventas.diaDelCobro} tramos={porDias(detalle)} />
      <Tramos titulo={ES.ventas.porHora} abrir={ES.ventas.verHoras} nota={ES.ventas.horaDelCobro} tramos={porHoras(detalle)} />
      {platillos.length > 0 && (
        <Vendidos titulo={ES.ventas.masVendido} detalle={null} de={todos ? platillos : platillos.slice(0, DE_ENTRADA)}>
          {DE_ENTRADA < platillos.length && <Enlace texto={todos ? ES.ventas.verMenos : ES.ventas.verTodo(platillos.length)} onPress={() => setTodos(!todos)} />}
        </Vendidos>
      )}
      {menos.length > 0 && <Vendidos titulo={ES.ventas.menosVendido} detalle={ES.ventas.menosDetalle} de={menos} />}
    </>
  );
}

const TARJETA = { borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie } as const;

function Encabezado({ texto }: { texto: string }) {
  return (
    <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
      {texto}
    </Text>
  );
}

/** The strongest of them, then each with its bar. Nothing with fewer than two: there is nothing to compare. */
function Tramos({ titulo, abrir, nota, tramos }: { titulo: string; abrir: string; nota: string; tramos: readonly Tramo[] }) {
  const [abierto, setAbierto] = useState(false);
  const grande = useLetraGrande();
  const fuerte = elMasFuerte(tramos);
  if (fuerte === null) return null;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Encabezado texto={titulo} />
      <View style={{ ...TARJETA, gap: SIZE.space, padding: SIZE.space, paddingBottom: 0 }}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.ventas.masFuerte(fuerte.nombre, formatMXN(fuerte.monto))}</Text>
        {abierto &&
          tramos.map((t) => (
            <View key={t.nombre} accessible style={{ gap: 4 }}>
              <View style={{ columnGap: SIZE.space, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }) }}>
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{t.nombre}</Text>
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{conSigno(t.monto)}</Text>
              </View>
              <View style={{ height: 8, borderRadius: ESQUINA.marca, backgroundColor: PALETTE.accionSuave, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(t.parte * 100)}%`, height: '100%', borderRadius: ESQUINA.marca, backgroundColor: PALETTE.accion }} />
              </View>
              <Text style={quieto}>{[t.ventas === 0 ? ES.ventas.soloDevuelto : ES.ventas.ventas(t.ventas), t.propina > 0 ? ES.ventas.propina(formatMXN(t.propina)) : t.propina < 0 ? ES.ventas.propinaDevuelta(formatMXN(-t.propina)) : null].filter((x) => x !== null).join(' · ')}</Text>
            </View>
          ))}
        {abierto && <Text style={quieto}>{nota}</Text>}
        <Enlace texto={abierto ? ES.ventas.verMenos : abrir} onPress={() => setAbierto(!abierto)} />
      </View>
    </View>
  );
}

function Vendidos({ titulo, detalle, de, children }: { titulo: string; detalle: string | null; de: readonly Vendido[]; children?: React.ReactNode }) {
  const grande = useLetraGrande();
  const letra = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Encabezado texto={titulo} />
      {detalle !== null && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{detalle}</Text>}
      <View style={TARJETA}>
        {de.map((p, i) => (
          <View
            key={p.nombre}
            accessible
            style={{ columnGap: SIZE.space, padding: SIZE.space, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }), borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}
          >
            <Text style={{ ...letra, flex: grande ? undefined : 1, fontWeight: '600' }}>{p.nombre}</Text>
            <Text style={{ ...letra, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{p.cuantos === 0 ? ES.ventas.ninguno : cifra(p.cuantos)}</Text>
          </View>
        ))}
        {children !== undefined && <View style={{ paddingHorizontal: SIZE.space }}>{children}</View>}
      </View>
    </View>
  );
}
