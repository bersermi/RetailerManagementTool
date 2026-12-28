// ============================================================================
// ONE PRODUCT'S ROW IN THE DELIVERY'S TABLE (card wera-mx/pendientes#67), and the row of headings over it:
// how much came, what each one cost, her price beside it and what the line adds to the note.
//
// ⚠️ ENTER GOES AS THE PAPER READS: how many, what each cost, the next product. The arrows walk one column.
// ⚠️ A CAJA'S CONTENT IS A BOX TOO, because the next one may bring another amount. Memoised, `FilaDePrecio`'s
// reason.
// ============================================================================

import { memo, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type { CatalogEntry, UnitFactors } from '@/api/catalog';
import { magnitudeNote, outsized, type Typical } from '@/api/magnitude';
import { marginOf } from '@/cart/buying';
import { cuantosDe, renglonDe, type Borrador, type CampoDeNota, type Renglon } from '@/cart/nota';
import { palabraDe, type Llegada } from '@/cart/paquete';
import { formatLastBought } from '@/format/date';
import { formatMXN } from '@/format/mxn';
import { alEntrar } from '@/lib/seleccionar';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { PALETTE } from '@/theme/palette';
import { Icono } from '@/ui/Icono';
import { Retrato } from '@/ui/Retrato';
import { Texto as Text } from '@/ui/Texto';

/** Each column's width, in the mode's own spaces; the product takes what is left. */
const ANCHO = { llegaron: 17.5, costo: 14, precio: 8, importe: 6.5 } as const;

const enUnidad = (code: string) => ES.units[code as keyof typeof ES.units] ?? code;

export function CabezaDeNota() {
  const { scale } = useDensity();
  const C = ES.nota.columnas;
  const letra = { fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ flexDirection: 'row', gap: scale.space, paddingHorizontal: scale.space, paddingVertical: scale.rowGap, borderBottomWidth: 1, borderBottomColor: PALETTE.linea }}>
      <Text style={{ flex: 1, ...letra }}>{C.producto}</Text>
      <Text style={{ width: scale.space * ANCHO.llegaron, ...letra }}>{C.llegaron}</Text>
      <Text style={{ width: scale.space * ANCHO.costo, ...letra }}>{C.costo}</Text>
      <Text style={{ width: scale.space * ANCHO.precio, textAlign: 'right', ...letra }}>{C.precio}</Text>
      <Text style={{ width: scale.space * ANCHO.importe, textAlign: 'right', ...letra }}>{C.importe}</Text>
    </View>
  );
}

function Caja({
  valor,
  ancho,
  nombre,
  falta = false,
  antes = null,
  despues = null,
  onTexto,
  onSalir,
  onTecla,
  onRef,
}: {
  valor: string;
  /** In the mode's own spaces. */
  ancho: number;
  nombre: string;
  falta?: boolean;
  antes?: ReactNode;
  despues?: ReactNode;
  onTexto: (texto: string) => void;
  onSalir: () => void;
  onTecla: (tecla: 'Enter' | 'ArrowDown' | 'ArrowUp') => void;
  onRef: (caja: TextInput | null) => void;
}) {
  const { scale } = useDensity();
  const [dentro, setDentro] = useState(false);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        width: scale.space * ancho,
        minHeight: scale.tapTarget * 0.75,
        paddingHorizontal: scale.rowGap,
        borderRadius: ESQUINA.campo,
        borderWidth: dentro ? 2 : 1,
        borderColor: dentro ? PALETTE.compra : falta ? PALETTE.atencion : PALETTE.linea,
        backgroundColor: PALETTE.superficie,
      }}
    >
      {antes}
      <TextInput
        ref={onRef}
        value={valor}
        onChangeText={onTexto}
        onSubmitEditing={() => onTecla('Enter')}
        blurOnSubmit={false}
        onKeyPress={(event) => {
          const { key } = event.nativeEvent;
          if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
          event.preventDefault();
          onTecla(key);
        }}
        onFocus={(event) => {
          setDentro(true);
          alEntrar(event);
        }}
        onBlur={() => {
          setDentro(false);
          onSalir();
        }}
        inputMode="decimal"
        autoComplete="off"
        accessibilityLabel={nombre}
        style={{
          flex: 1,
          width: '100%',
          outlineStyle: 'solid',
          outlineWidth: 0,
          fontSize: scale.bodySize,
          fontWeight: '700',
          fontVariant: ['tabular-nums'],
          color: PALETTE.tinta,
        }}
      />
      {despues}
    </View>
  );
}

