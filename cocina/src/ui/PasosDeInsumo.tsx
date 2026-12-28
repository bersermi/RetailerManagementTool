import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { INSUMOS_MAXIMO, NOMBRE_MAXIMO, type CambiosDeInsumos, type Dicho, type EnLugar, type EstadoDeInsumo, type Insumo, type Insumos, type Unidad } from '@/api/insumos';
import { useAnotado } from '@/api/hooks';
import type { QueNoHay } from '@/api/platillos';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { pareceCuenta } from '@/lib/caja';
import { compartirTexto, seCopia } from '@/lib/compartirTexto';
import { LAS_UNIDADES, anotadoTexto, cantidadTexto, cuantoDice, cuantoTexto, debiaTexto, dichoTexto, enSuLista, enUnidad, enVentasTexto, listaParaMandar, mideDe, loQueFalta, nombresDe, paraAgregar, type LoLleva } from '@/lib/insumos';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cifra } from '@/ui/Cifra';
import { Ficha } from '@/ui/Ficha';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { Grupo } from '@/ui/Grupo';
import { Motivos } from '@/ui/Motivos';
import { Enlace, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT SHE DOES WITH HER SUPPLIES, a step each: writes her list, says how one stands, counts it, writes what came in or went
// out, changes it, reads what was said of it, and sends what is missing. Cards 203 and 204 of the board, on `0131`.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/insumos`'.
// ============================================================================

const numeros = { keyboardType: 'decimal-pad', inputMode: 'decimal', autoComplete: 'off' } as const;
const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;

const Problema = ({ children }: { children: string }) => (
  <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
    {children}
  </Text>
);

const COLOR: Readonly<Record<EstadoDeInsumo, { readonly tinta: string; readonly fondo: string }>> = {
  hay: { tinta: PALETTE.accion, fondo: PALETTE.accionSuave },
  poco: { tinta: PALETTE.marca, fondo: PALETTE.marcaSuave },
  no_hay: { tinta: PALETTE.error, fondo: PALETTE.errorSuave },
};

/** Hay, queda poco, no hay: one tap. */
export function Estados({ nombre, estado, onDecir }: { nombre: string; estado: EstadoDeInsumo | null; onDecir: (e: EstadoDeInsumo) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={ES.insumos.comoEsta(nombre)} style={fila}>
      {(['hay', 'poco', 'no_hay'] as const).map((e) => (
        <Ficha key={e} texto={ES.insumos.estado[e]} on={estado === e} colores={COLOR[e]} disabled={false} onPress={() => onDecir(e)} />
      ))}
    </View>
  );
}

/** Several at once: written one a line, or tapped among the usual ones. */
export function AgregarInsumos({ insumos, busy, onGuardar, onAtras, marco }: { insumos: Insumos; busy: boolean; onGuardar: (c: CambiosDeInsumos) => Promise<string | null>; onAtras: (() => void) | null; marco: Marco }) {
  const [escrito, setEscrito] = useState('');
  const [tocados, setTocados] = useState<readonly string[]>([]);
  const [problema, setProblema] = useState<string | null>(null);
  const suyos = enSuLista(insumos);
  const nuevos = paraAgregar(insumos, nombresDe([escrito, ...tocados].join('\n')), newId);
  const sugeridos = ES.insumos.sugeridos.filter((s) => paraAgregar(insumos, [s], () => s).length > 0);

  async function guardar() {
    if (busy) return;
    if (nombresDe([escrito, ...tocados].join('\n')).length === 0) return setProblema(ES.insumos.faltaEscribir);
    if (nuevos.length === 0) return setProblema(ES.insumos.yaEstaban);
    const largo = nuevos.find((i) => i.nombre.length > NOMBRE_MAXIMO);
    if (largo !== undefined) return setProblema(ES.insumos.muyLargo(`${largo.nombre.slice(0, 20)}…`));
    if (suyos.length + nuevos.length > INSUMOS_MAXIMO) return setProblema(ES.insumos.sonMuchos(INSUMOS_MAXIMO));
    setProblema(await onGuardar({ insumos: nuevos, minimos: [] }));
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {suyos.length === 0 && <Text style={texto}>{ES.insumos.vacia}</Text>}
      <Campo
        label={ES.insumos.escribe}
        placeholder={ES.insumos.escribeEjemplo}
        value={escrito}
        multiline
        returnKeyType="default"
        autoCapitalize="sentences"
        alto={SIZE.tapTarget * 2.5}
        onChangeText={(t) => {
          setEscrito(t);
          setProblema(null);
        }}
      />
      {sugeridos.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={{ ...quieto, fontWeight: '600' }}>{ES.insumos.comunes}</Text>
          <View style={fila}>
            {sugeridos.map((s) => (
              <Ficha
                key={s}
                texto={s}
                papel="checkbox"
                on={tocados.includes(s)}
                disabled={busy}
                onPress={() => {
                  setTocados(tocados.includes(s) ? tocados.filter((x) => x !== s) : [...tocados, s]);
                  setProblema(null);
                }}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" busy={busy} label={busy ? ES.insumos.guardando : ES.insumos.guardar(nuevos.length)} onPress={() => void guardar()} />
    </>
  );
  return marco({ titulo: ES.insumos.agregar, cuerpo, pie, atras: onAtras });
}

/** One of them: how it stands, and what can be done with it. */
export function UnInsumo({
  insumo: i,
  aqui: l,
  cambia,
  ahora,
  llevan,
  onHay,
  onDecir,
  onMerma,
  onIr,
  onAtras,
  marco,
}: {
  insumo: Insumo;
  aqui: EnLugar;
  cambia: boolean;
  ahora: Date;
  /** What she sells that takes it. */
  llevan: readonly LoLleva[];
  onHay: (que: QueNoHay, id: string, hay: boolean) => void;
  onDecir: (e: EstadoDeInsumo) => void;
  onMerma: () => void;
  onIr: (a: 'conteo' | 'entrada' | 'salida' | 'cambiar' | 'anotado') => void;
  onAtras: () => void;
  marco: Marco;
}) {
  const dicho = dichoTexto(l, ahora);
  const enVentas = i.porCantidad ? enVentasTexto({ ...l, unidad: i.unidad }) : [];
  const noHay = l.estado === 'no_hay';
  const apagados = llevan.some((x) => !x.hay);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.25 }}>
      <View accessible accessibilityLiveRegion="polite" style={{ gap: 4, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {i.porCantidad && (l.cantidad === null || (l.real !== null && l.real < 0) ? <Text style={{ ...texto, fontWeight: '700', color: PALETTE.tinta }}>{cuantoTexto(i, l)}</Text> : <Cifra texto={cuantoTexto(i, l)} color={PALETTE.tinta} />)}
        {i.porCantidad && i.unidad !== null && l.real !== null && l.real < 0 && <Text style={{ ...texto, color: PALETTE.marca }}>{ES.insumos.bajoCero(cantidadTexto(-l.real, i.unidad))}</Text>}
        {l.estado !== null && <Text style={{ ...texto, fontWeight: '700', color: COLOR[l.estado].tinta }}>{ES.insumos.estado[l.estado]}</Text>}
        <Text style={quieto}>{dicho ?? ES.insumos.sinDecir}</Text>
        {i.porCantidad && i.unidad !== null && l.minimo !== null && <Text style={quieto}>{ES.insumos.minimo(cantidadTexto(l.minimo, i.unidad))}</Text>}
        {enVentas.length > 0 && <Text style={quieto}>{[ES.insumos.desdeElConteo, ...enVentas].join('\n')}</Text>}
      </View>
      <Estados nombre={i.nombre} estado={l.estado} onDecir={onDecir} />
      {i.porCantidad && l.cantidad !== null && (
        <View style={fila}>
          <View style={{ flexGrow: 1, flexBasis: 130 }}>
            <BotonLleno icon="plus" label={ES.insumos.entrada} onPress={() => onIr('entrada')} />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 130 }}>
            <BotonLleno icon="minus" label={ES.insumos.salida} onPress={() => onIr('salida')} />
          </View>
        </View>
      )}
      {/* ⚠️ She says it of each: a dish is never taken off sale by itself, since she may have more of it made, or do without. */}
      {(noHay || apagados) && llevan.length > 0 ? (
        <View style={{ gap: SIZE.rowGap }}>
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={{ ...texto, fontWeight: '700' }}>
              {noHay ? ES.insumos.yaNoSalen(i.nombre) : ES.insumos.vuelvenASalir}
            </Text>
            <Text style={quieto}>{noHay ? ES.insumos.yaNoSalenAyuda : ES.insumos.vuelvenASalirAyuda}</Text>
          </View>
          <Grupo>
            {llevan
              .filter((x) => noHay || !x.hay)
              .map((x) => (
                <FilaInterruptor key={x.id} icono="silverware-fork-knife" titulo={x.nombre} detalle={x.hay ? null : ES.insumos.hoyYaNoHay} encendido={x.hay} onCambiar={(hay) => onHay(x.que, x.id, hay)} />
              ))}
          </Grupo>
        </View>
      ) : (
        llevan.length > 0 && <Text style={quieto}>{ES.insumos.loLlevan(llevan.map((x) => x.nombre).join(', '))}</Text>
      )}
      {i.porCantidad && i.usadoEn.length > 0 && <Text style={quieto}>{ES.insumos.apartadosNo}</Text>}
      <View>
        <Enlace texto={ES.insumos.seTiro} onPress={onMerma} />
        {cambia && <Enlace texto={ES.insumos.cambiar} onPress={() => onIr('cambiar')} />}
        {cambia && <Enlace texto={ES.insumos.verAnotado} onPress={() => onIr('anotado')} />}
      </View>
    </View>
  );
  return marco({ titulo: i.nombre, cuerpo, pie: i.porCantidad ? <BotonLleno variante="principal" label={ES.insumos.contar} onPress={() => onIr('conteo')} /> : null, atras: onAtras });
}

/** How much there is, or how much came in or went out. ⚠️ While she counts, nothing says what there should be. */
export function CuantoDeInsumo({ insumo: i, unidad, que, onListo, onAtras, marco }: { insumo: Insumo; unidad: Unidad; que: 'conteo' | 'entrada' | 'salida'; onListo: (d: Dicho) => void; onAtras: () => void; marco: Marco }) {
  const [escrito, setEscrito] = useState('');
  const [en, setEn] = useState<Unidad>(unidad);
  const [porque, setPorque] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const cuanto = cuantoDice(escrito, en);
  // Bought by the kilo and used by the gram: either, while they measure the same.
  const medidas = LAS_UNIDADES.filter((u) => enUnidad(1, u, unidad) !== null);
  const titulo = { conteo: ES.insumos.contarTitulo, entrada: ES.insumos.entradaTitulo, salida: ES.insumos.salidaTitulo }[que](i.nombre);

  function listo() {
    if (cuanto === null) return setProblema(ES.insumos.faltaCuanto);
    if (que !== 'conteo' && cuanto === 0) return setProblema(ES.insumos.faltaCuantoMas);
    if (pareceCuenta(porque)) return setProblema(ES.caja.sinCuentas);
    onListo({ que, cantidad: cuanto, unidad: en, porque: porque === '' ? null : porque });
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Campo
        label={{ conteo: ES.insumos.cuantoHay, entrada: ES.insumos.cuantoEntro, salida: ES.insumos.cuantoSalio }[que]}
        value={escrito}
        autoFocus
        {...numeros}
        mide={mideDe(en)}
        onSubmitEditing={conEnter(listo)}
        onChangeText={(t) => {
          setEscrito(t);
          setProblema(null);
        }}
      />
      {medidas.length > 1 && <Unidades de={medidas} en={en} onElegir={setEn} />}
      {que !== 'conteo' && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={{ ...quieto, fontWeight: '600' }}>{ES.insumos.porque}</Text>
          <Motivos
            etiqueta={ES.insumos.porque}
            motivos={ES.insumos.motivos[que]}
            onDicho={(p) => {
              setPorque(p);
              setProblema(null);
            }}
          />
        </View>
      )}
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" label={cuanto === null ? ES.insumos.guardarCambio : ES.insumos.guardarConteo(cantidadTexto(cuanto, en))} onPress={listo} />
    </>
  );
  return marco({ titulo, cuerpo, pie, atras: onAtras });
}

function Unidades({ de, en, onElegir }: { de: readonly Unidad[]; en: Unidad | null; onElegir: (u: Unidad) => void }) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '600' }}>{ES.insumos.enQue}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.insumos.enQue} style={fila}>
        {de.map((u) => (
          <Ficha key={u} texto={ES.insumos.unidad[u]} on={u === en} disabled={false} onPress={() => onElegir(u)} />
        ))}
      </View>
    </View>
  );
}

