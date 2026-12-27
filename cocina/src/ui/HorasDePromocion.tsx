import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Dia, Horas } from '@/api/promociones';
import { conHora, cuandoTexto } from '@/lib/promociones';
import { CUARTOS, HORAS } from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { HojaRueda } from '@/ui/HojaRueda';
import { Icono } from '@/ui/Icono';
import { Rueda, Ruedas } from '@/ui/Rueda';
import { Text } from '@/ui/Texto';

// ============================================================================
// *¿SOLO A CIERTAS HORAS?* — a promotion's hours (`0108`, card wera-mx/pendientes#80), under *¿Qué días?*. A quiet line
// until she asks for them; then *Desde* and *Hasta*, each a row that opens its wheels, as *Publicar*'s window does
// (`@/ui/Horario`), and *Quitar las horas*.
// ⚠️ EVERY RULE IS `@/lib/promociones`' `conHora`: the start takes the end with it, and neither crosses midnight — so
// the end's wheel has a 24, and it stands alone at 24:00.
// ⚠️ `HojaHoras` IS THE SCREEN'S LAST CHILD, never the form's (`@/ui/HojaRueda`).
// NO CHECK CAN SEE THIS (ADR-035 §2.11): the phone is its instrument.
// ============================================================================

type Extremo = 'desde' | 'hasta';

const reloj = (minuto: number) => `${Math.floor(minuto / 60)}:${String(minuto % 60).padStart(2, '0')}`;

export function HorasDePromocion({
  horas,
  disabled,
  onPoner,
  onQuitar,
  onAbrir,
}: {
  horas: Horas | null;
  disabled: boolean;
  onPoner: () => void;
  onQuitar: () => void;
  onAbrir: (cual: Extremo) => void;
}) {
  const enlace = (texto: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      disabled={disabled}
      hitSlop={SIZE.rowGap}
      onPress={onPress}
      style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
    >
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{texto}</Text>
    </Pressable>
  );
  // Very large letters: *Desde* goes over its hour, or it would be squeezed out.
  const grande = useLetraGrande();
  if (horas === null) return enlace(ES.nuevaPromocion.ciertasHoras, onPoner);

  const fila = (cual: Extremo, que: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${que}: ${reloj(horas[cual])}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onAbrir(cual)}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + 4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.rowGap,
        paddingHorizontal: SIZE.space,
        backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      <View style={{ flex: 1, flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'flex-start' : 'center' }}>
        <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{que}</Text>
        <Text style={{ fontSize: SIZE.bodySize + 2, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{reloj(horas[cual])}</Text>
      </View>
      <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />
    </Pressable>
  );
  return (
    <View style={{ gap: 4 }}>
      <View style={{ borderRadius: ESQUINA.campo, borderWidth: 1, borderColor: PALETTE.linea, overflow: 'hidden' }}>
        {fila('desde', ES.nuevaPromocion.desde)}
        <View style={{ height: 1, backgroundColor: PALETTE.linea }} />
        {fila('hasta', ES.nuevaPromocion.a)}
      </View>
      {enlace(ES.nuevaPromocion.quitarHoras, onQuitar)}
    </View>
  );
}

export function HojaHoras({
  cual,
  dias,
  horas,
  onCerrar,
  onListo,
}: {
  cual: Extremo;
  dias: readonly Dia[];
  horas: Horas;
  onCerrar: () => void;
  onListo: (horas: Horas) => void;
}) {
  // Where the wheels stand, whether or not it fits; `queda` is what it comes to.
  const [minuto, setMinuto] = useState(horas[cual]);
  const queda = conHora(horas, cual, minuto);
  const cabe = (m: number) => conHora(horas, cual, m)[cual] === m;
  const opciones = cual === 'hasta' ? [...HORAS, 24] : HORAS;
  const hora = Math.floor(minuto / 60);
  const alQuedar = () => setMinuto((m) => conHora(horas, cual, m)[cual]);

  return (
    <HojaRueda
      titulo={cual === 'desde' ? ES.nuevaPromocion.desdeQueHora : ES.nuevaPromocion.hastaQueHora}
      onCerrar={onCerrar}
      onListo={() => onListo(queda)}
      vivo={{
        linea: (
          <>
            {`${ES.nuevaPromocion.correra}\n`}
            <Text style={{ fontWeight: '700' }}>{cuandoTexto(dias, queda).toLowerCase()}</Text>
          </>
        ),
        nota: null,
      }}
      lineas={2}
    >
      <Ruedas
        titulos={[
          { texto: ES.nuevaPromocion.hora, ancho: 1 },
          { texto: ES.nuevaPromocion.minutos, ancho: 1 },
        ]}
      >
        <Rueda
          etiqueta={ES.nuevaPromocion.hora}
          opciones={opciones.map((h) => ({ texto: String(h), cabe: CUARTOS.some((q) => cabe(h * 60 + q)) }))}
          indice={hora}
          onCambio={(h) => setMinuto((m) => h * 60 + (m % 60))}
          onReposo={alQuedar}
        />
        <Rueda
          etiqueta={ES.nuevaPromocion.minutos}
          opciones={CUARTOS.map((q) => ({ texto: String(q).padStart(2, '0'), cabe: cabe(hora * 60 + q) }))}
          indice={Math.floor((minuto % 60) / 15)}
          onCambio={(i) => setMinuto((m) => Math.floor(m / 60) * 60 + CUARTOS[i])}
          onReposo={alQuedar}
        />
      </Ruedas>
    </HojaRueda>
  );
}
