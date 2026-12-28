import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { PROVEEDOR_MAXIMO, type CompraNueva, type Proveedor } from '@/api/compras';
import { NOMBRE_MAXIMO, type Insumo, type Insumos } from '@/api/insumos';
import { parsePesos } from '@/api/listing';
import { formatMXN } from '@/format/mxn';
import { compraDe, compraTexto, cuantoSeCompro, llevaTelefono, medidasPara, paraComprar, proveedoresPara, queSeCompro, renglonNuevo, sumaDe, type Borrador, type CompraVista, type RenglonEscrito } from '@/lib/compras';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { mideDe } from '@/lib/insumos';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { Enlace, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT SHE DOES WITH WHAT SHE BUYS, a step each: writes one, reads one and takes it back, and changes a supplier's name. Card 185
// of the board, on `0141`. NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/compras`'.
//
// ⚠️ A PURCHASE IS A FEW TAPS: what was bought, and *Guardar*. How much and at what price open under each one, if she wants.
// ============================================================================

const numeros = { keyboardType: 'decimal-pad', inputMode: 'decimal', autoComplete: 'off' } as const;
const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;
const hoja = { borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie } as const;

const Titulo = ({ children }: { children: string }) => <Text style={{ ...quieto, fontWeight: '600' }}>{children}</Text>;
const Problema = ({ children }: { children: string }) => (
  <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
    {children}
  </Text>
);

export function CompraNuevaPaso({
  borrador: b,
  onBorrador,
  insumos,
  lugar,
  proveedores,
  alFinal = null,
  onGuardar,
  onAtras,
  marco,
}: {
  borrador: Borrador;
  onBorrador: (b: Borrador) => void;
  insumos: Insumos;
  lugar: string;
  proveedores: readonly Proveedor[];
  /** On a phone, the way to those bought before. */
  alFinal?: ReactNode;
  onGuardar: (c: CompraNueva) => void;
  onAtras: (() => void) | null;
  marco: Marco;
}) {
  const [busca, setBusca] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const { falta, otros, mas, suelto } = paraComprar(insumos, lugar, b.renglones, busca);
  const { suma, completa } = sumaDe(b.renglones);
  const total = b.total.trim() === '' ? (completa ? suma : null) : parsePesos(b.total);
  const suyos = proveedoresPara(proveedores, b.proveedor).filter((p) => p.nombre !== b.proveedor);

  const poner = (algo: Partial<Borrador>) => {
    setProblema(null);
    onBorrador({ ...b, ...algo });
  };
  const quitar = (id: string) => poner({ renglones: b.renglones.filter((r) => r.id !== id) });
  const cambiar = (id: string, algo: Partial<RenglonEscrito>) => poner({ renglones: b.renglones.map((r) => (r.id === id ? { ...r, ...algo } : r)) });
  function agregar(que: Insumo | string) {
    setBusca('');
    poner({ renglones: [...b.renglones, renglonNuevo(newId(), que)] });
  }
  function tocar(i: Insumo) {
    const estaba = b.renglones.find((r) => r.insumo === i.id);
    if (estaba === undefined) agregar(i);
    else quitar(estaba.id);
  }

  function guardar() {
    const que = compraDe(b, lugar, newId());
    if ('falta' in que) return setProblema(que.falta);
    onGuardar(que.compra);
  }

  const fichas = (cuales: readonly Insumo[]) => (
    <View style={fila}>
      {cuales.map((i) => (
        <Ficha key={i.id} texto={i.nombre} papel="checkbox" on={b.renglones.some((r) => r.insumo === i.id)} disabled={false} onPress={() => tocar(i)} />
      ))}
    </View>
  );
  const primero = otros.find((i) => !b.renglones.some((r) => r.insumo === i.id));
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {falta.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Titulo>{ES.compras.faltaba}</Titulo>
          {fichas(falta)}
        </View>
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Campo
          label={falta.length > 0 ? ES.compras.otraCosa : ES.compras.queCompraste}
          placeholder={falta.length > 0 ? undefined : ES.compras.otraCosa}
          value={busca}
          maxLength={NOMBRE_MAXIMO}
          autoCapitalize="sentences"
          autoComplete="off"
          autoCorrect={false}
          onSubmitEditing={conEnter(() => (suelto === null || otros.length === 1 ? (primero === undefined ? undefined : agregar(primero)) : agregar(suelto)))}
          onChangeText={(t) => {
            setBusca(t);
            setProblema(null);
          }}
        />
        {suelto !== null && <Enlace texto={ES.compras.suelto(suelto)} onPress={() => agregar(suelto)} />}
        {(falta.length === 0 || busca.trim() !== '') && otros.length > 0 && (
          <>
            {fichas(otros)}
            {mas > 0 && <Text style={quieto}>{ES.recetas.hayMas(mas)}</Text>}
          </>
        )}
      </View>
      {b.renglones.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Titulo>{ES.compras.siQuieres}</Titulo>
          <View style={hoja}>
            {b.renglones.map((r, n) => (
              <UnRenglon key={r.id} renglon={r} primero={n === 0} abierto={abierto === r.id} onAbrir={() => setAbierto(abierto === r.id ? null : r.id)} onCambio={(algo) => cambiar(r.id, algo)} onQuitar={() => quitar(r.id)} />
            ))}
          </View>
        </View>
      )}
      {b.renglones.length > 0 && (
        <>
          <View style={{ gap: SIZE.rowGap }}>
            <Campo label={ES.compras.aQuien} placeholder={ES.compras.aQuienEjemplo} value={b.proveedor} maxLength={PROVEEDOR_MAXIMO} autoCapitalize="words" autoComplete="off" autoCorrect={false} onChangeText={(t) => poner({ proveedor: t })} />
            {suyos.length > 0 && (
              <View style={fila}>
                {suyos.map((p) => (
                  <Ficha key={p.id} texto={p.nombre} on={false} disabled={false} onPress={() => poner({ proveedor: p.nombre })} />
                ))}
              </View>
            )}
          </View>
          <View style={{ gap: SIZE.rowGap }}>
            <Campo label={ES.compras.total} placeholder={completa && suma > 0 ? formatMXN(suma) : undefined} value={b.total} {...numeros} onChangeText={(t) => poner({ total: t })} />
            {b.iva === null ? <Enlace texto={ES.compras.ponerIva} onPress={() => poner({ iva: '' })} /> : <Campo label={ES.compras.iva} value={b.iva} {...numeros} onChangeText={(t) => poner({ iva: t })} />}
          </View>
        </>
      )}
      {alFinal}
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" label={total === null || total === 0 ? ES.compras.guardar : ES.compras.guardarDe(formatMXN(total))} onPress={guardar} />
    </>
  );
  return marco({ titulo: ES.compras.nueva, cuerpo, pie, atras: onAtras });
}

