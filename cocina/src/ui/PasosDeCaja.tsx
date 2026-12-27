import { useState } from 'react';
import { View } from 'react-native';

import { LO_MAS, type ConteoNuevo, type MovimientoNuevo, type QueMueve } from '@/api/caja';
import { parsePesos } from '@/api/listing';
import { formatMXN } from '@/format/mxn';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import { BILLETES, SIN_CONTAR, algoContado, contandoOf, pareceCuenta, sumaDe, type Contando } from '@/lib/caja';
import { conEnter } from '@/lib/conEnter';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { Motivos } from '@/ui/Motivos';
import { Enlace, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT SHE DOES WITH HER TILL, a step each: opened, money put in or taken out, counted. Cards 156 and 157 of the board,
// on `0124`.
// ⚠️ WHILE SHE COUNTS, NOTHING SAYS WHAT SHOULD BE THERE, not even to who may see it: a count that knows the answer is not
// a count. The difference comes after, on the till (`app/(cocina)/caja`), and only where the database says it.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/caja`'s.
// ============================================================================

const numeros = { keyboardType: 'decimal-pad', inputMode: 'decimal', autoComplete: 'off' } as const;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

const Problema = ({ children }: { children: string }) => (
  <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
    {children}
  </Text>
);

/** What she typed, in centavos, or `null`: not a figure, or more than the database takes. */
function cuantoDice(escrito: string): number | null {
  const centavos = escrito.trim() === '' ? null : parsePesos(escrito);
  return centavos === null || centavos > LO_MAS ? null : centavos;
}

/** `otras`: the names already open, when this is one more; empty, it is *Caja*. */
export function AbrirCaja({ otras, onAbrir, onAtras, marco }: { otras: readonly string[]; onAbrir: (fondo: number, nombre: string | null) => string | null; onAtras: (() => void) | null; marco: Marco }) {
  const [fondo, setFondo] = useState('');
  const [vacia, setVacia] = useState(false);
  const [nombre, setNombre] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const cuanto = vacia ? 0 : cuantoDice(fondo);

  function abrir() {
    const suyo = nombre.trim();
    if (otras.length > 0 && (suyo === '' || otras.some((o) => o.toLocaleLowerCase('es') === suyo.toLocaleLowerCase('es')))) return setProblema(ES.caja.faltaNombre);
    if (cuanto === null) return setProblema(ES.caja.faltaFondo);
    setProblema(onAbrir(cuanto, otras.length > 0 ? suyo : null));
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {otras.length > 0 && (
        <Campo
          label={ES.caja.nombre}
          placeholder={ES.caja.nombreEjemplo}
          value={nombre}
          maxLength={30}
          autoCapitalize="sentences"
          onChangeText={(t) => {
            setNombre(t);
            setProblema(null);
          }}
        />
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Campo
          label={ES.caja.fondo}
          placeholder={ES.caja.fondoEjemplo}
          value={vacia ? '' : fondo}
          {...numeros}
          onSubmitEditing={conEnter(abrir)}
          onChangeText={(t) => {
            setFondo(t);
            setVacia(false);
            setProblema(null);
          }}
        />
        <Text style={quieto}>{ES.caja.fondoAyuda}</Text>
        <View style={{ flexDirection: 'row' }}>
          <Ficha
            texto={ES.caja.sinFondo}
            on={vacia}
            disabled={false}
            onPress={() => {
              setVacia(!vacia);
              setProblema(null);
            }}
          />
        </View>
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" label={ES.caja.abrir} onPress={abrir} />
    </>
  );
  return marco({ titulo: otras.length > 0 ? ES.caja.abrirOtra : ES.caja.abrir, cuerpo, pie, atras: onAtras });
}

export function MoverDinero({ que, onListo, onAtras, marco }: { que: QueMueve; onListo: (m: Omit<MovimientoNuevo, 'id'>) => void; onAtras: () => void; marco: Marco }) {
  const [cuanto, setCuanto] = useState('');
  const [porque, setPorque] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const monto = cuantoDice(cuanto);
  const dicho = que === 'entrada' ? ES.caja.meter : ES.caja.sacar;
  const titulo = que === 'entrada' ? ES.caja.entrada : ES.caja.retiro;

  function listo() {
    if (monto === null || monto === 0) return setProblema(ES.caja.faltaMonto);
    if (porque === '') return setProblema(ES.caja.faltaMotivo);
    if (pareceCuenta(porque)) return setProblema(ES.caja.sinCuentas);
    onListo({ que, monto, porque });
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Campo
        label={ES.caja.cuanto}
        placeholder={ES.caja.cuantoEjemplo}
        value={cuanto}
        autoFocus
        {...numeros}
        onChangeText={(t) => {
          setCuanto(t);
          setProblema(null);
        }}
      />
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...quieto, fontWeight: '600' }}>{ES.caja.porque}</Text>
        <Motivos
          etiqueta={ES.caja.porque}
          motivos={ES.caja.motivos[que]}
          onDicho={(p) => {
            setPorque(p);
            setProblema(null);
          }}
        />
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" label={monto === null || monto === 0 ? titulo : dicho(formatMXN(monto))} onPress={listo} />
    </>
  );
  return marco({ titulo, cuerpo, pie, atras: onAtras });
}

/**
 * `cual`: whose count and of which till, to find it again half done (`@/lib/aMedias`). `porTotal`: it opens on the one box for what there
 * is, and piece by piece is a tap away; who works alone counts as she always did.
 */
export function ContarCaja({ cual, porTotal, onListo, onAtras, marco }: { cual: string; porTotal: boolean; onListo: (c: Omit<ConteoNuevo, 'id'>) => void; onAtras: () => void; marco: Marco }) {
  const grande = useLetraGrande();
  const [estaba, setEstaba] = useState(() => {
    const suyo = leerAMedias(`conteo:${cual}`, new Date());
    const contando = contandoOf(suyo?.que);
    return suyo === null || contando === null ? null : { contando, en: suyo.en };
  });
  const [{ piezas, total, nota }, setContando] = useState(estaba?.contando ?? (porTotal ? { ...SIN_CONTAR, total: '' } : SIN_CONTAR));
  const poner = (parte: Partial<Contando>) => {
    // Written as she types, not when it is drawn: the phone may close the app at any moment.
    const queda = { piezas, total, nota, ...parte };
    guardarAMedias(`conteo:${cual}`, algoContado(queda) ? queda : null, new Date());
    setContando(queda);
  };
  const [problema, setProblema] = useState<string | null>(null);
  const suma = sumaDe(piezas);
  // Nothing typed is not a count of zero: she says it.
  const algo = BILLETES.some((b) => (piezas[b] ?? '').trim() !== '');
  const contado = total !== null ? cuantoDice(total) : algo ? suma : null;

  function listo(cierra: boolean) {
    if (total === null && suma === null) return setProblema(ES.caja.piezasMal);
    if (total !== null && total.trim() !== '' && contado === null) return setProblema(ES.caja.totalMal(formatMXN(LO_MAS)));
    if (contado !== null && contado > LO_MAS) return setProblema(ES.cobrar.hasta(formatMXN(LO_MAS)));
    if (contado === null) return setProblema(ES.caja.faltaContar);
    if (pareceCuenta(nota)) return setProblema(ES.caja.sinCuentas);
    guardarAMedias(`conteo:${cual}`, null, new Date());
    onListo({ contado, cierra, nota: nota.trim() === '' ? null : nota.trim() });
  }

  const filas: number[][] = [];
  const columnas = grande ? 1 : 2;
  // Down each column, as she sorts them: the bills first.
  const alto = Math.ceil(BILLETES.length / columnas);
  for (let i = 0; i < alto; i += 1) filas.push(Array.from({ length: columnas }, (_, c) => BILLETES[c * alto + i] ?? 0));
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {estaba !== null && (
        <View style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.caja.seguias(clockOf(estaba.en))}</Text>
          <View style={{ flexDirection: 'row' }}>
            <Enlace
              texto={ES.caja.deNuevo}
              onPress={() => {
                poner(porTotal ? { ...SIN_CONTAR, total: '' } : SIN_CONTAR);
                setEstaba(null);
                setProblema(null);
              }}
            />
          </View>
        </View>
      )}
      {total === null ? (
        <View style={{ gap: SIZE.space }}>
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.caja.contarAyuda}</Text>
          {filas.map((fila) => (
            <View key={fila[0]} style={{ flexDirection: 'row', gap: SIZE.space }}>
              {fila.map((valor) =>
                valor === 0 ? (
                  <View key="hueco" style={{ flex: 1 }} />
                ) : (
                  <Campo
                    key={valor}
                    grows
                    label={formatMXN(valor)}
                    accessibilityLabel={ES.caja.piezas(formatMXN(valor))}
                    value={piezas[valor] ?? ''}
                    maxLength={4}
                    keyboardType="number-pad"
                    inputMode="numeric"
                    autoComplete="off"
                    onChangeText={(t) => {
                      poner({ piezas: { ...piezas, [valor]: t } });
                      setProblema(null);
                    }}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      ) : (
        <Campo
          label={ES.caja.total}
          value={total}
          autoFocus
          {...numeros}
          onChangeText={(t) => {
            poner({ total: t });
            setProblema(null);
          }}
        />
      )}
      <View>
        <Enlace
          texto={total === null ? ES.caja.unTotal : ES.caja.porPiezas}
          onPress={() => {
            poner({ total: total === null ? '' : null });
            setProblema(null);
          }}
        />
      </View>
      <Campo label={ES.caja.nota} placeholder={ES.caja.notaEjemplo} value={nota} maxLength={200} onChangeText={(t) => poner({ nota: t })} />
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      {contado !== null && total === null && (
        <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: SIZE.space, borderRadius: ESQUINA.hoja }}>
          <Text style={quieto}>{ES.caja.van}</Text>
          <Text style={{ ...letraNumero(SIZE), color: PALETTE.tinta }}>{formatMXN(contado)}</Text>
        </View>
      )}
      <BotonLleno variante="principal" label={contado === null ? ES.caja.contar : ES.caja.cerrar(formatMXN(contado))} onPress={() => listo(true)} />
      <BotonLleno label={ES.caja.soloConteo} onPress={() => listo(false)} />
    </>
  );
  return marco({ titulo: ES.caja.contarTitulo, cuerpo, pie, atras: onAtras });
}
