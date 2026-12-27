import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { parsePesos } from '@/api/listing';
import { METODOS, type Metodo, type Pedido, type RenglonDePedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { pideTexto, porDevolver } from '@/lib/pedidos';
import { DESCUENTOS, descuentoDe, type Descuento } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cuantos } from '@/ui/ElegirPlatillo';
import { Ficha } from '@/ui/Ficha';
import { Motivos } from '@/ui/Motivos';
import type { Marco } from '@/ui/Paso';
import { TecladoListo } from '@/ui/TecladoListo';

// ============================================================================
// WHAT IS PUT RIGHT ON AN ORDER, a step each: cancelled, something of it taken off, an amount off, money given back.
// Cards 136, 141 and 142 of the board, on `0116` and `0117`.
// ⚠️ THE MONEY IS GIVEN BACK IN ONE PLACE: cancelling, taking off and discounting only move what is owed, and once more
// was charged than it comes to, the order asks to give back the difference. She says why once, never twice.
// ⚠️ WERA MOVES NO MONEY: she gives it back, then marks it here.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/pedidos`'s and `@/lib/vender`'s.
// ============================================================================

const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

function Parte({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '600' }}>{titulo}</Text>
      {children}
    </View>
  );
}

function Fichas({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
      {children}
    </View>
  );
}

const Problema = ({ children }: { children: string }) => (
  <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
    {children}
  </Text>
);

export function Cancelar({ pedido, onCancelar, onAtras, marco }: { pedido: Pedido; onCancelar: (porque: string) => void; onAtras: () => void; marco: Marco }) {
  const [porque, setPorque] = useState('');
  const [falta, setFalta] = useState(false);
  const pagado = pedido.total - (pedido.debe ?? pedido.total);
  const cuerpo = (
    <View style={{ gap: SIZE.space }}>
      <Motivos etiqueta={ES.pedidos.cancelarTitulo} motivos={ES.pedidos.motivos} onDicho={setPorque} />
      {pagado > 0 && <Text style={texto}>{ES.pedidos.cancelarPagado(formatMXN(pagado))}</Text>}
    </View>
  );
  const pie = (
    <>
      {falta && porque === '' && <Problema>{ES.pedidos.faltaMotivo}</Problema>}
      <BotonLleno variante="principal" label={ES.pedidos.cancelarSi} onPress={() => (porque === '' ? setFalta(true) : onCancelar(porque))} />
    </>
  );
  return marco({ titulo: ES.pedidos.cancelarTitulo, cuerpo, pie, atras: onAtras });
}

