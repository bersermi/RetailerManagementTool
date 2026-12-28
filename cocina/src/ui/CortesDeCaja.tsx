import { useState } from 'react';
import { ActivityIndicator, Pressable, useWindowDimensions, View, type TextStyle } from 'react-native';

import type { Caja } from '@/api/caja';
import { useHojaDeCaja } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { cierreDe, diferenciaTexto } from '@/lib/caja';
import { fecha } from '@/lib/pedidos';
import type { Renglon } from '@/lib/ticket';
import { momentOf } from '@/lib/ventana';
import { conSigno, corteDe, cruzoDeDia, restoDelCorte, type LineaDeCorte } from '@/lib/ventas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { cabeLaTabla } from '@/theme/ventanaAncha';
import { EsDeDos } from '@/ui/CajasJuntas';
import { CompartirImagen } from '@/ui/CompartirImagen';
import { useNombreDeSucursal } from '@/ui/DeCualSucursal';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE TILLS CLOSED, in *Ventas y cortes*: on a phone a card each, which opens (`Corte`); in a wide window a table (`TablaDeCortes`)
// and, beside it, the whole sheet of the one she chose (`CorteAlLado`), the same that is sent as a picture (`corteDe`).
// ⚠️ What there should have been is told only to who may see it: where the database kept it, it is a dash and never a zero.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const COLUMNA = 104;
const nombreDe = (caja: Caja): string | null => (caja.nombre === ES.caja.titulo ? null : caja.nombre);