/** What the cost box says under it: last time, and how far this one is from it. */
function bajoElCosto(r: Renglon, boughtAt: string | undefined, primera: boolean, unidad: string): { readonly texto: string; readonly fuerte: boolean } | null {
  const cambio = r.costoUno === null || r.anteriorUno === null ? 0 : r.costoUno - r.anteriorUno;
  const cada = r.borrador.modo === 'paquete' && r.porUnidad !== null ? ES.nota.a(formatMXN(r.porUnidad), unidad) : null;
  const que =
    cambio !== 0
      ? cambio > 0
        ? ES.nota.subio(formatMXN(cambio))
        : ES.nota.bajo(formatMXN(-cambio))
      : r.anteriorUno !== null
        ? formatLastBought(boughtAt)
        : primera
          ? ES.buy.tile.firstTime
          : null;
  if (que === null && cada === null) return null;
  return { texto: [que, cada].filter(Boolean).join(' · '), fuerte: cambio > 0 };
}

export const FilaDeNota = memo(function FilaDeNota({
  entry,
  base,
  stored,
  anterior,
  llegada,
  tecleado,
  factors,
  typical,
  boughtAt,
  primera,
  importe,
  conFoto,
  onCambio,
  onModo,
  onSalir,
  onMover,
  onQuitar,
  onCaja,
}: {
  entry: CatalogEntry;
  base: number;
  stored: string | undefined;
  anterior: string | null;
  llegada: Llegada | undefined;
  tecleado: Borrador | undefined;
  factors: UnitFactors;
  typical: Typical | undefined;
  boughtAt: string | undefined;
  /** This supplier never sold it to her, as far as she may read. */
  primera: boolean;
  /** The line's figure in the note, centavos. */
  importe: number | null;
  conFoto: boolean;
  onCambio: (entry: CatalogEntry, campo: CampoDeNota, texto: string) => void;
  onModo: (entry: CatalogEntry) => void;
  onSalir: (entry: CatalogEntry) => void;
  onMover: (id: string, campo: CampoDeNota, tecla: 'Enter' | 'ArrowDown' | 'ArrowUp') => void;
  onQuitar: (id: string) => void;
  onCaja: (id: string, campo: CampoDeNota, caja: TextInput | null) => void;
}) {
  const { scale } = useDensity();
  const r = renglonDe({ entry, base, stored, anterior, llegada, factors }, tecleado);
  const { pack } = r;
  const enCajas = r.borrador.modo === 'paquete' && pack !== null;
  const unidad = enUnidad(r.unidad);
  const enPrecio = enUnidad(entry.priceUnit);
  const puesta = base > 0;
  const falta = puesta && stored === undefined;
  const margen = marginOf(entry, r.perBase, factors);
  const pierde = typeof margen === 'number' && margen < 0;
  const raro = puesta ? magnitudeNote(outsized(typical, base, stored ?? null)) : '';
  const abajo = bajoElCosto(r, boughtAt, primera, enPrecio);
  const chico = { fontSize: scale.smallSize, color: PALETTE.tintaApagada } as const;
  const una = pack === null ? '' : ES.packs[pack.word].one;
  const caja = (campo: CampoDeNota) => ({
    onTexto: (texto: string) => onCambio(entry, campo, texto),
    onSalir: () => onSalir(entry),
    onTecla: (tecla: 'Enter' | 'ArrowDown' | 'ArrowUp') => onMover(entry.id, campo, tecla),
    onRef: (one: TextInput | null) => onCaja(entry.id, campo, one),
  });
  return (
    <View style={{ gap: scale.rowGap / 2, paddingHorizontal: scale.space, paddingVertical: scale.rowGap, backgroundColor: falta ? PALETTE.atencionSuave : puesta ? PALETTE.compraSuave : PALETTE.superficie }}>
      <View style={{ flexDirection: 'row', gap: scale.space }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: scale.space, minHeight: scale.tapTarget * 0.75 }}>
          {conFoto ? <Retrato name={entry.name} picture={entry.picture} small /> : null}
          <Text numberOfLines={2} style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{entry.name}</Text>
        </View>

        <View style={{ width: scale.space * ANCHO.llegaron, flexDirection: 'row', alignItems: 'center', gap: scale.rowGap, alignSelf: 'flex-start' }}>
          <Caja valor={r.borrador.cantidad} ancho={enCajas ? 4 : 6} nombre={ES.buy.pad.arrivedOf(entry.name)} {...caja('cantidad')} />
          {pack === null ? (
            <Text style={chico}>{unidad}</Text>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ES.nota.cambiar(enCajas ? unidad : una)}
              onPress={() => onModo(entry)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: scale.rowGap / 4, minHeight: scale.tapTarget * 0.75 }}
            >
              <Text numberOfLines={1} style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.compra }}>{enCajas ? palabraDe(pack.word, cuantosDe(r)) : unidad}</Text>
              <Icono name="repeat" size={scale.smallSize} color={PALETTE.compra} />
            </Pressable>
          )}
          {enCajas ? (
            <>
              <Text style={chico}>{ES.nota.de}</Text>
              <Caja valor={r.borrador.trae} ancho={3.75} nombre={ES.buy.pad.holdsOf(una, entry.name)} {...caja('trae')} />
              <Text style={chico}>{unidad}</Text>
            </>
          ) : null}
        </View>

        <View style={{ width: scale.space * ANCHO.costo, gap: scale.rowGap / 4 }}>
          <Caja
            valor={r.costo}
            ancho={ANCHO.costo}
            nombre={ES.buy.pad.costOf(entry.name)}
            falta={falta}
            antes={<Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada, marginRight: scale.rowGap / 2 }}>$</Text>}
            despues={<Text numberOfLines={1} style={chico}>{ES.sell.per(enCajas ? una : enPrecio)}</Text>}
            {...caja('costo')}
          />
          {falta ? (
            <Text style={{ ...chico, fontWeight: '700', color: PALETTE.atencion }}>{ES.buy.costMissing}</Text>
          ) : abajo === null ? null : (
            <Text style={{ ...chico, fontWeight: abajo.fuerte ? '700' : '400', color: abajo.fuerte ? PALETTE.error : PALETTE.tintaApagada }}>{abajo.texto}</Text>
          )}
        </View>

        <View style={{ width: scale.space * ANCHO.precio, alignItems: 'flex-end', gap: scale.rowGap / 4 }}>
          <View style={{ minHeight: scale.tapTarget * 0.75, justifyContent: 'center' }}>
            <Text style={{ textAlign: 'right', fontSize: scale.bodySize, fontWeight: '600', color: entry.centavos === null ? PALETTE.tintaApagada : pierde ? PALETTE.error : PALETTE.accion }}>
              {entry.centavos === null ? ES.buy.noSalePrice : `${formatMXN(entry.centavos)} / ${enPrecio}`}
            </Text>
          </View>
          {pierde ? <Text style={{ fontSize: scale.tabLabelSize, textAlign: 'right', color: PALETTE.error }}>{ES.buy.belowCost}</Text> : null}
        </View>

        <View style={{ width: scale.space * ANCHO.importe, alignItems: 'flex-end' }}>
          {puesta ? (
            <>
              <View style={{ minHeight: scale.tapTarget * 0.75, justifyContent: 'center' }}>
                <Text style={{ fontSize: scale.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>
                  {importe === null ? ES.catalog.noPrice : formatMXN(importe)}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={ES.nota.quitar(entry.name)} onPress={() => onQuitar(entry.id)}>
                <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.error }}>{ES.counter.cart.remove}</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
      {raro === '' ? null : <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.atencion }}>{raro}</Text>}
    </View>
  );
});
