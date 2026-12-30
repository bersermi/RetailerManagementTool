import { Pressable, View } from 'react-native';

import { deQuien, detalleDe, esOtroDia, hechas, porHacer, relojTexto, type EnPantalla, type LineaDeComanda } from '@/lib/comandas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE ORDER ON THE KITCHEN'S SCREEN. Card 210 of the board. Read from two steps away and touched with a busy hand:
// the whole line is its button, and *Listo* is as wide as the card.
// ⚠️ THE COLOUR IS NEVER ALONE: beside it is how long it has waited, and a clock when it is late.
// ⚠️ WHAT WAS CANCELLED IS STRUCK THROUGH AND SAYS SO in words.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const FONDO = { bien: PALETTE.accion, pronto: PALETTE.marca, tarde: PALETTE.error } as const;

export function TarjetaDeComanda({ en, onMarcar }: { en: EnPantalla; onMarcar: ((lineas: readonly string[], hecho: boolean) => void) | null }) {
  const t = ES.comandas;
  const { comanda, lineas, reloj, cancelada } = en;
  const grande = useLetraGrande();
  const quien = deQuien(comanda);
  const faltan = porHacer(lineas);
  const terminada = faltan.length === 0;
  const ahora = new Date();
  const tiempo = relojTexto(comanda, reloj, ahora);
  const otroDia = esOtroDia(comanda, ahora);
  const aSuHora = comanda.paraLas !== null && comanda.paraLas.getTime() === reloj.limite.getTime();
  const cuando = aSuHora ? (otroDia ? t.paraElDia(tiempo) : t.paraLas(tiempo)) : reloj.minutos < 1 ? t.acaba : t.lleva(tiempo);
  const blanco = PALETTE.sobreAccion;
  return (
    <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie, overflow: 'hidden' }}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={[quien, comanda.folio, cancelada ? t.cancelada : terminada ? t.listo : `${cuando}. ${t.prisa[reloj.prisa]}`].filter((x) => x !== '').join('. ')}
        style={{
          flexDirection: grande ? 'column' : 'row',
          alignItems: grande ? 'flex-start' : 'center',
          gap: grande ? 0 : SIZE.rowGap,
          paddingHorizontal: SIZE.space,
          paddingVertical: SIZE.rowGap,
          backgroundColor: cancelada || terminada ? PALETTE.tintaApagada : FONDO[reloj.prisa],
        }}
      >
        <View style={{ flex: grande ? undefined : 1 }}>
          <Text style={{ ...letraEncabezado(SIZE), color: blanco }}>{quien}</Text>
          {comanda.folio !== '' && <Text style={{ fontSize: SIZE.smallSize, color: blanco }}>{`#${comanda.folio}`}</Text>}
        </View>
        {cancelada ? (
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: blanco }}>{t.cancelada}</Text>
        ) : (
          !terminada && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap / 2 }}>
              {(aSuHora || reloj.prisa === 'tarde') && <Icono name="clock-outline" size={20} color={blanco} />}
              <Text style={{ fontSize: otroDia ? SIZE.bodySize : SIZE.titleSize, fontWeight: '700', color: blanco, fontVariant: ['tabular-nums'] }}>{tiempo}</Text>
            </View>
          )
        )}
      </View>
      {(comanda.nota !== null || (cancelada && comanda.porque !== null)) && (
        <Text style={{ paddingHorizontal: SIZE.space, paddingTop: SIZE.rowGap, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.marca }}>
          {cancelada ? t.yaNo(comanda.porque) : t.nota(comanda.nota as string)}
        </Text>
      )}
      <View>
        {lineas.map((l, i) => (
          <Linea key={l.id} linea={l} tachada={cancelada || l.canceladaEn !== null} porque={cancelada ? undefined : l.porque} primera={i === 0} onPress={onMarcar === null || cancelada || l.canceladaEn !== null ? null : () => onMarcar([l.id], l.hechaEn === null)} />
        ))}
      </View>
      {onMarcar !== null && !cancelada && (
        <View style={{ padding: SIZE.space }}>
          {terminada ? (
            <BotonLleno variante="discreto" label={t.regresar} onPress={() => onMarcar(hechas(lineas).map((l) => l.id), false)} />
          ) : (
            <BotonLleno variante="principal" icon="check" label={t.listo} onPress={() => onMarcar(faltan.map((l) => l.id), true)} />
          )}
        </View>
      )}
    </View>
  );
}

function Linea({ linea, tachada, porque, primera, onPress }: { linea: LineaDeComanda; tachada: boolean; porque: string | null | undefined; primera: boolean; onPress: (() => void) | null }) {
  const t = ES.comandas;
  const hecha = linea.hechaEn !== null && !tachada;
  const detalle = detalleDe(linea);
  // ⚠️ Struck through is only what no longer goes; what is made is its check, and paler.
  const raya = tachada ? ('line-through' as const) : ('none' as const);
  const dice = [`${linea.cantidad} ${linea.nombre}`, detalle, linea.nota === null ? null : t.nota(linea.nota), tachada ? t.yaNo(porque ?? null) : null].filter((x) => x !== null).join('. ');
  return (
    <Pressable
      accessibilityRole={onPress === null ? 'text' : 'checkbox'}
      accessibilityLabel={dice}
      accessibilityState={onPress === null ? undefined : { checked: hecha }}
      aria-checked={onPress === null ? undefined : hecha}
      disabled={onPress === null}
      onPress={onPress ?? undefined}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + SIZE.rowGap,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: SIZE.rowGap,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.space,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: PALETTE.linea,
        backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      {tachada ? (
        <Icono name="close" size={SIZE.iconSize} color={PALETTE.error} />
      ) : (
        <Icono name={hecha ? 'checkbox-marked' : 'checkbox-blank-outline'} size={SIZE.iconSize} color={hecha ? PALETTE.accion : PALETTE.tintaApagada} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize + 2, lineHeight: 24, fontWeight: '700', color: tachada || hecha ? PALETTE.tintaApagada : PALETTE.tinta, textDecorationLine: raya }}>
          {`${linea.cantidad} ${linea.nombre}`}
        </Text>
        {detalle !== null && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: tachada || hecha ? PALETTE.tintaApagada : PALETTE.tinta, textDecorationLine: raya }}>{detalle}</Text>}
        {linea.nota !== null && !tachada && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '700', color: hecha ? PALETTE.tintaApagada : PALETTE.marca }}>{linea.nota}</Text>}
        {tachada && porque !== undefined && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.error }}>{t.yaNo(porque)}</Text>}
      </View>
    </Pressable>
  );
}
