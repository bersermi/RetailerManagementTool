import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { CANTIDAD_MAXIMA, listingState, type Line, type Listing } from '@/api/listing';
import type { Defaults } from '@/api/pagina';
import { formatMXN } from '@/format/mxn';
import { claveDePlato } from '@/lib/apartados';
import type { Anterior } from '@/lib/hoy';
import { nombreDe } from '@/lib/hoy';
import { slotOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { FAMILIA_NUMERO } from '@/theme/letra';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Dibujo } from '@/ui/Dibujo';
import { Icono } from '@/ui/Icono';
import { Paso } from '@/ui/OfertaDeHoy';
import { Rejilla } from '@/ui/Rejilla';
import { Text } from '@/ui/Texto';
import { Foto } from '@/vecinos/ui/Foto';

// ============================================================================
// *TUS OFERTAS* IN A WIDE WINDOW (card wera-mx/pendientes#56; the page the owner approved on
// 2026-12-25): today's in a table, a row a dish, with what `@/ui/OfertaDeHoy` does on a phone —
// − and +, *Ya se terminó* asked twice, *Así la ven* — and the past ones as cards with *Repetir*.
// ⚠️ *YA SE TERMINÓ* ENDS THE WHOLE OFFER, not a dish: it stands on the offer's first row alone.
// ============================================================================

const COLUMNA = { cuando: 170, precio: 96, quedan: 186, apartadas: 86, botones: 236 } as const;
const quiet = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
const fila = { flexDirection: 'row', alignItems: 'center', gap: SIZE.space, paddingHorizontal: SIZE.space, paddingVertical: SIZE.rowGap + 2 } as const;

