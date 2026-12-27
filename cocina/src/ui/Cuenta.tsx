import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { totalDeRenglon } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { pideTexto } from '@/lib/pedidos';
import { TIPOS_DE_VENTA, aLas, totalDe, type Carro, type ComoVa } from '@/lib/vender';
import { CUARTOS, HORAS, clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cuantos } from '@/ui/ElegirPlatillo';
import { Ficha } from '@/ui/Ficha';
import { FilaDeRueda } from '@/ui/FilaDeRueda';
import { HojaRueda } from '@/ui/HojaRueda';
import { Enlace, type Marco } from '@/ui/Paso';
import { Rueda, Ruedas } from '@/ui/Rueda';

// ============================================================================
// THE ACCOUNT: what goes in the order, how it goes, and its two ends, charged now or left to charge. Cards 140 and 141 of
// the board. ⚠️ BY TELEPHONE, ORDERING IT IS THE BUTTON THAT STANDS OUT: who calls pays when they come.
// `HojaHora` is the screen's last child, never the account's (`@/ui/HojaRueda`).
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export function horaDe(paraLas: Date | null, ahora: Date): string {
  if (paraLas === null) return ES.vender.loAntesPosible;
  return paraLas.getDate() === ahora.getDate() ? clockOf(paraLas) : ES.vender.manana(clockOf(paraLas));
}

export function Cuenta({
  carro,
  como,
  ahora,
  onSumar,
  onCambiar,
  onComo,
  onHora,
  onVaciar,
  onCobrar,
  onAnotar,
  onAtras,
  marco,
}: {
  carro: Carro;
  como: ComoVa;
  ahora: Date;
  onSumar: (id: string, cuantos: number) => void;
  onCambiar: (id: string) => void;
  onComo: (como: ComoVa) => void;
  onHora: () => void;
  onVaciar: () => void;
  onCobrar: () => void;
  onAnotar: () => void;
  onAtras: (() => void) | null;
  marco: Marco;
}) {
  const grande = useLetraGrande();
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const total = formatMXN(totalDe(carro));
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View style={{ paddingHorizontal: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {carro.map((r, i) => {
          const pide = pideTexto(r);
          return (
            <View key={r.id} style={{ gap: SIZE.rowGap, paddingVertical: SIZE.space, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
              <Pressable
                accessibilityRole={r.platillo === null ? undefined : 'button'}
                accessibilityLabel={[r.platillo === null ? r.nombre : ES.vender.cambiarAyuda(r.nombre), pide, r.nota].filter((x) => x !== null).join('. ')}
                disabled={r.platillo === null}
                onPress={() => onCambiar(r.id)}
                style={({ pressed }) => ({ gap: 2, opacity: pressed ? 0.6 : 1 })}
              >
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{r.nombre}</Text>
                {pide !== null && <Text style={quieto}>{pide}</Text>}
                {r.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${r.nota}»`}</Text>}
              </Pressable>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.rowGap }}>
                <Cuantos cantidad={r.cantidad} nombre={r.nombre} onMenos={() => onSumar(r.id, -1)} onMas={() => onSumar(r.id, 1)} />
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{formatMXN(totalDeRenglon(r))}</Text>
              </View>
            </View>
          );
        })}
        <View
          accessible
          style={{
            paddingVertical: SIZE.space,
            borderTopWidth: 1,
            borderTopColor: PALETTE.linea,
            ...(grande ? null : { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }),
          }}
        >
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.vender.total}</Text>
          <Text style={{ ...letraNumero(SIZE), color: PALETTE.tinta }}>{total}</Text>
        </View>
      </View>
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...quieto, fontWeight: '600' }}>{ES.vender.como}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.vender.como} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {TIPOS_DE_VENTA.map((t) => (
            <Ficha key={t} texto={ES.vender.tipo[t]} on={como.tipo === t} disabled={false} onPress={() => onComo({ ...como, tipo: t })} />
          ))}
        </View>
      </View>
      {como.tipo === 'telefono' && <FilaDeRueda titulo={ES.vender.paraCuando} valor={horaDe(como.paraLas, ahora)} onPress={onHora} />}
      <Campo label={ES.vender.nombre} placeholder={ES.vender.nombreEjemplo} value={como.nombre} maxLength={60} autoCapitalize="words" onChangeText={(nombre) => onComo({ ...como, nombre })} />
      <Enlace apagado texto={ES.vender.vaciar} onPress={onVaciar} />
    </View>
  );
  const cobrar = <BotonLleno key="cobrar" variante={como.tipo === 'telefono' ? 'suave' : 'principal'} label={como.tipo === 'telefono' ? ES.vender.cobrarAhora : ES.vender.cobrar(total)} onPress={onCobrar} />;
  const anotar = <BotonLleno key="anotar" variante={como.tipo === 'telefono' ? 'principal' : 'suave'} label={como.tipo === 'telefono' ? ES.vender.anotar : ES.vender.dejarPorCobrar} onPress={onAnotar} />;
  return marco({ titulo: ES.vender.cuenta, cuerpo, pie: como.tipo === 'telefono' ? [anotar, cobrar] : [cobrar, anotar], atras: onAtras });
}

/** The hour somebody will come for it: any of the day, today's or, once past, tomorrow's. */
export function HojaHora({ paraLas, ahora, onCerrar, onListo }: { paraLas: Date | null; ahora: Date; onCerrar: () => void; onListo: (paraLas: Date | null) => void }) {
  // It starts at the next quarter an hour from now.
  const [minuto, setMinuto] = useState(() => {
    const at = paraLas ?? new Date(ahora.getTime() + 60 * 60_000);
    return (Math.ceil((at.getHours() * 60 + at.getMinutes()) / 15) * 15) % (24 * 60);
  });
  const hora = Math.floor(minuto / 60);
  const queda = aLas(hora, minuto % 60, ahora);
  return (
    <HojaRueda
      titulo={ES.vender.paraCuando}
      onCerrar={onCerrar}
      onListo={() => onListo(queda)}
      vivo={{ linea: `${ES.vender.estaraListo}: ${horaDe(queda, ahora)}`, nota: null }}
      lineas={1}
      pie={{ texto: ES.vender.loAntesPosible, onPress: () => onListo(null) }}
    >
      <Ruedas
        titulos={[
          { texto: ES.vender.hora, ancho: 1 },
          { texto: ES.vender.minutos, ancho: 1 },
        ]}
      >
        <Rueda etiqueta={ES.vender.hora} daLaVuelta opciones={HORAS.map((h) => ({ texto: String(h) }))} indice={hora} onCambio={(h) => setMinuto((m) => h * 60 + (m % 60))} />
        <Rueda
          etiqueta={ES.vender.minutos}
          opciones={CUARTOS.map((q) => ({ texto: String(q).padStart(2, '0') }))}
          indice={Math.floor((minuto % 60) / 15)}
          onCambio={(i) => setMinuto((m) => Math.floor(m / 60) * 60 + CUARTOS[i])}
        />
      </Ruedas>
    </HojaRueda>
  );
}
