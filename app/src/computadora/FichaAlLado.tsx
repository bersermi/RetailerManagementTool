// ============================================================================
// ONE PRODUCT BESIDE THE TABLE: the figures its own page has (`ficha/[id].tsx`), from the same reads
// and the same arithmetic (`@/api/productPage`), and the line of what it sold for and cost.
// ============================================================================

import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import type { CatalogEntry } from '@/api/catalog';
import { useCatalog, useCosts, usePrices, useSales } from '@/api/hooks';
import { SIDES, plottedPrices } from '@/api/prices';
import { boughtWhen, costNoneLine, lastCostOf, perHundred, weekNoneLine, weekOfProduct } from '@/api/productPage';
import { marginOf } from '@/cart/buying';
import { formatMXN } from '@/format/mxn';
import { useOnline } from '@/offline/useOnline';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, serieColour } from '@/theme/palette';
import { FICHA_ANCHO } from '@/theme/ventana';
import { BotonLleno } from '@/ui/BotonLleno';
import { Grafica } from '@/ui/Grafica';
import { Retrato } from '@/ui/Retrato';
import { Texto as Text } from '@/ui/Texto';

export function FichaAlLado({ entry, escribe, onLetrero }: { entry: CatalogEntry; escribe: boolean; onLetrero: () => void }) {
  const { scale } = useDensity();
  const online = useOnline();
  const costs = useCosts(entry.id);
  const prices = usePrices(entry.id);
  const { sales, today, factors } = useSales();
  const { entries } = useCatalog();
  const P = ES.products.page;
  const unidad = ES.units[entry.priceUnit as keyof typeof ES.units] ?? entry.priceUnit;
  const ultimo = lastCostOf(costs);
  const margen = ultimo === null ? null : marginOf(entry, ultimo.perBase, factors);
  const semana = weekOfProduct(sales.days, entry.id, today, entries, factors);
  const deCada = typeof margen === 'number' && entry.centavos !== null ? perHundred(margen, entry.centavos) : null;
  const puntos = plottedPrices(prices);
  return (
    <ScrollView
      style={{ width: FICHA_ANCHO, flexGrow: 0, flexShrink: 0, backgroundColor: PALETTE.superficie }}
      contentContainerStyle={{ padding: scale.space, gap: scale.space }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
        <Retrato name={entry.name} picture={entry.picture} />
        <View style={{ flex: 1 }}>
          <Text style={{ ...letraEncabezado(scale), color: PALETTE.tinta }}>{entry.name}</Text>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{P.sub(entry.familyName, unidad)}</Text>
        </View>
      </View>
      <Text style={{ fontSize: scale.moneySize, fontWeight: '700', color: PALETTE.tinta }}>
        {entry.centavos === null ? P.noPrice : P.perUnit(formatMXN(entry.centavos), unidad)}
      </Text>

      <Dato titulo={P.costTitle}>
        {ultimo === null ? costNoneLine(costs.state, online) : ultimo.centavos === null ? '' : `${formatMXN(ultimo.centavos)} · ${boughtWhen(ultimo.day, today)}`}
      </Dato>
      {typeof margen === 'number' ? (
        <Dato titulo={margen < 0 ? P.loseTitle : P.earnTitle} tinta={margen < 0 ? PALETTE.error : PALETTE.accion}>
          {deCada === null || margen < 0 ? formatMXN(Math.abs(margen)) : `${formatMXN(margen)} · ${P.perHundred(deCada)}`}
        </Dato>
      ) : null}
      <Dato titulo={P.weekTitle}>
        {semana.quantity === null ? weekNoneLine(sales.state, online) : P.week(semana.quantity, formatMXN(semana.centavos))}
      </Dato>
      {ultimo === null || ultimo.provider === '' ? null : <Dato titulo={ES.tablaPrecios.teLoTrae}>{ultimo.provider}</Dato>}

      {prices.state === 'shown' ? (
        <View style={{ gap: scale.rowGap / 2 }}>
          <Grafica
            lines={SIDES.map((side, i) => ({ key: side, dots: puntos[side], colour: serieColour(i) }))}
            highLabel={prices.highLabel}
            lowLabel={prices.lowLabel}
          />
          <View style={{ flexDirection: 'row', gap: scale.space }}>
            {SIDES.map((side, i) => (
              <Text key={side} style={{ fontSize: scale.smallSize, fontWeight: '700', color: serieColour(i) }}>{ES.prices.side[side]}</Text>
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ gap: scale.rowGap }}>
        {entry.centavos === null ? null : <BotonLleno label={ES.letreros.suLetrero} icon="printer-outline" variante="discreto" onPress={onLetrero} />}
        {escribe && !entry.prebuilt ? (
          <BotonLleno label={P.edit} variante="discreto" onPress={() => router.push({ pathname: '/producto/[id]', params: { id: entry.id } })} />
        ) : null}
        <BotonLleno label={ES.tablaPrecios.verFicha} variante="discreto" onPress={() => router.push({ pathname: '/ficha/[id]', params: { id: entry.id } })} />
      </View>
    </ScrollView>
  );
}

function Dato({ titulo, tinta = PALETTE.tinta, children }: { titulo: string; tinta?: string; children: ReactNode }) {
  const { scale } = useDensity();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: scale.space }}>
      <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{titulo}</Text>
      <Text style={{ flexShrink: 1, textAlign: 'right', fontSize: scale.smallSize, fontWeight: '700', color: tinta }}>{children}</Text>
    </View>
  );
}