export function OfertasAnchas({
  hoy,
  pasadas,
  ahora,
  cocinaId,
  fondo,
  tomados,
  ocupadas,
  problemas,
  busyId,
  problema,
  repitiendo,
  onCantidad,
  onTerminar,
  onAsiLaVen,
  onRepetir,
}: {
  hoy: readonly Listing[];
  pasadas: readonly Anterior[];
  ahora: Date;
  cocinaId: string;
  /** What a dish with no photo wears. */
  fondo: Defaults;
  tomados: ReadonlyMap<string, number> | null;
  ocupadas: ReadonlySet<string>;
  problemas: Readonly<Record<string, string>>;
  busyId: string | null;
  problema: { readonly id: string; readonly text: string } | null;
  repitiendo: string | null;
  onCantidad: (listing: Listing, lineNo: number, paso: 1 | -1, count: number, taken: number) => void;
  onTerminar: (listing: Listing) => void;
  onAsiLaVen: (listing: Listing) => void;
  onRepetir: (listing: Listing) => void;
}) {
  const T = ES.ofertas.tabla;
  const cabeza = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  return (
    <>
      {hoy.length > 0 && (
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <View style={fila}>
            <Text style={{ ...cabeza, flex: 1 }}>{T.oferta}</Text>
            <Text style={{ ...cabeza, width: COLUMNA.cuando }}>{T.cuando}</Text>
            <Text style={{ ...cabeza, width: COLUMNA.precio, textAlign: 'right' }}>{T.precio}</Text>
            <Text style={{ ...cabeza, width: COLUMNA.quedan, textAlign: 'center' }}>{T.quedan}</Text>
            <Text style={{ ...cabeza, width: COLUMNA.apartadas, textAlign: 'right' }}>{T.apartadas}</Text>
            <View style={{ width: COLUMNA.botones }} />
          </View>
          {hoy.map((listing) =>
            listing.lines.map((line, i) => {
              const clave = claveDePlato(listing.id, i + 1);
              const taken = tomados?.get(clave) ?? 0;
              const enOferta = listingState(listing, ahora) === 'oferta';
              const suProblema = problemas[clave] ?? (i === 0 && problema?.id === listing.id ? problema.text : null);
              return (
                <View key={clave} style={{ borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
                  <View style={fila}>
                    <Platillo line={line} cocinaId={cocinaId} fondo={fondo} apagado={!enOferta} />
                    <Text style={{ width: COLUMNA.cuando, fontSize: SIZE.bodySize - 1, color: enOferta ? PALETTE.tinta : PALETTE.tintaApagada }}>{i === 0 ? slotOf(listing, ahora) : ''}</Text>
                    <View style={{ width: COLUMNA.precio, alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{formatMXN(line.priceCentavos)}</Text>
                      {line.usualCentavos !== null && <Text style={quiet}>{ES.publicaciones.vale(formatMXN(line.usualCentavos))}</Text>}
                    </View>
                    <View style={{ width: COLUMNA.quedan, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SIZE.rowGap }}>
                      {enOferta ? (
                        <>
                          <Paso chico icono="minus" label={ES.ofertas.menos(line.name)} disabled={line.count <= taken || line.count <= 0} onPress={() => onCantidad(listing, i + 1, -1, line.count, taken)} />
                          <View style={{ width: 80, alignItems: 'center' }}>
                            {ocupadas.has(clave) ? (
                              <ActivityIndicator color={PALETTE.accion} />
                            ) : (
                              <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
                                {ES.ofertas.nDe(Math.max(0, line.count - taken), line.count)}
                              </Text>
                            )}
                          </View>
                          <Paso chico icono="plus" label={ES.ofertas.mas(line.name)} disabled={line.count >= CANTIDAD_MAXIMA} onPress={() => onCantidad(listing, i + 1, 1, line.count, taken)} />
                        </>
                      ) : (
                        <Text style={quiet}>{ES.ofertas.estado.terminada}</Text>
                      )}
                    </View>
                    <Text style={{ width: COLUMNA.apartadas, textAlign: 'right', fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{tomados === null ? '' : taken}</Text>
                    <View style={{ width: COLUMNA.botones }}>
                      {i === 0 && enOferta && <Botones busy={busyId === listing.id} onTerminar={() => onTerminar(listing)} onAsiLaVen={() => onAsiLaVen(listing)} />}
                    </View>
                  </View>
                  {suProblema !== null && <Text style={{ paddingHorizontal: SIZE.space, paddingBottom: SIZE.rowGap, fontWeight: '600', color: PALETTE.error }}>{suProblema}</Text>}
                </View>
              );
            }),
          )}
        </View>
      )}
      {pasadas.length > 0 && (
        <>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), marginTop: SIZE.space, color: PALETTE.tinta }}>
            {ES.ofertas.repetir}
          </Text>
          <Rejilla minimo={280}>
            {pasadas.map(({ listing, hoy: yaHoy }) => (
              <View key={listing.id} style={{ gap: SIZE.rowGap / 2, padding: SIZE.space * 1.25, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
                <Text numberOfLines={1} style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
                  {nombreDe(listing)}
                </Text>
                <Text numberOfLines={1} style={quiet}>
                  {slotOf(listing, ahora)}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.space }}>
                  <Text style={{ fontSize: SIZE.titleSize, fontFamily: FAMILIA_NUMERO, color: PALETTE.tinta }}>{listing.lines.length === 0 ? '' : formatMXN(listing.lines[0].priceCentavos)}</Text>
                  {yaHoy ? (
                    <Text style={{ minHeight: SIZE.tapTarget, lineHeight: SIZE.tapTarget, fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.ofertas.hoyTag}</Text>
                  ) : (
                    <BotonLleno variante="discreto" icon="repeat" label={ES.ofertas.repetir} busy={repitiendo === listing.id} onPress={() => onRepetir(listing)} />
                  )}
                </View>
              </View>
            ))}
          </Rejilla>
        </>
      )}
    </>
  );
}

function Platillo({ line, cocinaId, fondo, apagado }: { line: Line; cocinaId: string; fondo: Defaults; apagado: boolean }) {
  return (
    <View collapsable={false} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: SIZE.space, opacity: apagado ? 0.6 : 1 }}>
      <View style={{ width: 44, height: 44, borderRadius: ESQUINA.hoja, overflow: 'hidden' }}>
        <Dibujo dibujo={fondo.dibujo} color={fondo.color} modo="cuadro" />
        <Foto path={line.imagePath} cocinaId={cocinaId} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{line.name}</Text>
        {line.description !== null && (
          <Text numberOfLines={1} style={quiet}>
            {line.description}
          </Text>
        )}
      </View>
    </View>
  );
}

function Botones({ busy, onTerminar, onAsiLaVen }: { busy: boolean; onTerminar: () => void; onAsiLaVen: () => void }) {
  const [preguntando, setPreguntando] = useState(false);
  if (preguntando) {
    return (
      <View style={{ gap: SIZE.rowGap / 2 }}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{ES.ofertas.pregunta}</Text>
        <View style={{ flexDirection: 'row', gap: SIZE.rowGap }}>
          <Chico label={ES.ofertas.si} color={PALETTE.error} busy={busy} onPress={onTerminar} />
          <Chico label={ES.ofertas.no} color={PALETTE.tinta} busy={busy} onPress={() => setPreguntando(false)} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: SIZE.rowGap }}>
      <Pressable accessibilityRole="button" accessibilityLabel={ES.vista.asiLaVen} onPress={onAsiLaVen} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Icono name="eye-outline" size={20} color={PALETTE.accion} />
      </Pressable>
      <Chico label={ES.ofertas.yaSeTermino} color={PALETTE.tinta} busy={busy} onPress={() => setPreguntando(true)} />
    </View>
  );
}

function Chico({ label, color, busy, onPress }: { label: string; color: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: SIZE.space, borderRadius: ESQUINA.boton, borderWidth: 1, borderColor: PALETTE.linea, opacity: busy ? 0.6 : 1 }}
    >
      <Text style={{ fontSize: SIZE.smallSize + 0.4, fontWeight: '700', color }}>{label}</Text>
    </Pressable>
  );
}
