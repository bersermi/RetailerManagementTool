import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { parsePesos } from '@/api/listing';
import { METODOS, type Metodo, type PagoNuevo } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { PROPINAS, billetesPara, cobroDe, noSeCobra, otraCantidadDe, propinaDe, type Cobrando } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { CualCaja, useFaltaCualCaja } from '@/ui/AvisoDeCaja';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { Enlace, type Marco } from '@/ui/Paso';

// ============================================================================
// CHARGING: how they pay, with what bill, and the change. Card 143 of the board. ⚠️ EXACT CASH IS ONE TAP: it is what
// stands chosen, and everything else (the bill, a tip, in parts) is there for who needs it.
// ⚠️ NEVER an account, a card's number nor a proof of transfer: there is no field for one.
// ⚠️ Charged in parts, each is sent as it is taken, and the caller opens this again for what is left: nothing she was
// handed waits on a screen that could be closed.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); what it comes to is `@/lib/vender`'s `cobroDe`.
// ============================================================================

export function Cobro({ kitchenId, debe, metodos = METODOS, onCobrar, onAtras, marco }: { kitchenId: string; debe: number; metodos?: readonly Metodo[]; onCobrar: (pago: PagoNuevo, cambio: number) => void; onAtras: () => void; marco: Marco }) {
  const [c, setC] = useState<Cobrando>({ metodo: metodos[0] ?? 'efectivo', recibido: null, propina: 0, parte: null });
  const [otroBillete, setOtroBillete] = useState<string | null>(null);
  const [conPropina, setConPropina] = useState(false);
  const [otraPropina, setOtraPropina] = useState<string | null>(null);
  const [parte, setParte] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const grande = useLetraGrande();
  // ⚠️ Asked where it is charged: a waiter's phone charges a table without ever opening *Vender*, and the cash was of no till.
  const sinCaja = useFaltaCualCaja(kitchenId);
  const poner = (algo: Partial<Cobrando>) => {
    setProblema(null);
    setC((antes) => ({ ...antes, ...algo }));
  };

  const mal = parte !== null && (c.parte === null || c.parte > debe);
  const cobro = cobroDe(debe, mal ? { ...c, parte: null } : c);
  const otra = otraCantidadDe(otroBillete, c.recibido, cobro.total);
  // Nothing typed yet, or a part that is not said: there is no change to say.
  const sinCuenta = c.recibido === null || mal;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const rotulo = { ...quieto, fontWeight: '600' } as const;
  const varias = (etiqueta: string, fichas: ReactNode) => (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={rotulo}>{etiqueta}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {fichas}
      </View>
    </View>
  );
  const numeros = { keyboardType: 'decimal-pad', inputMode: 'decimal', autoComplete: 'off' } as const;
  /** What she typed: empty or not a figure yet is told apart from nothing asked. */
  const cifra = (texto: string) => (texto.trim() === '' ? null : parsePesos(texto));

  function cobrar() {
    const montoMal = (c.metodo === 'efectivo' && otroBillete !== null && otroBillete.trim() !== '' && c.recibido === null) || (otraPropina !== null && otraPropina.trim() !== '' && parsePesos(otraPropina) === null);
    const porque = noSeCobra(debe, c, { parteMal: mal, montoMal, sinCaja });
    if (porque !== null || cobro.cambio === null) return setProblema(porque);
    onCobrar({ id: newId(), metodo: c.metodo, monto: cobro.monto, propina: cobro.propina, recibido: c.metodo === 'efectivo' ? c.recibido : null }, cobro.cambio);
  }

  const cambio = (
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: sinCuenta ? PALETTE.superficie : cobro.cambio === null ? PALETTE.errorSuave : PALETTE.accionSuave }}
    >
      <Text style={{ ...quieto, color: PALETTE.tinta }}>{sinCuenta || cobro.cambio !== null ? ES.cobrar.cambio : ES.cobrar.falta}</Text>
      <Text style={{ ...letraNumero(SIZE), color: sinCuenta ? PALETTE.tintaApagada : cobro.cambio === null ? PALETTE.error : PALETTE.accion }}>
        {sinCuenta ? ES.cobrar.todaviaNo : formatMXN(cobro.cambio ?? cobro.falta)}
      </Text>
    </View>
  );

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View accessible style={{ gap: 2 }}>
        <Text style={quieto}>{ES.cobrar.aCobrar}</Text>
        <Text style={{ ...letraNumero(SIZE), color: PALETTE.tinta }}>{formatMXN(cobro.total)}</Text>
        {cobro.propina > 0 && <Text style={quieto}>{`${formatMXN(cobro.monto)} + ${ES.cobrar.conPropina(formatMXN(cobro.propina))}`}</Text>}
      </View>
      {varias(
        ES.cobrar.como,
        metodos.map((m) => <Ficha key={m} texto={ES.cobrar.metodo[m]} on={c.metodo === m} disabled={false} onPress={() => poner({ metodo: m })} />),
      )}
      {sinCaja && c.metodo === 'efectivo' && <CualCaja kitchenId={kitchenId} />}
      {parte !== null && (
        <Campo
          label={ES.cobrar.cuantoDeEsto}
          value={parte}
          placeholder={formatMXN(debe).replace('$', '')}
          {...numeros}
          onChangeText={(texto) => {
            setParte(texto);
            poner({ parte: cifra(texto) === 0 ? null : cifra(texto) });
          }}
        />
      )}
      {c.metodo === 'efectivo' ? (
        <>
          {varias(
            ES.cobrar.conCuanto,
            <>
              <Ficha
                texto={ES.cobrar.exacto}
                on={otra === null && c.recibido === null}
                disabled={false}
                onPress={() => {
                  setOtroBillete(null);
                  poner({ recibido: null });
                }}
              />
              {billetesPara(cobro.total).map((b) => (
                <Ficha
                  key={b}
                  texto={formatMXN(b)}
                  on={otra === null && c.recibido === b}
                  disabled={false}
                  onPress={() => {
                    setOtroBillete(null);
                    poner({ recibido: b });
                  }}
                />
              ))}
              <Ficha
                texto={ES.cobrar.otraCantidad}
                on={otra !== null}
                disabled={false}
                onPress={() => {
                  if (otra !== null) return;
                  setOtroBillete('');
                  poner({ recibido: null });
                }}
              />
            </>,
          )}
          {/* ⚠️ Her change is beside what she types, or over it with very large letters: under it, the keyboard hid it. */}
          {otra === null ? (
            c.recibido !== null && cambio
          ) : (
            <View style={{ flexDirection: grande ? 'column-reverse' : 'row', alignItems: grande ? 'stretch' : 'flex-start', gap: SIZE.rowGap }}>
              <Campo
                grows={!grande}
                label={ES.cobrar.otraCantidad}
                // Not when a tip put it there: she tapped a tip, not this.
                autoFocus={otroBillete !== null}
                value={otra}
                {...numeros}
                onSubmitEditing={conEnter(cobrar)}
                onChangeText={(texto) => {
                  setOtroBillete(texto);
                  poner({ recibido: cifra(texto) });
                }}
              />
              <View style={grande ? null : { flex: 1 }}>{cambio}</View>
            </View>
          )}
        </>
      ) : (
        <Text style={quieto}>{ES.cobrar.revisa[c.metodo]}</Text>
      )}
      {conPropina &&
        varias(
          ES.cobrar.propina,
          <>
            {PROPINAS.map((n) => {
              const suya = propinaDe(cobro.monto, n);
              return (
                <Ficha
                  key={n}
                  texto={n === 0 ? ES.cobrar.sinPropina : ES.cobrar.porciento(n, formatMXN(suya))}
                  on={otraPropina === null && c.propina === n}
                  disabled={false}
                  onPress={() => {
                    setOtraPropina(null);
                    poner({ propina: n });
                  }}
                />
              );
            })}
            <Ficha
              texto={ES.cobrar.otraPropina}
              on={otraPropina !== null}
              disabled={false}
              onPress={() => {
                setOtraPropina('');
                poner({ propina: { centavos: 0 } });
              }}
            />
          </>,
        )}
      {otraPropina !== null && (
        <Campo
          label={ES.cobrar.cuantaPropina}
          autoFocus
          value={otraPropina}
          {...numeros}
          onChangeText={(texto) => {
            setOtraPropina(texto);
            poner({ propina: { centavos: cifra(texto) ?? 0 } });
          }}
        />
      )}
      <View>
        {!conPropina && <Enlace texto={ES.cobrar.ponerPropina} onPress={() => setConPropina(true)} />}
        <Enlace
          texto={parte === null ? ES.cobrar.varias : ES.cobrar.unaSola}
          onPress={() => {
            setParte(parte === null ? '' : null);
            poner({ parte: null });
          }}
        />
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && (sinCaja || problema !== ES.cobrar.faltaCualCaja) && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      <BotonLleno variante="principal" label={ES.cobrar.cobrar(formatMXN(cobro.total))} onPress={cobrar} />
    </>
  );
  return marco({ titulo: ES.cobrar.titulo, cuerpo, pie, atras: onAtras });
}