/** Its name, whether she counts it and in what, and from how much there is little. */
export function CambiarInsumo({
  insumo: i,
  aqui: l,
  busy,
  onGuardar,
  onQuitar,
  onAtras,
  marco,
}: {
  insumo: Insumo;
  aqui: EnLugar;
  busy: boolean;
  onGuardar: (c: CambiosDeInsumos) => Promise<string | null>;
  onQuitar: () => Promise<string | null>;
  onAtras: () => void;
  marco: Marco;
}) {
  const [nombre, setNombre] = useState(i.nombre);
  const [porCantidad, setPorCantidad] = useState(i.porCantidad);
  const [unidad, setUnidad] = useState<Unidad | null>(i.unidad);
  const [minimo, setMinimo] = useState(l.minimo === null ? '' : String(l.minimo));
  const [problema, setProblema] = useState<string | null>(null);
  const suMinimo = minimo.trim() === '' ? null : cuantoDice(minimo, unidad);
  const otraMedida = i.unidad !== null && unidad !== null && enUnidad(1, i.unidad, unidad) === null && (l.cantidad !== null || l.antes !== null);

  async function guardar() {
    if (busy) return;
    if (nombre.trim() === '') return setProblema(ES.insumos.faltaNombre);
    if (porCantidad && unidad === null) return setProblema(ES.insumos.enQue);
    if (porCantidad && minimo.trim() !== '' && suMinimo === null) return setProblema(ES.insumos.faltaCuanto);
    setProblema(
      await onGuardar({
        insumos: [{ id: i.id, nombre: nombre.trim().replace(/\s+/g, ' '), unidad, porCantidad, guardado: false }],
        minimos: porCantidad ? [{ insumo: i.id, lugar: l.lugar, minimo: suMinimo }] : [],
      }),
    );
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Campo
        label={ES.insumos.nombre}
        value={nombre}
        maxLength={NOMBRE_MAXIMO}
        autoCapitalize="sentences"
        onChangeText={(t) => {
          setNombre(t);
          setProblema(null);
        }}
      />
      <View style={{ borderRadius: ESQUINA.hoja, overflow: 'hidden' }}>
        <FilaInterruptor
          icono="shopping-outline"
          titulo={ES.insumos.llevarCantidad}
          detalle={ES.insumos.llevarCantidadAyuda}
          encendido={porCantidad}
          disabled={busy}
          onCambiar={(si) => {
            setPorCantidad(si);
            setProblema(null);
          }}
        />
      </View>
      {porCantidad && (
        <>
          <Unidades
            de={LAS_UNIDADES}
            en={unidad}
            onElegir={(u) => {
              setUnidad(u);
              setProblema(null);
            }}
          />
          {otraMedida && <Text style={texto}>{ES.insumos.otraMedida}</Text>}
          <Campo
            label={ES.insumos.desdeCuanto}
            value={minimo}
            {...numeros}
            mide={mideDe(unidad)}
            onChangeText={(t) => {
              setMinimo(t);
              setProblema(null);
            }}
          />
        </>
      )}
      <View>
        <Enlace apagado texto={ES.insumos.quitar} onPress={() => void (busy ? undefined : onQuitar().then(setProblema))} />
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" busy={busy} label={busy ? ES.insumos.guardando : ES.insumos.guardarCambio} onPress={() => void guardar()} />
    </>
  );
  return marco({ titulo: ES.insumos.cambiarTitulo, cuerpo, pie, atras: onAtras });
}

