import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import { RENGLONES_EN_LA_TARJETA, faltaTexto, fraccionDe, hastaTexto, ultimaTexto, type Dia } from '@/lib/hoy';
import { ES } from '@/strings';
import { letraEncabezado, letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { ESQUINA } from '@/theme/density';
import { Boleto } from '@/ui/Mostrador';
import { Text } from '@/ui/Texto';

// ============================================================================
// *HOY*'S FIRST ZONE — THE DAY AT A GLANCE (the family-shell page's green card, round
// 6). Plan task `10.5-v-c-i`. With something on offer: *Hoy en Itacate* and until when,
// how many plates in all, the time left as a bar, each dish on a line — *4 en oferta*
// or *Terminada* — and *Faltan 1 h 40 min*; since `10.5b-iv-a`, once her reservations are
// read, *Quedan 4 de 8*, *quedan 2 de 5* and *Faltan 1 h 40 min · 1 entregado*. With nothing: *Hoy todavía no has
// publicado* and when she last did; once today's is over, *Por hoy ya se terminó*.
//
// ⚠️ THE WHOLE CARD IS ONE DOOR, TO *TUS OFERTAS* — nothing on it is edited in place
// (his direction: *"for them to easily reach the main actions"*); correcting a count is
// one tap further, in *Tus ofertas* (the page's argument against, told to him).
// ⚠️ `10.9d-ii` (G22): *TE SIGUEN 38 VECINOS* — how many neighbours follow her kitchen, never who —
// a line of the card, on offer or not, from the first follower (`teSiguen`, `null` while unread or
// with no signal: then no line, never a 0 that is not one). Her helpers see it too.
// ⚠️ `11.8-i`: ON OFFER, THE CARD IS A TICKET IN HER GREEN — the body, the band where it tears, and
// the stub holding *Te siguen* and the door (`@/ui/Mostrador`'s `Boleto`; the design system's *Boleto*).
// ⚠️ STATE FIRST, then the door's word (ADR-035 §2.8). What it says is `@/lib/hoy`'s,
// pinned by `test/hoy.test.ts`; the bar's length is drawn, never animated — it is
// shorter each time the clock is read again (`useAhora`), with no movement of its own.
// ============================================================================

export function DiaDeHoy({
  dia,
  ahora,
  teSiguen = null,
  onPress,
}: {
  dia: Dia;
  ahora: Date;
  /** How many neighbours follow her kitchen (`kitchen_followers`), or `null` while it is not known. */
  teSiguen?: number | null;
  onPress: () => void;
}) {
  const letraGrande = useLetraGrande();
  const siguen = teSiguen !== null && teSiguen > 0 ? ES.hoy.vecinos(teSiguen) : null;
  if (dia.kind !== 'oferta') {
    const [titulo, detalle] =
      dia.kind === 'terminado' ? [ES.hoy.terminado, ES.hoy.terminadoDetalle] : [ES.hoy.nada, ultimaTexto(dia.ultima, ahora)];
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={oraciones(titulo, detalle, ...(siguen === null ? [] : [`${ES.hoy.teSiguen(teSiguen ?? 0)} ${siguen}`]), ES.hoy.verOfertas)}
        onPress={onPress}
        style={({ pressed }) => ({
          // ⚠️ With very large letters the door goes under its words: beside them it left one letter a line.
          flexDirection: letraGrande ? 'column' : 'row',
          alignItems: letraGrande ? 'stretch' : 'center',
          gap: letraGrande ? SIZE.rowGap : SIZE.space,
          padding: SIZE.space * 1.25,
          borderRadius: ESQUINA.hoja,
          backgroundColor: pressed ? PALETTE.fondo : PALETTE.superficie,
        })}
      >
        <View style={{ flex: letraGrande ? undefined : 1, gap: 2 }}>
          <Text style={{ fontSize: SIZE.bodySize + 1, fontWeight: '700', color: PALETTE.tinta }}>{titulo}</Text>
          <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{detalle}</Text>
          {siguen !== null && (
            <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
              {`${ES.hoy.teSiguen(teSiguen ?? 0)} `}
              <Text style={{ fontWeight: '700', color: PALETTE.tinta }}>{siguen}</Text>
            </Text>
          )}
        </View>
        <Puerta color={PALETTE.accion} />
      </Pressable>
    );
  }

  const quedan = dia.renglones.length - RENGLONES_EN_LA_TARJETA;
  const fraccion = fraccionDe(dia.desde, dia.hasta, ahora);
  // ⚠️ `10.5b-iv-a`: once her reservations are read, what is LEFT of what she offers.
  const grande = dia.de === null ? ES.hoy.porciones(dia.total) : ES.hoy.quedan(dia.total, dia.de);
  const hasta = hastaTexto(dia.hasta, ahora);
  const sinEntregados = faltaTexto(dia.desde, dia.hasta, ahora);
  const falta = dia.entregados === null || dia.entregados === 0 ? sinEntregados : ES.hoy.yEntregados(sinEntregados, dia.entregados);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={oraciones(
        `${ES.hoy.enItacate}, ${hasta}`,
        grande,
        ...(siguen === null ? [] : [`${ES.hoy.teSiguen(teSiguen ?? 0)} ${siguen}`]),
        falta,
        ES.hoy.verOfertas,
      )}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      {/* ⚠️ `11.8-i`: A TICKET IN HER GREEN (`@/ui/Mostrador`'s `Boleto`, as `11.5-ii` showed it) — the day's
          number and its dishes on the body, the band where it tears, and the stub holding *Te siguen* and the door. */}
      <Boleto
        color={PALETTE.accion}
        raya={PALETTE.barraSobreAccion}
        cuerpo={
          <View style={{ gap: SIZE.rowGap + 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: SIZE.rowGap }}>
              <Text style={{ ...letraEncabezado(SIZE), color: PALETTE.sobreAccionApagada }}>
                {ES.hoy.enItacate}
              </Text>
              <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.sobreAccionApagada }}>{hasta}</Text>
            </View>
            <Text style={{ ...letraNumero(SIZE), color: PALETTE.sobreAccion }} maxFontSizeMultiplier={TITULO_HASTA}>{grande}</Text>
            <View style={{ height: 6, borderRadius: ESQUINA.marca, overflow: 'hidden', backgroundColor: PALETTE.barraSobreAccion }}>
              <View style={{ width: `${Math.round(fraccion * 100)}%`, height: 6, borderRadius: ESQUINA.marca, backgroundColor: PALETTE.sobreAccion }} />
            </View>
            <View style={{ gap: 4 }}>
              {dia.renglones.slice(0, RENGLONES_EN_LA_TARJETA).map((renglon) => (
                <View key={renglon.key} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: SIZE.space }}>
                  <Text numberOfLines={1} style={{ flex: 1, fontSize: SIZE.bodySize - 1, color: PALETTE.sobreAccion }}>
                    {renglon.nombre}
                  </Text>
                  <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: renglon.terminada ? PALETTE.sobreAccionApagada : PALETTE.sobreAccion }}>
                    {renglon.terminada
                      ? ES.hoy.terminada
                      : renglon.de === null
                        ? ES.hoy.enOferta(renglon.cuantos)
                        : ES.hoy.quedanRenglon(renglon.cuantos, renglon.de)}
                  </Text>
                </View>
              ))}
              {quedan > 0 && (
                <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.sobreAccionApagada }}>{ES.hoy.masRenglones(quedan)}</Text>
              )}
              <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.sobreAccionApagada }}>{falta}</Text>
            </View>
          </View>
        }
        talon={
          <View style={{ flexDirection: letraGrande ? 'column' : 'row', justifyContent: 'space-between', alignItems: letraGrande ? 'stretch' : 'center', gap: SIZE.rowGap }}>
            <View style={{ flex: letraGrande ? undefined : 1 }}>
              {siguen !== null && (
                <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.sobreAccion }}>
                  {`${ES.hoy.teSiguen(teSiguen ?? 0)} `}
                  <Text style={{ fontWeight: '700' }}>{siguen}</Text>
                </Text>
              )}
            </View>
            <Puerta color={PALETTE.sobreAccion} />
          </View>
        }
      />
    </Pressable>
  );
}