export function Quitar({
  pedido,
  onQuitar,
  onAtras,
  marco,
}: {
  pedido: Pedido;
  onQuitar: (renglon: RenglonDePedido, cuantos: number, porque: string) => void;
  onAtras: () => void;
  marco: Marco;
}) {
  const vivos = pedido.renglones.filter((r) => !r.cancelado);
  const [cual, setCual] = useState<string | null>(vivos.length === 1 ? (vivos[0]?.id ?? null) : null);
  const [cuantos, setCuantos] = useState(1);
  const [porque, setPorque] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const r = vivos.find((x) => x.id === cual);
  const van = r === undefined ? 0 : Math.min(cuantos, r.cantidad);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.pedidos.quitarTitulo} style={{ gap: SIZE.rowGap }}>
        {vivos.map((x) => {
          const on = x.id === cual;
          const pide = pideTexto(x);
          return (
            <Pressable
              key={x.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={[`${x.cantidad} ${x.nombre}`, pide, x.nota].filter((y) => y !== null).join('. ')}
              onPress={() => {
                setCual(x.id);
                setCuantos(1);
                setProblema(null);
              }}
              style={({ pressed }) => ({
                minHeight: SIZE.tapTarget,
                justifyContent: 'center',
                gap: 2,
                padding: SIZE.space,
                borderRadius: ESQUINA.hoja,
                borderWidth: 1.5,
                borderColor: on ? PALETTE.accion : PALETTE.superficie,
                backgroundColor: on || pressed ? PALETTE.accionSuave : PALETTE.superficie,
              })}
            >
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: on ? '700' : '600', color: PALETTE.tinta }}>{`${x.cantidad} × ${x.nombre}`}</Text>
              {pide !== null && <Text style={quieto}>{pide}</Text>}
              {x.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${x.nota}»`}</Text>}
            </Pressable>
          );
        })}
      </View>
      {r !== undefined && r.cantidad > 1 && (
        <Parte titulo={ES.pedidos.quitarCuantos}>
          <Cuantos cantidad={van} nombre={r.nombre} onMenos={() => setCuantos(Math.max(1, van - 1))} onMas={() => setCuantos(Math.min(r.cantidad, van + 1))} />
        </Parte>
      )}
      <Parte titulo={ES.pedidos.quitarPorque}>
        <Motivos etiqueta={ES.pedidos.quitarPorque} motivos={ES.pedidos.motivosQuitar} onDicho={setPorque} />
      </Parte>
      {r !== undefined && vivos.length === 1 && van === r.cantidad && <Text style={texto}>{ES.pedidos.esLoUnico}</Text>}
    </View>
  );
  const pie = (
    <>
      {problema !== null && (r === undefined || porque === '') && <Problema>{problema}</Problema>}
      <BotonLleno
        variante="principal"
        label={r === undefined ? ES.pedidos.quitar : ES.pedidos.quitarSi(van, r.nombre)}
        onPress={() => {
          if (r === undefined) return setProblema(ES.pedidos.faltaCual);
          if (porque === '') return setProblema(ES.pedidos.faltaMotivo);
          onQuitar(r, van, porque);
        }}
      />
    </>
  );
  return marco({ titulo: ES.pedidos.quitarTitulo, cuerpo, pie, atras: onAtras });
}

const PAD = 'cocina-descuento';

/** An amount off what it comes to, on the account or on an order already taken. */
export function PonerDescuento({ subtotal, onListo, onAtras, marco }: { subtotal: number; onListo: (d: Descuento) => void; onAtras: () => void; marco: Marco }) {
  const [porciento, setPorciento] = useState<number | null>(null);
  const [otra, setOtra] = useState<string | null>(null);
  const [porque, setPorque] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const escrito = otra === null ? null : parsePesos(otra);
  const cuanto = otra !== null ? (escrito === null || escrito <= 0 || escrito > subtotal ? null : { centavos: escrito }) : porciento === null ? null : { porciento };
  const monto = cuanto === null ? 0 : descuentoDe(subtotal, { cuanto });
  const elegir = (n: number | null) => {
    setPorciento(n);
    setOtra(n === null ? '' : null);
    setProblema(null);
  };
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Parte titulo={ES.pedidos.descuentoCuanto}>
        <Fichas etiqueta={ES.pedidos.descuentoCuanto}>
          {DESCUENTOS.map((n) => (
            <Ficha key={n} texto={ES.pedidos.porciento(n, formatMXN(descuentoDe(subtotal, { cuanto: { porciento: n } })))} on={porciento === n} disabled={false} onPress={() => elegir(n)} />
          ))}
          <Ficha texto={`${ES.pedidos.cortesia} · ${formatMXN(subtotal)}`} on={porciento === 100} disabled={false} onPress={() => elegir(100)} />
          <Ficha texto={ES.pedidos.otroDescuento} on={otra !== null} disabled={false} onPress={() => elegir(null)} />
        </Fichas>
        {otra !== null && (
          <Campo
            label={ES.pedidos.descuentoMonto}
            autoFocus
            value={otra}
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoComplete="off"
            inputAccessoryViewID={PAD}
            onChangeText={(t) => {
              setOtra(t);
              setProblema(null);
            }}
          />
        )}
      </Parte>
      <Parte titulo={ES.pedidos.descuentoPorque}>
        <Motivos
          etiqueta={ES.pedidos.descuentoPorque}
          motivos={ES.pedidos.motivosDescuento}
          onDicho={(dicho) => {
            setPorque(dicho);
            setProblema(null);
          }}
        />
      </Parte>
      <TecladoListo padId={PAD} label={ES.publicar.listo} />
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno
        variante="principal"
        label={monto === 0 ? ES.pedidos.descuento : ES.pedidos.descuentoSi(formatMXN(monto))}
        onPress={() => {
          if (cuanto === null || monto === 0) return setProblema(ES.pedidos.descuentoMal(formatMXN(subtotal)));
          if (porque === '') return setProblema(ES.pedidos.faltaMotivo);
          onListo({ cuanto, porque });
        }}
      />
    </>
  );
  return marco({ titulo: ES.pedidos.descuentoTitulo, cuerpo, pie, atras: onAtras });
}

export function Devolver({ pedido, onDevolver, onAtras, marco }: { pedido: Pedido; onDevolver: (metodo: Metodo, conPropina: boolean) => void; onAtras: () => void; marco: Marco }) {
  const queda = porDevolver(pedido);
  const [metodo, setMetodo] = useState<Metodo>(queda.metodo);
  const [conPropina, setConPropina] = useState(true);
  const total = queda.monto + (conPropina ? queda.propina : 0);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View accessible style={{ gap: 2 }}>
        <Text style={quieto}>{ES.pedidos.aDevolver}</Text>
        <Text style={{ ...letraNumero(SIZE), color: PALETTE.tinta }}>{formatMXN(total)}</Text>
      </View>
      <Parte titulo={ES.pedidos.devolverComo}>
        <Fichas etiqueta={ES.pedidos.devolverComo}>
          {METODOS.map((m) => (
            <Ficha key={m} texto={ES.cobrar.metodo[m]} on={metodo === m} disabled={false} onPress={() => setMetodo(m)} />
          ))}
        </Fichas>
        <Text style={quieto}>{ES.pedidos.devolverAyuda[metodo]}</Text>
      </Parte>
      {queda.propina > 0 && (
        <Parte titulo={ES.pedidos.devolverPropina}>
          <Fichas etiqueta={ES.pedidos.devolverPropina}>
            <Ficha texto={ES.pedidos.conPropina(formatMXN(queda.propina))} on={conPropina} disabled={false} onPress={() => setConPropina(true)} />
            <Ficha texto={ES.pedidos.sinPropina} on={!conPropina} disabled={false} onPress={() => setConPropina(false)} />
          </Fichas>
        </Parte>
      )}
    </View>
  );
  const pie = <BotonLleno variante="principal" label={ES.pedidos.yaLoDevolvi(formatMXN(total))} onPress={() => onDevolver(metodo, conPropina)} />;
  return marco({ titulo: ES.pedidos.devolverTitulo, cuerpo, pie, atras: onAtras });
}
