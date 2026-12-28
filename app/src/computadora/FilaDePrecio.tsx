// ============================================================================
// ONE PRODUCT'S ROW IN THE TABLE OF PRICES, and the row of headings over it: what it costs her, its
// price in a box, what is left, and what it sold this week.
//
// ⚠️ ENTER AND THE ARROWS WALK THE BOXES down the column, as in a spreadsheet; the price is whole in
// the selection, so typing replaces it. Memoised: a shop holds hundreds, and she types in one.
// ============================================================================

import { memo, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type { CatalogEntry } from '@/api/catalog';
import { parsePesos } from '@/api/catalogWrite';
import { enCaja } from '@/api/priceTable';
import { formatMXN } from '@/format/mxn';
import { alEntrar } from '@/lib/seleccionar';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { PALETTE } from '@/theme/palette';
import { Retrato } from '@/ui/Retrato';
import { Texto as Text } from '@/ui/Texto';

/** Each column's width, in the mode's own spaces; the product takes what is left. */
const ANCHO = { cuesta: 6.5, precio: 15, deja: 9, semana: 8 } as const;

function Celda({ de, children }: { de: 'cuesta' | 'deja' | 'semana'; children: ReactNode }) {
  const { scale } = useDensity();
  return <View style={{ width: scale.space * ANCHO[de], alignItems: 'flex-end' }}>{children}</View>;
}

export function CabezaDePrecios({ conSemana }: { conSemana: boolean }) {
  const { scale } = useDensity();
  const C = ES.tablaPrecios.columnas;
  const letra = { fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space, paddingHorizontal: scale.space, paddingVertical: scale.rowGap, borderBottomWidth: 1, borderBottomColor: PALETTE.linea }}>
      <Text style={{ flex: 1, ...letra }}>{C.producto}</Text>
      <Celda de="cuesta"><Text style={letra}>{C.cuesta}</Text></Celda>
      <Text style={{ width: scale.space * ANCHO.precio, ...letra }}>{C.precio}</Text>
      <Celda de="deja"><Text style={letra}>{C.deja}</Text></Celda>
      {conSemana ? <Celda de="semana"><Text style={letra}>{C.semana}</Text></Celda> : null}
    </View>
  );
}

export const FilaDePrecio = memo(function FilaDePrecio({
  entry,
  typed,
  ilegible,
  costo,
  vendido,
  conSemana,
  elegida,
  escribe,
  onEscribir,
  onAbrir,
  onMover,
  onCaja,
}: {
  entry: CatalogEntry;
  /** What she typed over its price, or nothing. */
  typed: string | undefined;
  ilegible: boolean;
  /** Its last cost and this week's sales, in centavos. */
  costo: number | null;
  vendido: number | null;
  conSemana: boolean;
  elegida: boolean;
  escribe: boolean;
  onEscribir: (entry: CatalogEntry, text: string) => void;
  onAbrir: (id: string) => void;
  onMover: (id: string, pasos: 1 | -1) => void;
  onCaja: (id: string, caja: TextInput | null) => void;
}) {
  const { scale } = useDensity();
  const [enfocada, setEnfocada] = useState(false);
  const unidad = ES.units[entry.priceUnit as keyof typeof ES.units] ?? entry.priceUnit;
  const nuevo = typed === undefined || typed === '' ? null : parsePesos(typed.replace(/,$/, ''));
  const precio = nuevo ?? entry.centavos;
  const cambia = nuevo !== null && nuevo !== entry.centavos;
  const deja = precio === null || costo === null ? null : precio - costo;
  const cifra = { fontSize: scale.bodySize, color: PALETTE.tinta, fontVariant: ['tabular-nums' as const] };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.space,
        minHeight: scale.rowHeight,
        paddingHorizontal: scale.space,
        paddingVertical: scale.rowGap / 2,
        backgroundColor: cambia ? PALETTE.atencionSuave : elegida ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={entry.name}
        onPress={() => onAbrir(entry.id)}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: scale.space }}
      >
        <Retrato name={entry.name} picture={entry.picture} small />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{entry.name}</Text>
          <Text numberOfLines={1} style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{entry.familyName}</Text>
        </View>
      </Pressable>
      <Celda de="cuesta">
        <Text style={{ ...cifra, color: PALETTE.tintaApagada }}>{costo === null ? ES.catalog.noPrice : formatMXN(costo)}</Text>
      </Celda>
      <View style={{ width: scale.space * ANCHO.precio, flexDirection: 'row', alignItems: 'center', gap: scale.rowGap }}>
        {escribe ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              width: scale.space * 10,
              minHeight: scale.tapTarget * 0.75,
              paddingHorizontal: scale.rowGap,
              borderRadius: ESQUINA.campo,
              borderWidth: enfocada ? 2 : 1,
              borderColor: ilegible ? PALETTE.error : cambia || enfocada ? PALETTE.accion : PALETTE.linea,
              backgroundColor: PALETTE.superficie,
            }}
          >
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>$</Text>
            <TextInput
              ref={(caja) => onCaja(entry.id, caja)}
              value={typed ?? (entry.centavos === null ? '' : enCaja(entry.centavos))}
              onChangeText={(text) => onEscribir(entry, text)}
              onSubmitEditing={() => onMover(entry.id, 1)}
              onKeyPress={(event) => {
                const { key } = event.nativeEvent;
                if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
                event.preventDefault();
                onMover(entry.id, key === 'ArrowDown' ? 1 : -1);
              }}
              onFocus={(event) => {
                setEnfocada(true);
                alEntrar(event);
              }}
              onBlur={() => {
                setEnfocada(false);
                // What a comma was read as is what the box says from here on.
                if (typed?.includes(',') && nuevo !== null) onEscribir(entry, enCaja(nuevo));
              }}
              inputMode="decimal"
              autoComplete="off"
              accessibilityLabel={ES.tablaPrecios.precioDe(entry.name)}
              style={{ flex: 1, width: '100%', outlineStyle: 'solid', outlineWidth: 0, paddingLeft: scale.rowGap / 2, ...cifra, fontWeight: '700' }}
            />
            <Text numberOfLines={1} style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{`/${unidad}`}</Text>
          </View>
        ) : (
          <Text style={{ ...cifra, fontWeight: '700' }}>{entry.price}</Text>
        )}
        {cambia && entry.centavos !== null ? (
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada, textDecorationLine: 'line-through' }}>{formatMXN(entry.centavos)}</Text>
        ) : null}
      </View>
      <Celda de="deja">
        <Text style={{ ...cifra, color: deja !== null && deja < 0 ? PALETTE.error : PALETTE.tinta }}>{deja === null ? ES.catalog.noPrice : formatMXN(deja)}</Text>
        {deja !== null && deja < 0 ? (
          <Text style={{ fontSize: scale.tabLabelSize, textAlign: 'right', color: PALETTE.error }}>{ES.tablaPrecios.porDebajo}</Text>
        ) : null}
      </Celda>
      {conSemana ? (
        <Celda de="semana">
          <Text style={{ ...cifra, color: vendido === null ? PALETTE.tintaApagada : PALETTE.tinta }}>{vendido === null ? ES.catalog.noPrice : formatMXN(vendido)}</Text>
        </Celda>
      ) : null}
    </View>
  );
});
