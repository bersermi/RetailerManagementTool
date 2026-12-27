import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Offer } from '@/api/cocinas';
import { pasaTexto } from '@/lib/apartados';
import { CUARTOS, cabeElCuarto, cercanaDe, enPuntoDe, horasDe, momentoDeHora, posicionDeHora, type PosicionDeHora } from '@/lib/apartar';
import { ventanaTexto } from '@/lib/lista';
import { clockOf, dayOf, momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Icono } from '@/ui/Icono';
import { Rueda, Ruedas } from '@/ui/Rueda';

// ============================================================================
// HER HOUR — a row of *Apartar* that opens *Hora · Minutos* on wheels. Plan task `10.9o-iii`, the owner's ask of 2026-12-13
// (*«se sigue viendo como un selector de cuadritos, tenemos que mejorarlo de la misma manera que lo hicimos con Wera
// Cocina»*): until then a chip for every quarter hour of the window, forty-seven of them in a long one.
//
// ⚠️ EVERY RULE IS `@/lib/apartar`'s. The hours are only those the kitchen hands over in; a quarter that does not fit is
// faint, and a wheel left on it comes back to the nearest that does. ⚠️ NO WHEEL FOR THE DAY: the offer has it, and the
// row and the sentence say it. ⚠️ ONLY *LISTO* CHOOSES: the veil and Android's back leave her hour as it was.
// ============================================================================

/** Her hour, and the way to change it. With one hour left there is nothing to change: no arrow, and no tap. */
export function FilaDeHora({ hora, ahora, unica, onAbrir }: { hora: Date; ahora: Date; unica: boolean; onAbrir: () => void }) {
  // Very large letters: the day goes over the hour, or it would be squeezed out.
  const grande = useLetraGrande();
  return (
    <Pressable
      accessibilityRole={unica ? 'text' : 'button'}
      accessibilityLabel={unica ? `${ES.apartar.aQueHora} ${momentOf(hora, ahora)}` : ES.apartar.elegirHora(momentOf(hora, ahora))}
      disabled={unica}
      onPress={onAbrir}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + 4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.rowGap,
        paddingHorizontal: SIZE.space,
        borderRadius: ESQUINA.campo,
        borderWidth: 1.5,
        borderColor: PALETTE.linea,
        backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      <View style={{ flex: 1, flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'flex-start' : 'center', columnGap: SIZE.rowGap }}>
        <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{dayOf(hora, ahora)}</Text>
        <Text style={{ fontSize: SIZE.bodySize + 2, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{clockOf(hora)}</Text>
      </View>
      {!unica && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </Pressable>
  );
}

/** What the sheet over *Apartar* holds (`Hoja`'s `encima`). Mounted only while open: each opening starts from her hour. */
export function RuedasDeHora({ oferta, hora, onListo }: { oferta: Offer; hora: Date; onListo: (hora: Date) => void }) {
  // ⚠️ THE CLOCK STANDS STILL WHILE SHE TURNS: an hour leaving the wheel would move the rest under her finger. One that
  // passed meanwhile moves to the next when she is back (`horaVigente`).
  const [ahora] = useState(() => new Date());
  const [horas] = useState(() => {
    const suyas = horasDe(oferta, ahora);
    return suyas.length > 0 ? suyas : [hora];
  });
  const [enPunto] = useState(() => enPuntoDe(horas));
  const [p, setP] = useState<PosicionDeHora>(() => posicionDeHora(cercanaDe(hora, horas), enPunto));
  const queda = cercanaDe(momentoDeHora(p, enPunto), horas);
  const alQuedar = () => setP((q) => posicionDeHora(cercanaDe(momentoDeHora(q, enPunto), horas), enPunto));

  return (
    <>
      <Ruedas
        titulos={[
          { texto: ES.apartar.rueda.hora, ancho: 1 },
          { texto: ES.apartar.rueda.minutos, ancho: 1 },
        ]}
      >
        <Rueda
          etiqueta={ES.apartar.rueda.hora}
          opciones={enPunto.map((h) => ({ texto: String(h.getHours()) }))}
          indice={p.hora}
          onCambio={(i) => setP((q) => ({ ...q, hora: i }))}
          onReposo={alQuedar}
        />
        <Rueda
          etiqueta={ES.apartar.rueda.minutos}
          opciones={CUARTOS.map((m, i) => ({ texto: String(m).padStart(2, '0'), cabe: cabeElCuarto(p, i, enPunto, horas) }))}
          indice={p.cuarto}
          onCambio={(i) => setP((q) => ({ ...q, cuarto: i }))}
          onReposo={alQuedar}
        />
      </Ruedas>
      <View accessibilityLiveRegion="polite" style={{ gap: 4, alignItems: 'center' }}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '700', textAlign: 'center', color: PALETTE.tinta }}>
          {pasaTexto(queda, ahora)}
        </Text>
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, textAlign: 'center', color: PALETTE.tintaApagada }}>
          {ventanaTexto(oferta, ahora)}
        </Text>
      </View>
      <BotonLleno label={ES.apartar.rueda.listo} variante="principal" onPress={() => onListo(queda)} />
    </>
  );
}