export function TablaDeCortes({ kitchenId, cajas, elegida, ahora, onElegir }: { kitchenId: string | null; cajas: readonly Caja[]; elegida: string | null; ahora: Date; onElegir: (id: string) => void }) {
  const sucursal = useNombreDeSucursal(kitchenId);
  const todas = cabeLaTabla(useWindowDimensions().width);
  const fila = { flexDirection: 'row', alignItems: 'center', gap: SIZE.space, paddingHorizontal: SIZE.space, minHeight: SIZE.tapTarget } as const;
  const cabeza = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const cifra: TextStyle = { width: COLUMNA, textAlign: 'right', fontSize: SIZE.bodySize - 1, fontVariant: ['tabular-nums'], color: PALETTE.tinta };
  return (
    <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <View style={fila}>
        <Text style={{ ...cabeza, flex: 1 }}>{ES.ventas.seCerro}</Text>
        {todas && <Text style={{ ...cabeza, width: COLUMNA, textAlign: 'right' }}>{ES.ventas.debia}</Text>}
        {todas && <Text style={{ ...cabeza, width: COLUMNA, textAlign: 'right' }}>{ES.ventas.contado}</Text>}
        <Text style={{ ...cabeza, width: COLUMNA, textAlign: 'right' }}>{ES.ventas.diferenciaTitulo}</Text>
      </View>
      {cajas.map((c) => {
        const cierre = cierreDe(c);
        if (cierre === null) return null;
        const cuando = momentOf(cierre.en, ahora);
        const quien = [sucursal(c.lugar), nombreDe(c), cierre.quien].filter((x) => x !== null).join(' · ');
        const dice = diferenciaTexto(cierre);
        const debia = cierre.debia === null ? null : conSigno(cierre.debia);
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityLabel={[cuando, quien, dice, debia === null ? null : `${ES.ventas.debia} ${debia}`, ES.caja.contaste(formatMXN(cierre.contado))].filter((x) => x !== null && x !== '').join('. ')}
            accessibilityState={{ selected: c.id === elegida }}
            onPress={() => onElegir(c.id)}
            style={{ ...fila, paddingVertical: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea, backgroundColor: c.id === elegida ? PALETTE.accionSuave : PALETTE.superficie }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{cuando}</Text>
              {quien !== '' && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{quien}</Text>}
            </View>
            {todas && <Text style={cifra}>{debia ?? '—'}</Text>}
            {todas && <Text style={cifra}>{formatMXN(cierre.contado)}</Text>}
            <Text style={{ ...cifra, fontWeight: '700', color: cierre.diferencia === 0 ? PALETTE.accion : cierre.diferencia === null ? PALETTE.tinta : PALETTE.marca }}>{dice ?? '—'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The chosen one, whole. ⚠️ Its caller gives it the till's id as `key`. */
export function CorteAlLado({ kitchenId, caja, cocina, ahora }: { kitchenId: string | null; caja: Caja; cocina: string; ahora: Date }) {
  const lectura = useHojaDeCaja(kitchenId, caja.id, { activa: true });
  const sucursal = useNombreDeSucursal(kitchenId)(caja.lugar);
  const cierre = cierreDe(caja);
  if (cierre === null) return null;
  const texto = { fontSize: SIZE.bodySize - 1, lineHeight: 20, color: PALETTE.tinta } as const;
  const leida = lectura.data;
  const resto = leida === undefined ? null : restoDelCorte(leida);
  const hoja = leida === undefined ? null : corteDe(cocina, caja, leida, sucursal);
  const dosDias = cruzoDeDia(caja);
  return (
    <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.ventas.corte}
      </Text>
      {/* Its first two lines are the kitchen's name and *Corte de caja*: she is in both. */}
      {hoja !== null && hoja.slice(2).map((r, i) => <EnHoja key={i} renglon={r} />)}
      {hoja === null && (
        <>
          <Text style={texto}>{[sucursal, nombreDe(caja), momentOf(cierre.en, ahora), cierre.quien].filter((x) => x !== null).join(' · ')}</Text>
          <Text style={{ ...texto, fontWeight: '700' }}>{ES.caja.contaste(formatMXN(cierre.contado))}</Text>
          {cierre.nota !== null && <Text style={texto}>{`«${cierre.nota}»`}</Text>}
          {resto !== null && (
            <>
              <Lineas titulo={ES.ventas.ademas} lineas={resto.otras} />
              {resto.nota !== null && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{resto.nota}</Text>}
              <Lineas titulo={ES.ventas.quienConPropinas} lineas={resto.personas} />
            </>
          )}
        </>
      )}
      <EsDeDos kitchenId={kitchenId} caja={caja} puede={cierre.debia !== null} ahora={ahora} yaDicho={hoja !== null} />
      {dosDias !== null && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{dosDias}</Text>}
      {leida === undefined &&
        (lectura.isError || lectura.fetchStatus === 'paused' ? (
          <>
            <Text accessibilityRole="alert" style={texto}>
              {ES.ventas.sinLeer}
            </Text>
            <Enlace texto={ES.cocina.otraVez} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <ActivityIndicator accessibilityLabel={ES.ventas.leyendo} color={PALETTE.accion} />
        ))}
      {hoja !== null && <CompartirImagen texto={ES.ventas.compartir} hoja={() => hoja} nombre={ES.ventas.archivo(fecha(cierre.en))} dice={ES.ventas} />}
    </View>
  );
}

/** A line of the sheet, as `@/lib/ticket` says it, on her screen. */
function EnHoja({ renglon: r }: { renglon: Renglon }) {
  if (r.k === 'raya') return <View style={{ height: 1, backgroundColor: PALETTE.linea }} />;
  if (!('monto' in r)) return <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, fontWeight: r.k === 'titulo' ? '700' : '400', color: PALETTE.tintaApagada }}>{r.texto}</Text>;
  const letra = { fontSize: r.k === 'total' ? SIZE.bodySize : SIZE.bodySize - 1, lineHeight: 20, fontWeight: r.k === 'chica' ? '400' : r.k === 'fila' ? '600' : '700', color: PALETTE.tinta } as const;
  return (
    <View accessible style={{ flexDirection: 'row', justifyContent: 'space-between', gap: SIZE.space }}>
      <Text style={{ ...letra, flex: 1 }}>{r.texto}</Text>
      <Text style={{ ...letra, fontVariant: ['tabular-nums'] }}>{r.monto}</Text>
    </View>
  );
}

/** One till closed: whether it squared, who counted it, and its sheet to send. */
export function Corte({ kitchenId, caja, cocina, ahora }: { kitchenId: string | null; caja: Caja; cocina: string; ahora: Date }) {
  const [abierto, setAbierto] = useState(false);
  const lectura = useHojaDeCaja(kitchenId, caja.id, { activa: abierto });
  const sucursal = useNombreDeSucursal(kitchenId)(caja.lugar);
  const cierre = cierreDe(caja);
  if (cierre === null) return null;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const dice = diferenciaTexto(cierre);
  const dosDias = cruzoDeDia(caja);
  const leida = lectura.data;
  const resto = leida === undefined ? null : restoDelCorte(leida);
  const hoja = leida === undefined ? null : corteDe(cocina, caja, leida, sucursal);
  return (
    <View style={{ gap: 4, padding: SIZE.space, paddingBottom: 0, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <View accessible style={{ gap: 4 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: cierre.diferencia === 0 ? PALETTE.accion : PALETTE.marca }}>{dice ?? ES.caja.contaste(formatMXN(cierre.contado))}</Text>
        <Text style={quieto}>{[sucursal, nombreDe(caja), momentOf(cierre.en, ahora), cierre.quien].filter((x) => x !== null).join(' · ')}</Text>
        {cierre.debia !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`${ES.caja.contaste(formatMXN(cierre.contado))} · ${ES.caja.debia(formatMXN(cierre.debia))}`}</Text>}
        {cierre.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${cierre.nota}»`}</Text>}
        {dosDias !== null && <Text style={quieto}>{dosDias}</Text>}
      </View>
      <EsDeDos kitchenId={kitchenId} caja={caja} puede={cierre.debia !== null} ahora={ahora} />
      {!abierto ? (
        <Enlace texto={ES.ventas.verCorte} onPress={() => setAbierto(true)} />
      ) : lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text accessibilityRole="alert" style={{ ...quieto, color: PALETTE.tinta }}>
            {ES.ventas.sinLeer}
          </Text>
          <Enlace texto={ES.cocina.otraVez} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        resto === null && <Text style={{ ...quieto, paddingBottom: SIZE.space }}>{ES.ventas.leyendo}</Text>
      )}
      {resto !== null && (
        <>
          <Lineas titulo={ES.ventas.ademas} lineas={resto.otras} />
          {resto.nota !== null && <Text style={quieto}>{resto.nota}</Text>}
          <Lineas titulo={ES.ventas.quienConPropinas} lineas={resto.personas} />
        </>
      )}
      {hoja === null ? resto !== null && <View style={{ height: SIZE.space }} /> : <CompartirImagen texto={ES.ventas.compartir} hoja={() => hoja} nombre={ES.ventas.archivo(fecha(cierre.en))} dice={ES.ventas} />}
    </View>
  );
}

function Lineas({ titulo, lineas }: { titulo: string; lineas: readonly LineaDeCorte[] }) {
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta } as const;
  if (lineas.length === 0) return null;
  return (
    <View style={{ gap: 2, paddingTop: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '700' }}>{titulo}</Text>
      {lineas.map((l) => (
        <View key={l.texto} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
          <Text style={quieto}>{l.texto}</Text>
          <Text style={{ ...quieto, fontVariant: ['tabular-nums'] }}>{conSigno(l.monto)}</Text>
        </View>
      ))}
    </View>
  );
}
