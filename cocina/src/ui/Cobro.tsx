import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { parsePesos } from '@/api/listing';
import { METODOS, type Metodo, type PagoNuevo, type Pedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { conEnter } from '@/lib/conEnter';
import { entreCuantos, loElegido, parteIgual, porPagar, type DePedido, type Division, type Elegidos } from '@/lib/dividir';
import { newId } from '@/lib/ids';
import { PROPINAS, billetesPara, cobroDe, noSeCobra, otraCantidadDe, propinaDe, type Cobrando } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { CualCaja, useFaltaCualCaja } from '@/ui/AvisoDeCaja';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cifra } from '@/ui/Cifra';
import { Cuantos } from '@/ui/Cuantos';
import { Ficha } from '@/ui/Ficha';
import { Enlace, type Marco } from '@/ui/Paso';
import { PlatillosPorPagar } from '@/ui/PlatillosPorPagar';
import { Text } from '@/ui/Texto';

// ============================================================================
// CHARGING: how they pay, with what bill, and the change. Card 143 of the board. ⚠️ EXACT CASH IS ONE TAP: it is what
// stands chosen, and everything else (the bill, a tip, in parts) is there for who needs it.
// ⚠️ NEVER an account, a card's number nor a proof of transfer: there is no field for one.
// ⚠️ Charged in parts (card 198: equal, by dish, or an amount), each is sent as it is taken, and this begins again on what
// is left, split the same way: nothing she was handed waits on a screen that could be closed.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); what it comes to is `@/lib/vender`'s `cobroDe`.
// ============================================================================

const MODOS = ['iguales', 'platillo', 'cantidad'] as const satisfies readonly Division['modo'][];

/** What she typed: empty or not a figure yet is told apart from nothing asked. */
const cifra = (texto: string) => (texto.trim() === '' ? null : parsePesos(texto));

interface LoQueCobra {
  readonly kitchenId: string;
  readonly debe: number;
  /** What `debe` is owed on, the oldest first. */
  readonly pedidos: readonly Pedido[];
  /** How many are at the table, when it is known. */
  readonly personas?: number | null;
  readonly metodos?: readonly Metodo[];
  /** `de`: split by dish, what is paid of each order. A payment of one order carries its lines already. */
  readonly onCobrar: (pago: PagoNuevo, cambio: number, de: readonly DePedido[] | null) => void;
  readonly onAtras: () => void;
  readonly marco: Marco;
}

export function Cobro(props: LoQueCobra) {
  const [division, setDivision] = useState<Division | null>(null);
  const [pagaron, setPagaron] = useState(0);
  return (
    <UnCobro
      // ⚠️ Keyed: a bill or a tip of the one before is never the next one's.
      key={props.debe}
      {...props}
      division={division}
      pagaron={pagaron}
      onDivision={setDivision}
      onCobrar={(...suyo) => {
        setPagaron(pagaron + 1);
        if (division?.modo === 'iguales') setDivision({ modo: 'iguales', entre: Math.max(1, division.entre - 1) });
        props.onCobrar(...suyo);
      }}
    />
  );
}

