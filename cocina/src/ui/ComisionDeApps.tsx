import { useState } from 'react';
import { View } from 'react-native';

import { useCambiarComision, useComisiones } from '@/api/hooks';
import { LO_MAS } from '@/api/caja';
import { parsePesos } from '@/api/listing';
import { formatMXN } from '@/format/mxn';
import { cuantoDice } from '@/lib/insumos';
import { comisionDe, porApp, type ComisionDeApp } from '@/lib/comisiones';
import { canalTexto } from '@/lib/pedidos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT EACH DELIVERY'S APP KEEPS of what it sold, in *Ventas y cortes*. Card wera-mx/pendientes E2-12, on `0127`.
// ⚠️ ONLY WITH AN APP'S ORDER IN THOSE DAYS: a kitchen that sells through none never sees it. ⚠️ AN ESTIMATE, and it says so:
// a percentage she types once, corrected by the order if she wants. Never taken off what was charged; not known, never guessed.
// ============================================================================

export function ComisionDeApps({ kitchenId, desde, hasta, lugar }: { kitchenId: string; desde: string; hasta: string; lugar: string | null }) {
  const lectura = useComisiones(kitchenId, { activa: true, desde, hasta, lugar });
  if (lectura.data === undefined || lectura.data.pedidos.length === 0) return null;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.comisiones.titulo}
      </Text>
      <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.comisiones.queEs}</Text>
      {porApp(lectura.data).map((a) => (
        <DeUnaApp key={a.app} kitchenId={kitchenId} de={a} cambia={lectura.data.cambia} />
      ))}
    </View>
  );
}

/** What is being typed: the app's percentage, or what it kept of one order. */
type Escribe = { readonly k: 'porciento' } | { readonly k: 'pedido'; readonly id: string };

function DeUnaApp({ kitchenId, de, cambia }: { kitchenId: string; de: ComisionDeApp; cambia: boolean }) {
  const T = ES.comisiones;
  const { hacer, busy } = useCambiarComision(kitchenId);
  const [abierta, setAbierta] = useState(false);
  const [escribe, setEscribe] = useState<Escribe | null>(null);
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const app = canalTexto(de.app);
  const cierra = () => setEscribe(null);
  return (
    <View style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: SIZE.space }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{[app, de.porciento === null ? null : T.porciento(de.porciento)].filter((x) => x !== null).join(' · ')}</Text>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{comisionDe(de)}</Text>
      </View>
      {escribe?.k === 'porciento' ? (
        <Escribir
          pregunta={T.poner(app)}
          ayuda={T.ponerAyuda}
          de={de.porciento === null ? '' : String(de.porciento)}
          mal={T.mal}
          mide="cantidad"
          lee={(t) => {
            const dicho = cuantoDice(t, null);
            return dicho === null || dicho > 100 || Math.round(dicho * 10) !== dicho * 10 ? null : dicho;
          }}
          busy={busy}
          onListo={(porciento) => hacer({ app: de.app, porciento })}
          onCerrar={cierra}
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
          {cambia && <Enlace texto={de.porciento === null ? T.poner(app) : T.cambiar} onPress={() => setEscribe({ k: 'porciento' })} />}
          <Enlace texto={abierta ? T.ocultar : T.verPedidos(de.pedidos.length)} onPress={() => setAbierta(!abierta)} />
        </View>
      )}
      {abierta &&
        de.pedidos.map((p) => (
          <View key={p.id} style={{ paddingTop: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
            <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
              <Text style={{ ...quieto, color: PALETTE.tinta }}>{[p.folio, p.nombre, formatMXN(p.total)].filter((x) => x !== null).join(' · ')}</Text>
              <Text style={{ ...quieto, color: PALETTE.tinta, fontVariant: ['tabular-nums'] }}>
                {p.comision === null ? T.sinSaber : p.corregida ? `${formatMXN(p.comision)} (${T.corregida})` : T.aprox(formatMXN(p.comision))}
              </Text>
            </View>
            {escribe?.k === 'pedido' && escribe.id === p.id ? (
              <Escribir
                pregunta={T.corregir(p.folio)}
                ayuda={null}
                de={p.corregida && p.comision !== null ? String(p.comision / 100) : ''}
                mal={T.montoMal}
                lee={(t) => {
                  const centavos = parsePesos(t);
                  return centavos === null || centavos > LO_MAS ? null : centavos;
                }}
                busy={busy}
                onListo={(centavos) => hacer({ pedido: p.id, centavos })}
                onCerrar={cierra}
              />
            ) : (
              <Enlace texto={T.cambiar} ayuda={T.corregir(p.folio)} onPress={() => setEscribe({ k: 'pedido', id: p.id })} />
            )}
          </View>
        ))}
    </View>
  );
}

/** One figure typed where it is read: saved, taken away, or left as it was. */
function Escribir({
  pregunta,
  ayuda,
  mide = 'pesos',
  de,
  mal,
  lee,
  busy,
  onListo,
  onCerrar,
}: {
  pregunta: string;
  ayuda: string | null;
  de: string;
  mal: string;
  mide?: 'pesos' | 'cantidad';
  lee: (texto: string) => number | null;
  busy: boolean;
  onListo: (valor: number | null) => Promise<string | null>;
  onCerrar: () => void;
}) {
  const [texto, setTexto] = useState(de);
  const [problema, setProblema] = useState<string | null>(null);
  const manda = async (valor: number | null) => {
    const fallo = await onListo(valor);
    if (fallo === null) onCerrar();
    else setProblema(fallo);
  };
  return (
    <View style={{ gap: SIZE.rowGap, paddingVertical: SIZE.rowGap }}>
      <Campo
        label={pregunta}
        autoFocus
        value={texto}
        keyboardType="decimal-pad"
        mide={mide}
        inputMode="decimal"
        autoComplete="off"
        maxLength={10}
        onChangeText={(t) => {
          setProblema(null);
          setTexto(t);
        }}
      />
      {ayuda !== null && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ayuda}</Text>}
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno
        label={ES.comisiones.guardar}
        busy={busy}
        onPress={() => {
          const valor = lee(texto);
          if (valor === null) return setProblema(mal);
          void manda(valor);
        }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
        <Enlace apagado texto={ES.comisiones.cancelar} onPress={onCerrar} />
        {de !== '' && <Enlace apagado texto={ES.comisiones.quitar} onPress={() => void manda(null)} />}
      </View>
    </View>
  );
}
