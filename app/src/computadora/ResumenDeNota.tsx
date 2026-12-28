// ============================================================================
// THE NOTE'S SUM, at the right of Comprar's table: who delivers and when they last did, the figure to compare
// with the paper's, and the button that records it. Once recorded, what costs more than last time.
// ============================================================================

import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import type { Provider } from '@/api/providers';
import type { Subio } from '@/cart/nota';
import { formatLastBoughtShort } from '@/format/date';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { CierreCarrito } from '@/ui/CierreCarrito';
import { Texto as Text } from '@/ui/Texto';

/** The note just recorded. */
export interface Registrada {
  readonly centavos: number;
  readonly cuantos: number;
  readonly subieron: readonly Subio[];
}

export function ResumenDeNota({
  provider,
  ultima,
  centavos,
  cuantos,
  perdidos,
  missing,
  canBuy,
  registrada,
  confirmando,
  onIgual,
  onQuitar,
  onPedir,
  onRegresar,
  onRegistrar,
  onVaciar,
}: {
  provider: Provider | null;
  /** When this supplier last delivered. */
  ultima: string | null;
  centavos: number;
  cuantos: number;
  /** On the note, and no longer in her catalog: the table has no row for them. */
  perdidos: readonly string[];
  missing: number;
  canBuy: boolean;
  registrada: Registrada | null;
  confirmando: boolean;
  /** `null` when there is no last time, or the note is already begun. */
  onIgual: (() => void) | null;
  onQuitar: (id: string) => void;
  onPedir: () => void;
  onRegresar: () => void;
  onRegistrar: () => void;
  onVaciar: () => void;
}) {
  const { scale } = useDensity();
  const chico = { fontSize: scale.smallSize, color: PALETTE.tintaApagada } as const;
  const suma = (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: scale.rowGap }}>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{registrada === null ? ES.nota.suma : ES.buy.recorded}</Text>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: scale.moneySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>
        {formatMXN(registrada?.centavos ?? centavos)}
      </Text>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ gap: scale.space }} keyboardShouldPersistTaps="handled">
      {provider === null ? null : (
        <View style={{ gap: scale.rowGap / 4, padding: scale.space, borderRadius: ESQUINA.boton, backgroundColor: PALETTE.compra }}>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.superficie }}>{ES.buy.supplier.label}</Text>
          <Text numberOfLines={2} style={{ ...letraTitulo(scale), color: PALETTE.superficie }}>{provider.name}</Text>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.superficie }}>
            {provider.isGeneric ? ES.buy.genericHint : ultima === null ? ES.nota.primera : ES.nota.ultima(formatLastBoughtShort(ultima))}
          </Text>
        </View>
      )}
      {registrada !== null ? (
        <>
          {suma}
          <Text style={chico}>{ES.counter.lines(registrada.cuantos)}</Text>
          {registrada.subieron.length === 0 ? null : (
            <View style={{ gap: scale.rowGap / 2 }}>
              <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.nota.subieron}</Text>
              <Text style={chico}>{ES.nota.revisar}</Text>
              {registrada.subieron.map(({ entry, antes, ahora }) => (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/productos', params: { nuevo: entry.id } })}
                  style={{ paddingVertical: scale.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea }}
                >
                  <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.compra }}>{entry.name}</Text>
                  <Text style={chico}>{ES.nota.deA(formatMXN(antes), formatMXN(ahora), ES.units[entry.priceUnit as keyof typeof ES.units] ?? entry.priceUnit)}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          {onIgual === null ? null : <BotonLleno label={ES.nota.igual} icon="repeat" variante="discreto" onPress={onIgual} />}
          {suma}
          {cuantos === 0 ? null : <Text style={chico}>{`${ES.counter.lines(cuantos)}. ${ES.nota.comparala}`}</Text>}
          {perdidos.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: scale.rowGap }}>
              <Text style={{ flex: 1, ...chico }}>{`${ES.counter.cart.goneName}. ${ES.counter.cart.gone}`}</Text>
              <Pressable accessibilityRole="button" onPress={() => onQuitar(id)}>
                <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.error }}>{ES.counter.cart.remove}</Text>
              </Pressable>
            </View>
          ))}
          {cuantos === 0 ? null : (
            <CierreCarrito
              onEmpty={onVaciar}
              word={ES.buy.slide.word}
              label={ES.buy.slide.labelInCart}
              onCommit={onRegistrar}
              canCommit={canBuy}
              cobro={{ abierto: confirmando, onAbrir: onPedir, onRegresar, confirmar: ES.nota.confirmar }}
              blocked={
                missing === 0 ? null : (
                  <Pressable accessibilityRole="button" onPress={onPedir} style={{ flex: 1, minHeight: scale.tapTarget, justifyContent: 'center' }}>
                    <Text style={{ textAlign: 'right', fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.atencion }}>{ES.buy.blocked(missing)}</Text>
                  </Pressable>
                )
              }
            />
          )}
        </>
      )}
    </ScrollView>
  );
}