function UnCobro({ kitchenId, debe, pedidos, personas = null, metodos = METODOS, division: pedida, pagaron, onDivision, onCobrar, onAtras, marco }: LoQueCobra & { division: Division | null; pagaron: number; onDivision: (d: Division | null) => void }) {
  const [c, setC] = useState<Omit<Cobrando, 'parte'>>({ metodo: metodos[0] ?? 'efectivo', recibido: null, propina: 0 });
  const [otroBillete, setOtroBillete] = useState<string | null>(null);
  const [conPropina, setConPropina] = useState(false);
  const [otraPropina, setOtraPropina] = useState<string | null>(null);
  const [escrita, setEscrita] = useState('');
  const [elegidos, setElegidos] = useState<Elegidos>({});
  const [problema, setProblema] = useState<string | null>(null);
  const grande = useLetraGrande();
  // ⚠️ Asked where it is charged: a waiter's phone charges a table without ever opening *Vender*, and the cash was of no till.
  const sinCaja = useFaltaCualCaja(kitchenId);
  const poner = (algo: Partial<Cobrando>) => {
    setProblema(null);
    setC((antes) => ({ ...antes, ...algo }));
  };

  const hayPlatillos = porPagar(pedidos).length > 0;
  // With no dish left to tick, what is owed is charged whole.
  const division = pedida?.modo === 'platillo' && !hayPlatillos ? null : pedida;
  const de = division?.modo === 'platillo' ? loElegido(pedidos, elegidos) : null;
  const tecleada = cifra(escrita);
  const parte = division === null ? debe : division.modo === 'iguales' ? parteIgual(debe, division.entre) : de !== null ? de.reduce((n, x) => n + x.monto, 0) : tecleada;
  // ⚠️ No part said, or more than is owed: nothing is charged, and it is not all of it either.
  const mal = parte === null || parte === 0 || parte > debe;
  const cobro = cobroDe(debe, { ...c, parte: mal ? 0 : parte });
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

  function cobrar() {
    if (mal && division?.modo === 'platillo') return setProblema(ES.cobrar.tocaPlatillos);
    const montoMal = (c.metodo === 'efectivo' && otroBillete !== null && otroBillete.trim() !== '' && c.recibido === null) || (otraPropina !== null && otraPropina.trim() !== '' && parsePesos(otraPropina) === null);
    const porque = noSeCobra(debe, { ...c, parte: division === null ? null : parte }, { parteMal: mal, montoMal, sinCaja });
    if (porque !== null || cobro.cambio === null) return setProblema(porque);
    const pago = { id: newId(), metodo: c.metodo, monto: cobro.monto, propina: cobro.propina, recibido: c.metodo === 'efectivo' ? c.recibido : null };
    onCobrar(de?.length === 1 ? { ...pago, lineas: de[0]?.lineas } : pago, cobro.cambio, de);
  }

  const total = pedidos.reduce((n, p) => n + p.total, 0);
  function dividir(modo: Division['modo']) {
    setProblema(null);
    onDivision(modo === 'iguales' ? { modo, entre: entreCuantos(debe, total, personas, pagaron) } : { modo });
  }

  const cambio = (
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={{ gap: 2, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: sinCuenta ? PALETTE.superficie : cobro.cambio === null ? PALETTE.errorSuave : PALETTE.accionSuave }}
    >
      <Text style={{ ...quieto, color: PALETTE.tinta }}>{sinCuenta || cobro.cambio !== null ? ES.cobrar.cambio : ES.cobrar.falta}</Text>
      <Cifra texto={sinCuenta ? ES.cobrar.todaviaNo : formatMXN(cobro.cambio ?? cobro.falta)} color={sinCuenta ? PALETTE.tintaApagada : cobro.cambio === null ? PALETTE.error : PALETTE.accion} />
    </View>
  );

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View accessible style={{ gap: 2 }}>
        <Text style={quieto}>{ES.cobrar.aCobrar}</Text>
        <Cifra texto={mal ? ES.cobrar.todaviaNo : formatMXN(cobro.total)} color={PALETTE.tinta} />
        {cobro.propina > 0 && <Text style={quieto}>{`${formatMXN(cobro.monto)} + ${ES.cobrar.conPropina(formatMXN(cobro.propina))}`}</Text>}
        {debe < total && <Text style={quieto}>{ES.cobrar.faltanDe(formatMXN(debe), formatMXN(total))}</Text>}
      </View>
      {division !== null &&
        varias(
          ES.cobrar.comoSeDivide,
          MODOS.filter((m) => m !== 'platillo' || hayPlatillos).map((m) => <Ficha key={m} texto={ES.cobrar.division[m]} on={division.modo === m} disabled={false} onPress={() => dividir(m)} />),
        )}
      {division?.modo === 'iguales' && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={rotulo}>{ES.cobrar.entreCuantos}</Text>
          <Cuantos
            label={ES.cobrar.personas}
            valor={division.entre}
            hasta={99}
            onCambiar={(entre) => {
              setProblema(null);
              onDivision({ modo: 'iguales', entre });
            }}
          />
          {division.entre === 1 && <Text style={quieto}>{ES.cobrar.ultimaParte}</Text>}
        </View>
      )}
      {division?.modo === 'platillo' && (
        <PlatillosPorPagar
          pedidos={pedidos}
          elegidos={elegidos}
          onElegir={(id, cuantos) => {
            setProblema(null);
            setElegidos((antes) => ({ ...antes, [id]: cuantos }));
          }}
        />
      )}
      {division?.modo === 'cantidad' && (
        <Campo
          label={ES.cobrar.cuantoDeEsto}
          value={escrita}
          placeholder={formatMXN(debe).replace('$', '')}
          {...numeros}
          onChangeText={(texto) => {
            setProblema(null);
            setEscrita(texto);
          }}
        />
      )}
      {/* ⚠️ Under what is ticked, never over it: a line that comes in above moved the next dish from under her finger. */}
      {!mal && cobro.monto < debe && <Text style={{ ...quieto, color: PALETTE.tinta }}>{ES.cobrar.despuesQuedan(formatMXN(debe - cobro.monto))}</Text>}
      {varias(
        ES.cobrar.como,
        metodos.map((m) => <Ficha key={m} texto={ES.cobrar.metodo[m]} on={c.metodo === m} disabled={false} onPress={() => poner({ metodo: m })} />),
      )}
      {sinCaja && c.metodo === 'efectivo' && <CualCaja kitchenId={kitchenId} />}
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
          texto={division === null ? ES.cobrar.varias : ES.cobrar.unaSola}
          onPress={() => (division === null ? dividir('iguales') : onDivision(null))}
        />
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && (sinCaja || problema !== ES.cobrar.faltaCualCaja) && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      <BotonLleno variante="principal" label={mal ? ES.cobrar.titulo : ES.cobrar.cobrar(formatMXN(cobro.total))} onPress={cobrar} />
    </>
  );
  return marco({ titulo: ES.cobrar.titulo, cuerpo, pie, atras: onAtras });
}
