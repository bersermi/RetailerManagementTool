import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  CUARTOS,
  HORAS,
  alGirarLaHora,
  cabeElCuarto,
  cabeLaHora,
  clockOf,
  conDesde,
  conHasta,
  dayOf,
  diasEntre,
  limitesDe,
  momentoDe,
  posicionDe,
  slotOf,
  ventanaDeHoy,
  type Extremo,
  type Posicion,
  type Ventana,
} from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { HojaRueda } from '@/ui/HojaRueda';
import { Icono } from '@/ui/Icono';
import { Rueda, Ruedas } from '@/ui/Rueda';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHEN NEIGHBOURS MAY COME — *Desde* and *Hasta*, each a row that opens *Día · Hora · Minutos* on wheels.
// Plan tasks `10.4b-iv-a` and, since the owner's ask of 2026-12-12 (*«con día y hora»*), `10.9o`: until then two rows
// of − and +, a quarter of an hour a tap.
//
// ⚠️ EVERY RULE IS `@/lib/ventana`'s: this draws, and asks it what fits. Moving *Desde* moves *Hasta* with it, so the
// window keeps its length; what does not fit now is faint, and a wheel left on it comes back to the nearest that does.
// The hours go round, 22 · 23 · 0 · 1, so a bar that closes at one turns five and not nineteen. Judged against the clock
// again at *Listo*. Nothing turned, nothing changed — unless the window had ended while the
// form stood open, and then *Listo* takes the same length from now.
// ⚠️ `HojaHorario` IS THE SCREEN'S LAST CHILD, never the form's (`@/ui/HojaRueda`).
// ============================================================================

export function Horario({ ventana, onAbrir, disabled = false }: { ventana: Ventana; onAbrir: (cual: Extremo) => void; disabled?: boolean }) {
  const now = new Date();
  // Very large letters: *Desde* goes over its day and hour, or it would be squeezed out.
  const grande = useLetraGrande();
  const fila = (cual: Extremo, que: string, at: Date) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${que}: ${ES.fechas.momento(dayOf(at, now), clockOf(at))}`}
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
        opacity: disabled ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1, flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'flex-start' : 'center' }}>
        <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{que}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SIZE.rowGap }}>
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{dayOf(at, now)}</Text>
          <Text style={{ fontSize: SIZE.bodySize + 2, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{clockOf(at)}</Text>
        </View>
      </View>
      <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />
    </Pressable>
  );
  return (
    <View style={{ borderRadius: ESQUINA.campo, borderWidth: 1, borderColor: PALETTE.linea, overflow: 'hidden' }}>
      {fila('desde', ES.publicar.desde, ventana.start)}
      <View style={{ height: 1, backgroundColor: PALETTE.linea }} />
      {fila('hasta', ES.publicar.hasta, ventana.end)}
    </View>
  );
}

export function HojaHorario({
  cual,
  ventana,
  onCerrar,
  onListo,
}: {
  cual: Extremo;
  ventana: Ventana;
  onCerrar: () => void;
  onListo: (v: Ventana) => void;
}) {
  const [now] = useState(() => new Date());
  const [girada, setGirada] = useState(false);
  const base = ventanaDeHoy(ventana, now);
  const limites = limitesDe(cual, base, now);
  const dias = diasEntre(limites);
  const con = (v: Ventana, at: Date, hoy: Date) => (cual === 'desde' ? conDesde(v, at, hoy) : conHasta(v, at, hoy));
  const extremo = (v: Ventana) => (cual === 'desde' ? v.start : v.end);
  // Where a moment stands on the wheels, brought to the nearest that fits.
  const enLasRuedas = (at: Date) => posicionDe(extremo(con(base, at, now)), dias);
  const [p, setP] = useState<Posicion>(() => enLasRuedas(extremo(base)));

  const girar = (nueva: (antes: Posicion) => Posicion) => {
    setGirada(true);
    setP(nueva);
  };
  const alQuedar = () => setP((q) => enLasRuedas(momentoDe(q, dias)));
  const listo = () => {
    const hoy = new Date();
    const suya = ventanaDeHoy(ventana, hoy);
    onListo(girada ? con(suya, momentoDe(p, dias), hoy) : suya);
  };
  const queda = girada ? con(base, momentoDe(p, dias), now) : base;

  return (
    <HojaRueda
      titulo={cual === 'desde' ? ES.publicar.desdeQueHora : ES.publicar.hastaQueHora}
      onCerrar={onCerrar}
      onListo={listo}
      vivo={{
        linea: (
          <>
            {`${ES.publicar.puedenPasar}\n`}
            <Text style={{ fontWeight: '700' }}>{slotOf(queda, now)}</Text>
          </>
        ),
        nota: null,
      }}
      lineas={1}
    >
      <Ruedas
        titulos={[
          { texto: ES.publicar.dia, ancho: 1.5 },
          { texto: ES.publicar.hora, ancho: 1 },
          { texto: ES.publicar.minutos, ancho: 1 },
        ]}
      >
        <Rueda
          etiqueta={ES.publicar.dia}
          ancho={1.5}
          opciones={dias.map((d) => ({ texto: dayOf(d, now) }))}
          indice={p.dia}
          onCambio={(dia) => girar((q) => ({ ...q, dia }))}
          onReposo={alQuedar}
        />
        <Rueda
          etiqueta={ES.publicar.hora}
          daLaVuelta
          opciones={HORAS.map((h) => ({ texto: String(h), cabe: cabeLaHora(cual, p, h, dias, limites) }))}
          indice={p.hora}
          onCambio={(hora) => girar((q) => alGirarLaHora(cual, { ...q, hora }, dias, limites))}
          onReposo={alQuedar}
        />
        <Rueda
          etiqueta={ES.publicar.minutos}
          opciones={CUARTOS.map((m, i) => ({ texto: String(m).padStart(2, '0'), cabe: cabeElCuarto(cual, p, i, dias, limites) }))}
          indice={p.cuarto}
          onCambio={(cuarto) => girar((q) => alGirarLaHora(cual, { ...q, cuarto }, dias, limites))}
          onReposo={alQuedar}
        />
      </Ruedas>
    </HojaRueda>
  );
}