/** One of them: its name, and how much and at what price once she opens it. */
function UnRenglon({ renglon: r, primero, abierto, onAbrir, onCambio, onQuitar }: { renglon: RenglonEscrito; primero: boolean; abierto: boolean; onAbrir: () => void; onCambio: (algo: Partial<RenglonEscrito>) => void; onQuitar: () => void }) {
  const grande = useLetraGrande();
  const dicho = [
    r.cuanto.trim() === '' ? null : [r.bultos === null || r.bultos.trim() === '' ? null : `${r.bultos} ×`, r.cuanto, r.unidad === null ? null : ES.insumos.unidad[r.unidad].toLocaleLowerCase('es')].filter((x) => x !== null).join(' '),
    r.pagado.trim() === '' ? null : `$${r.pagado.replace(/^\s*\$/, '')}`,
  ].filter((x) => x !== null);
  const caja = grande ? null : ({ flexGrow: 1, flexBasis: 120 } as const);
  return (
    <View style={{ paddingLeft: SIZE.space, paddingBottom: abierto ? SIZE.space : SIZE.rowGap / 2, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dicho.length === 0 ? ES.compras.ponerCuantoDe(r.nombre) : `${ES.compras.cambiarDe(r.nombre)}: ${dicho.join(', ')}`}
          accessibilityState={{ expanded: abierto }}
          onPress={onAbrir}
          style={({ pressed }) => ({ flex: 1, minHeight: SIZE.tapTarget, justifyContent: 'center', paddingVertical: SIZE.rowGap / 2, opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ ...texto, fontWeight: '600' }}>{r.nombre}</Text>
          <Text style={{ ...quieto, ...(dicho.length === 0 ? { fontWeight: '700', color: PALETTE.accion } : null) }}>{dicho.length > 0 ? dicho.join(' · ') : ES.compras.ponerCuanto}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={ES.compras.quitarla(r.nombre)} onPress={onQuitar} style={{ minWidth: SIZE.tapTarget, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' }}>
          <Icono name="close" size={20} color={PALETTE.tintaApagada} />
        </Pressable>
      </View>
      {abierto && (
        <View style={{ gap: SIZE.space, paddingRight: SIZE.space }}>
          <View style={grande ? { gap: SIZE.rowGap } : fila}>
            {r.bultos !== null && (
              <View style={caja}>
                <Campo label={ES.compras.cuantosPaquetes} accessibilityLabel={`${ES.compras.cuantosPaquetes} ${r.nombre}`} value={r.bultos} keyboardType="number-pad" inputMode="numeric" autoComplete="off" autoFocus onChangeText={(bultos) => onCambio({ bultos })} />
              </View>
            )}
            <View style={caja}>
              <Campo label={r.bultos === null ? ES.compras.cuanto : ES.compras.cadaUno} accessibilityLabel={ES.compras.cuantoDe(r.nombre)} value={r.cuanto} {...numeros} mide={mideDe(r.unidad)} autoFocus={r.bultos === null} onChangeText={(cuanto) => onCambio({ cuanto })} />
            </View>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.compras.enQueDe(r.nombre)} style={fila}>
            {medidasPara(r).map((u) => (
              <Ficha key={u} texto={ES.insumos.unidad[u]} on={u === r.unidad} disabled={false} onPress={() => onCambio({ unidad: u })} />
            ))}
          </View>
          <Campo label={ES.compras.pagaste} accessibilityLabel={ES.compras.pagasteDe(r.nombre)} value={r.pagado} {...numeros} onSubmitEditing={conEnter(onAbrir)} onChangeText={(pagado) => onCambio({ pagado })} />
          <Enlace texto={r.bultos === null ? ES.compras.porPaquete : ES.compras.sinPaquete} onPress={() => onCambio({ bultos: r.bultos === null ? '' : null })} />
        </View>
      )}
    </View>
  );
}

/** One of those bought before, in the list. */
export function FilaDeCompra({ compra: c, ahora, primero, abierta, onAbrir }: { compra: CompraVista; ahora: Date; primero: boolean; abierta: boolean; onAbrir: () => void }) {
  const { titulo, monto, detalle } = compraTexto(c, ahora);
  const quitada = c.quitada !== null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[ES.compras.abrir(titulo), monto, detalle].filter((x) => x !== null).join('. ')}
      accessibilityState={{ selected: abierta }}
      onPress={onAbrir}
      style={({ pressed }) => ({ gap: 2, padding: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
        <Text style={{ ...texto, flexShrink: 1, fontWeight: '600', color: quitada ? PALETTE.tintaApagada : abierta ? PALETTE.accion : PALETTE.tinta }}>{titulo}</Text>
        {monto !== null && <Text style={{ ...texto, fontWeight: '600', fontVariant: ['tabular-nums'], color: quitada ? PALETTE.tintaApagada : PALETTE.tinta, textDecorationLine: quitada ? 'line-through' : 'none' }}>{monto}</Text>}
      </View>
      <Text style={{ ...quieto, ...(c.espera !== undefined ? { color: PALETTE.marca } : null) }}>{detalle}</Text>
    </Pressable>
  );
}

/** One of them, whole. */
export function UnaCompra({ compra: c, ahora, busy, onQuitar, onAtras, marco }: { compra: CompraVista; ahora: Date; busy: boolean; onQuitar: () => Promise<string | null>; onAtras: () => void; marco: Marco }) {
  const [pregunta, setPregunta] = useState(false);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.25 }}>
      <View style={{ ...hoja, gap: 4, padding: SIZE.space }}>
        {c.montos ? (
          <Text style={c.total === null ? { ...texto, fontWeight: '600' } : { ...letraNumero(SIZE), color: PALETTE.tinta }}>{c.total === null ? ES.compras.totalNoDicho : formatMXN(c.total)}</Text>
        ) : (
          <Text style={texto}>{ES.compras.sinMontos}</Text>
        )}
        {c.iva !== null && <Text style={quieto}>{ES.compras.ivaFue(formatMXN(c.iva))}</Text>}
        <Text style={{ ...quieto, ...(c.espera !== undefined ? { color: PALETTE.marca } : null) }}>{c.espera !== undefined ? ES.compras.porEnviar : [momentOf(c.en, ahora), c.quien].filter((x) => x !== null).join(' · ')}</Text>
        {c.quitada !== null && <Text style={{ ...quieto, color: PALETTE.error }}>{ES.compras.laQuito(c.quitada.quien, momentOf(c.quitada.en, ahora))}</Text>}
      </View>
      <View style={hoja}>
        {c.renglones.map((r, n) => {
          const cuanto = cuantoSeCompro(r);
          return (
            <View key={r.id} accessible style={{ gap: 2, padding: SIZE.space, borderTopWidth: n === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
                <Text style={{ ...texto, flexShrink: 1, fontWeight: '600' }}>{r.nombre}</Text>
                {r.pagado !== null && <Text style={{ ...texto, fontVariant: ['tabular-nums'] }}>{formatMXN(r.pagado)}</Text>}
              </View>
              {cuanto !== null && <Text style={quieto}>{cuanto}</Text>}
            </View>
          );
        })}
      </View>
      {c.sePuedeQuitar && (
        <View>
          <Enlace apagado texto={ES.compras.quitar} onPress={() => setPregunta(true)} />
        </View>
      )}
      <HojaConfirmar
        visible={pregunta}
        titulo={ES.compras.quitarTitulo}
        texto={c.espera !== undefined ? ES.compras.quitarEsperaTexto : ES.compras.quitarTexto}
        confirmar={ES.compras.quitar}
        confirmando={ES.compras.quitando}
        cancelar={ES.compras.mejorNo}
        ocupado={busy}
        onConfirmar={async () => {
          const fallo = await onQuitar();
          if (fallo === null) setPregunta(false);
          return fallo;
        }}
        onCerrar={() => setPregunta(false)}
      />
    </View>
  );
  return marco({ titulo: c.proveedor ?? queSeCompro(c), cuerpo, pie: null, atras: onAtras });
}

/** Another name for a supplier, or off the list. */
export function UnProveedor({ proveedor: p, busy, onGuardar, onAtras, marco }: { proveedor: Proveedor; busy: boolean; onGuardar: (p: Proveedor, guardado: boolean) => Promise<string | null>; onAtras: () => void; marco: Marco }) {
  const [nombre, setNombre] = useState(p.nombre);
  const [problema, setProblema] = useState<string | null>(null);
  const dicho = nombre.trim().replace(/\s+/g, ' ');
  async function guardar() {
    if (busy) return;
    if (dicho === '') return setProblema(ES.compras.faltaNombre);
    if (llevaTelefono(dicho)) return setProblema(ES.compras.sinTelefono);
    setProblema(await onGuardar({ id: p.id, nombre: dicho }, false));
  }
  const cuerpo = (
    <View style={{ gap: SIZE.space }}>
      <Campo
        label={ES.compras.nombre}
        value={nombre}
        maxLength={PROVEEDOR_MAXIMO}
        autoCapitalize="words"
        onSubmitEditing={conEnter(() => void guardar())}
        onChangeText={(t) => {
          setNombre(t);
          setProblema(null);
        }}
      />
      <Text style={quieto}>{ES.compras.proveedorAyuda}</Text>
      <Enlace apagado texto={ES.compras.quitarProveedor} onPress={() => void (busy ? undefined : onGuardar(p, true).then(setProblema))} />
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" busy={busy} label={busy ? ES.compras.guardando : ES.compras.guardarProveedor} onPress={() => void guardar()} />
    </>
  );
  return marco({ titulo: ES.compras.cambiarProveedor, cuerpo, pie, atras: onAtras });
}