/**
 * ⚠️ `10.9a-iii`: UNTIL HER FIRST OFFER THE DAY'S CARD IS THE INVITATION (the owner's nudges, ruled
 * 2026-11-17; his words): *¿Tienes alguna oferta? Publícala y tus vecinos la verán.* — dashed in the
 * green, opening *Publicar*. Never a counter, never again after her first offer (`@/lib/empujones`'
 * `invitacion`): it takes the place of *Hoy todavía no has publicado*, so it takes no space of its own.
 */
export function Invitacion({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={oraciones(ES.invitacion.titulo, ES.invitacion.texto)}
      onPress={onPress}
      style={({ pressed }) => ({
        gap: 4,
        padding: SIZE.space * 1.25,
        borderRadius: ESQUINA.hoja,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: PALETTE.accion,
        backgroundColor: pressed ? PALETTE.superficie : PALETTE.accionSuave,
      })}
    >
      <Text style={{ fontSize: SIZE.bodySize + 2, fontWeight: '800', color: PALETTE.tinta }}>{ES.invitacion.titulo}</Text>
      <Text style={{ fontSize: SIZE.bodySize - 1, lineHeight: 21, color: PALETTE.tinta }}>{ES.invitacion.texto}</Text>
    </Pressable>
  );
}

/** What a screen reader says: each part a sentence, its period added only when it has none. */
function oraciones(...partes: string[]): string {
  return partes.map((parte) => (/[.!?]$/.test(parte) ? parte : `${parte}.`)).join(' ');
}

/** *Tus ofertas ›* — the card's door, in its word. */
function Puerta({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color }}>{ES.hoy.verOfertas}</Text>
      <Icono name="chevron-right" size={18} color={color} />
    </View>
  );
}
