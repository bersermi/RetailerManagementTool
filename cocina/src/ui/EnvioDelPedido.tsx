import { useState } from 'react';
import { View } from 'react-native';

import { pesosText } from '@/api/listing';
import type { EnvioDePedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { COLONIA_HASTA, OTRA, ZONAS_A_LA_VISTA, envioDe, faltaAlMinimo, llevarDe, nombreDeZona, zonasEnUso, zonasQueSalen, type Domicilio, type EnvioDicho, type Llevar } from '@/lib/domicilio';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { CajaDeBusqueda } from '@/ui/Buscador';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import type { Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT ONE ORDER IS CHARGED FOR DELIVERING IT: to which of her neighbourhoods or how far, and how much. Card 214 of the board.
// ⚠️ THE AMOUNT IS ALREADY WRITTEN, as she said she charges, and she may write another. Left empty it is said later: the order
// waits for nothing. ⚠️ Under the least she delivers she is told, never stopped.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/domicilio`'s.
// ============================================================================

export function EnvioDelPedido({ tarifa, llevar: l, envio, platillos, onLlevar }: { tarifa: Domicilio | undefined; llevar: Llevar; envio: EnvioDicho; platillos: number; onLlevar: (l: Llevar) => void }) {
  const [busca, setBusca] = useState('');
  const t = ES.domicilio.enPedido;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const zonas = zonasEnUso(tarifa);
  const porColonia = tarifa?.como === 'colonia';
  const falta = faltaAlMinimo(tarifa, platillos);
  const nota = envio.gratis && tarifa?.gratisDesde != null ? t.gratis(formatMXN(tarifa.gratisDesde)) : envio.costo === null && !envio.raro ? t.despues : null;
  // Another place is another amount: what she had written was for the one before.
  const elegir = (zona: string) => onLlevar({ ...l, zona, costo: null });
  return (
    <View style={{ gap: SIZE.space }}>
      {zonas.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={{ ...quieto, fontWeight: '600' }}>{porColonia ? t.queColonia : t.queTanLejos}</Text>
          {ZONAS_A_LA_VISTA < zonas.length && (
            <CajaDeBusqueda texto={busca} onTexto={setBusca} onFoco={() => undefined} onBorrar={() => setBusca('')} onBuscar={() => undefined} hint={t.buscar} etiqueta={t.buscar} />
          )}
          <View accessibilityRole="radiogroup" accessibilityLabel={porColonia ? t.queColonia : t.queTanLejos} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {zonasQueSalen(zonas, l.zona, busca).map((z) => (
              <Ficha key={z.id} texto={z.costo === null ? nombreDeZona(z) : `${nombreDeZona(z)} · ${formatMXN(z.costo)}`} on={l.zona === z.id} disabled={false} onPress={() => elegir(z.id)} />
            ))}
            <Ficha texto={porColonia ? t.otraColonia : t.masLejos} on={l.zona === OTRA} disabled={false} onPress={() => elegir(OTRA)} />
          </View>
          {porColonia && l.zona === OTRA && <Campo label={t.cualColonia} value={l.otra} maxLength={COLONIA_HASTA} autoCapitalize="words" onChangeText={(otra) => onLlevar({ ...l, otra })} />}
        </View>
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Campo
          label={ES.domicilio.costo}
          placeholder={ES.domicilio.porVer}
          keyboardType="decimal-pad"
          value={l.costo ?? (envio.propuesto === null ? '' : pesosText(envio.propuesto))}
          onChangeText={(costo) => onLlevar({ ...l, costo })}
        />
        {nota !== null && <Text style={quieto}>{nota}</Text>}
        {falta > 0 && tarifa?.minimo != null && (
          <Text accessibilityLiveRegion="polite" style={{ ...quieto, color: PALETTE.marca, fontWeight: '600' }}>
            {t.minimo(formatMXN(tarifa.minimo), formatMXN(falta))}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Said of an order already taken, or said again. */
export function PonerEnvio({ tarifa, envio: antes, platillos, onListo, onAtras, marco }: { tarifa: Domicilio | undefined; envio: EnvioDePedido | null; platillos: number; onListo: (envio: EnvioDePedido) => void; onAtras: () => void; marco: Marco }) {
  // ⚠️ What was said is read with her neighbourhoods, which may come after: it is hers only once she touches it.
  const [suyo, setSuyo] = useState<Llevar | null>(null);
  const [veRaro, setVeRaro] = useState(false);
  const llevar = suyo ?? llevarDe(tarifa, antes);
  const envio = envioDe(tarifa, llevar, platillos);
  return marco({
    titulo: ES.domicilio.enPedido.titulo,
    cuerpo: <EnvioDelPedido tarifa={tarifa} llevar={llevar} envio={envio} platillos={platillos} onLlevar={setSuyo} />,
    pie: (
      <>
        {veRaro && envio.raro && (
          <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
            {ES.domicilio.falta.costoRaro}
          </Text>
        )}
        <BotonLleno variante="principal" label={ES.domicilio.enPedido.guardar} onPress={() => (envio.raro ? setVeRaro(true) : onListo({ costo: envio.costo, zona: envio.zona }))} />
      </>
    ),
    atras: onAtras,
  });
}