/** What was said of it, the latest first. Whoever runs the kitchen. */
export function AnotadoDeInsumo({ kitchenId, insumo: i, lugar, ahora, onAtras, marco }: { kitchenId: string | null; insumo: Insumo; lugar: string; ahora: Date; onAtras: () => void; marco: Marco }) {
  const lectura = useAnotado(kitchenId, i.id, lugar);
  const filas = lectura.data?.pages.flatMap((p) => p.anotado);
  const cuerpo = (
    <View style={{ gap: SIZE.space }}>
      <Text style={{ ...texto, fontWeight: '600' }}>{i.nombre}</Text>
      {filas === undefined ? (
        lectura.isError || lectura.fetchStatus === 'paused' ? (
          <>
            <Text style={texto}>{ES.insumos.anotadoSinLeer}</Text>
            <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
            <ActivityIndicator color={PALETTE.accion} />
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.insumos.anotadoLeyendo}</Text>
          </View>
        )
      ) : filas.length === 0 ? (
        <Text style={texto}>{ES.insumos.anotadoVacio}</Text>
      ) : (
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {filas.map((a, n) => (
            <View key={a.id} accessible style={{ gap: 2, padding: SIZE.space, borderTopWidth: n === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
              <Text style={{ ...texto, fontWeight: '600' }}>{[anotadoTexto(a), a.porque].filter((x) => x !== null).join(' · ')}</Text>
              {debiaTexto(a) !== null && <Text style={{ ...quieto, color: PALETTE.marca }}>{debiaTexto(a)}</Text>}
              {enVentasTexto(a).map((v) => (
                <Text key={v} style={quieto}>
                  {v}
                </Text>
              ))}
              <Text style={quieto}>{[momentOf(a.en, ahora), a.quien].filter((x) => x !== null).join(' · ')}</Text>
            </View>
          ))}
        </View>
      )}
      {lectura.hasNextPage && <BotonLleno label={ES.insumos.verMas} busy={lectura.isFetchingNextPage} onPress={() => void lectura.fetchNextPage()} />}
    </View>
  );
  return marco({ titulo: ES.insumos.anotado, cuerpo, pie: null, atras: onAtras });
}

/** What is missing, as it will be sent. */
export function MandarFalta({ insumos, lugar, cocina, ahora, onAtras, marco }: { insumos: Insumos; lugar: string; cocina: string; ahora: Date; onAtras: () => void; marco: Marco }) {
  const [sin, setSin] = useState<ReadonlySet<string>>(new Set());
  const [dice, setDice] = useState<{ readonly mal: boolean; readonly texto: string } | null>(null);
  const { noHay, poco } = loQueFalta(insumos, lugar);
  const todos = [...noHay, ...poco];
  const lista = listaParaMandar(insumos, lugar, cocina, ahora, sin);

  async function mandar() {
    if (todos.every((i) => sin.has(i.id))) return setDice({ mal: true, texto: ES.insumos.faltaElegir });
    const que = await compartirTexto(lista);
    setDice(que === 'copiado' ? { mal: false, texto: ES.insumos.copiada } : que === 'fallo' ? { mal: true, texto: ES.insumos.noSeCopio } : null);
  }

  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={quieto}>{ES.insumos.faltaAyuda}</Text>
        <View style={fila}>
          {todos.map((i) => (
            <Ficha
              key={i.id}
              texto={i.nombre}
              papel="checkbox"
              on={!sin.has(i.id)}
              disabled={false}
              onPress={() => {
                const otros = new Set(sin);
                if (!otros.delete(i.id)) otros.add(i.id);
                setSin(otros);
                setDice(null);
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text selectable style={texto}>
          {lista}
        </Text>
      </View>
    </View>
  );
  const pie = (
    <>
      {dice !== null && (dice.mal ? <Problema>{dice.texto}</Problema> : <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.accion }}>{dice.texto}</Text>)}
      <BotonLleno variante="principal" icon="share-variant-outline" label={seCopia() ? ES.insumos.copiarLista : ES.insumos.mandarLista} onPress={() => void mandar()} />
    </>
  );
  return marco({ titulo: ES.insumos.faltaTitulo, cuerpo, pie, atras: onAtras });
}
