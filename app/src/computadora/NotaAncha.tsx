// ============================================================================
// COMPRAR AS THE SUPPLIER'S NOTE (card wera-mx/pendientes#67): who delivers, a table with what they bring, and
// the sum beside it to compare with the paper's.
//
// ⚠️ IT FILLS THE PHONE'S BASKET AND NOTHING ELSE: every key is a line of the same cart, and *Registrar* is the
// screen's own `onCommit`. `@/cart/nota` has every figure; this moves the cursor and keeps the boxes.
//
// ⚠️ WHAT SHE TYPED IS FORGOTTEN WHEN THE NOTE IS ANOTHER ONE (`cual`): another supplier, a note recorded or
// emptied, a delivery brought back to correct.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { catalogLine, type CatalogEntry, type UnitFactors } from '@/api/catalog';
import type { Online } from '@/api/connectivity';
import { prefillOf } from '@/api/corrections';
import type { ShopDocument } from '@/api/documents';
import type { ApiMessageKey } from '@/api/errors';
import { useDocuments } from '@/api/hooks';
import type { Typicals } from '@/api/magnitude';
import { memoryFor, memoryState, type MemoryRow, type Provider } from '@/api/providers';
import type { Review } from '@/cart/cart';
import {
  borradorDe,
  conModo,
  conTexto,
  enCajas,
  filasDeNota,
  igualQue,
  renglonDe,
  subieron,
  ultimaDe,
  type Borrador,
  type Borradores,
  type CampoDeNota,
  type DeDonde,
  type Subio,
} from '@/cart/nota';
import { useCart, useCartStore, useCorrects, useTyped } from '@/cart/store';
import { useLlegadas } from '@/cart/useLlegadas';
import { vitrinaDe } from '@/cart/vitrina';
import { CabezaDeNota, FilaDeNota } from '@/computadora/FilaDeNota';
import { ResumenDeNota, type Registrada } from '@/computadora/ResumenDeNota';
import { useAtajos } from '@/lib/atajos';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { NOTA_LADO, cabeLaFotoEnNota } from '@/theme/ventana';
import { Buscador } from '@/ui/Buscador';
import { Separador } from '@/ui/Separador';
import { Vacio } from '@/ui/Vacio';

/** Suppliers one press away; the rest are behind *Más proveedores*. */
const A_LA_VISTA = 8;

export function NotaAncha({
  loading,
  failed,
  online,
  ordered,
  factors,
  typicals,
  providers,
  provider,
  esperando,
  memory,
  bought,
  canRead,
  review,
  missing,
  canBuy,
  cual,
  libre,
  onProveedor,
  onMasProveedores,
  onCommit,
  onVaciar,
}: {
  loading: boolean;
  failed: ApiMessageKey | null;
  online: Online;
  /** The catalog, this supplier's newest first. */
  ordered: readonly CatalogEntry[];
  factors: UnitFactors;
  typicals: Typicals;
  providers: readonly Provider[];
  provider: Provider | null;
  /** What to say while there is no supplier to choose. */
  esperando: string;
  memory: readonly MemoryRow[] | null;
  /** When each product last came from this supplier. */
  bought: Readonly<Record<string, string>>;
  canRead: boolean;
  review: Review | null;
  missing: number;
  canBuy: boolean;
  /** Changes when the note is emptied or recorded. */
  cual: number;
  /** Nothing is open over the screen. */
  libre: boolean;
  onProveedor: (id: string) => void;
  onMasProveedores: () => void;
  onCommit: () => void;
  onVaciar: () => void;
}) {
  const { scale, mode } = useDensity();
  const conFoto = cabeLaFotoEnNota(useWindowDimensions().width, mode);
  const cart = useCart('buy');
  const quotes = useTyped('buy');
  const corrects = useCorrects('buy');
  const llegadas = useLlegadas((state) => state.llegadas);
  const recordar = useLlegadas((state) => state.recordar);
  const setPrice = useCartStore((state) => state.setPrice);
  const setQty = useCartStore((state) => state.setQty);
  const quitar = useCartStore((state) => state.remove);
  const cargar = useCartStore((state) => state.load);
  const { documents } = useDocuments('purchase');
  const providerId = provider?.id ?? null;

  const [typed, setTyped] = useState('');
  const [todos, setTodos] = useState(false);
  const [borradores, setBorradores] = useState<Borradores>({});
  const [registrada, setRegistrada] = useState<Registrada | null>(null);
  const [porConfirmar, setPorConfirmar] = useState<typeof cart | null>(null);
  const confirmando = porConfirmar === cart && cart.length > 0;

  const corrige = corrects?.id ?? null;
  useEffect(() => {
    setBorradores({});
    setTyped('');
    setTodos(false);
  }, [cual, providerId, corrige]);
  // A correction just recorded takes its document away, and what it says stays.
  useEffect(() => setRegistrada(null), [providerId]);
  useEffect(() => {
    if (corrige !== null) setRegistrada(null);
  }, [corrige]);

  const bases = useMemo(() => new Map(cart.map((line) => [line.variantId, line.base])), [cart]);
  const enNota = useMemo(() => new Set(bases.keys()), [bases]);
  const buscando = typed.trim() !== '';
  const encontrados = useMemo(() => (buscando ? vitrinaDe(ordered, typed, null) : null), [buscando, ordered, typed]);
  const filas = useMemo(() => filasDeNota(ordered, encontrados, bought, enNota, todos), [ordered, encontrados, bought, enNota, todos]);
  const importes = useMemo(() => new Map((review?.rows ?? []).map((row) => [row.variantId, row.centavos])), [review]);
  const perdidos = (review?.rows ?? []).filter((row) => row.name === null);
  const anteriorDe = (entry: CatalogEntry) => memoryFor(memory, providerId, entry.id, entry.priceUnit, factors)?.perBase ?? null;

  const ultima = useMemo(() => ultimaDe(documents, providerId), [documents, providerId]);

  // What the row handlers read, so that a key pressed in one row does not draw the other two hundred.
  const ahora = useRef({ borradores, bases, quotes, llegadas, filas, buscando, unica: false, anteriorDe });
  ahora.current = { borradores, bases, quotes, llegadas, filas, buscando, unica: corrects !== null && cart.length === 1, anteriorDe };

  const deDonde = useCallback(
    (entry: CatalogEntry): DeDonde => {
      const now = ahora.current;
      return {
        entry,
        base: now.bases.get(entry.id) ?? 0,
        stored: now.quotes[entry.id],
        anterior: now.anteriorDe(entry),
        llegada: now.llegadas[entry.id],
        factors,
      };
    },
    [factors],
  );

  const poner = useCallback(
    (entry: CatalogEntry, borrador: Borrador, saliendo: boolean) => {
      const de = deDonde(entry);
      setBorradores((antes) => ({ ...antes, [entry.id]: borrador }));
      setRegistrada(null);
      const r = renglonDe(de, borrador);
      if (r.qtyBase === null) {
        // ⚠️ THE ONLY LINE OF A DELIVERY BEING CORRECTED STAYS while its box is empty and she is in it: an empty
        // note corrects nothing, and what she types next would count today instead of on its own day.
        if (de.base > 0 && (saliendo || !ahora.current.unica)) quitar('buy', entry.id);
        return;
      }
      setPrice('buy', entry.id, r.perBase);
      setQty('buy', entry.id, r.qtyBase);
      if (r.pack !== null && r.perBase !== null) recordar(entry.id, borrador.modo, borrador.trae, r.linea);
    },
    [deDonde, quitar, setPrice, setQty, recordar],
  );

  /** Her boxes with the cost made hers: a line taken off and put back must not go back to last time's. */
  const suyo = useCallback(
    (entry: CatalogEntry): Borrador => {
      const de = deDonde(entry);
      const antes = ahora.current.borradores[entry.id] ?? borradorDe(de);
      return antes.costo === null && de.base > 0 && de.stored !== undefined && de.stored !== de.anterior
        ? { ...antes, costo: renglonDe(de, antes).costo }
        : antes;
    },
    [deDonde],
  );

  const cambiar = useCallback(
    (entry: CatalogEntry, campo: CampoDeNota, texto: string) => {
      const r = renglonDe(deDonde(entry), suyo(entry));
      poner(entry, conTexto(r.borrador, campo, texto, r.unidad), false);
    },
    [deDonde, poner, suyo],
  );
  const cambiarModo = useCallback(
    (entry: CatalogEntry) => {
      const r = renglonDe(deDonde(entry), suyo(entry));
      poner(entry, conModo(r, r.borrador.modo === 'paquete' ? 'suelto' : 'paquete', factors), false);
      cajas.current.get(`${entry.id}|cantidad`)?.focus();
    },
    [deDonde, factors, poner, suyo],
  );
  const salir = useCallback(
    (entry: CatalogEntry) => {
      const borrador = ahora.current.borradores[entry.id];
      if (borrador === undefined) return;
      const vacia = borrador.costo === '';
      if (vacia || renglonDe(deDonde(entry), borrador).qtyBase === null) poner(entry, vacia ? { ...borrador, costo: null } : borrador, true);
    },
    [deDonde, poner],
  );
  const sacar = useCallback(
    (id: string) => {
      quitar('buy', id);
      setBorradores((antes) => Object.fromEntries(Object.entries(antes).filter(([one]) => one !== id)));
    },
    [quitar],
  );

  const box = useRef<TextInput>(null);
  const lista = useRef<FlatList<CatalogEntry>>(null);
  const cajas = useRef(new Map<string, TextInput>());
  const guardarCaja = useCallback((id: string, campo: CampoDeNota, caja: TextInput | null) => {
    if (caja === null) cajas.current.delete(`${id}|${campo}`);
    else cajas.current.set(`${id}|${campo}`, caja);
  }, []);
  const mover = useCallback((id: string, campo: CampoDeNota, tecla: 'Enter' | 'ArrowDown' | 'ArrowUp') => {
    const now = ahora.current;
    if (tecla === 'Enter' && campo !== 'costo') {
      cajas.current.get(`${id}|costo`)?.focus();
      return;
    }
    const at = now.filas.findIndex((entry) => entry.id === id) + (tecla === 'ArrowUp' ? -1 : 1);
    const siguiente = now.filas[at];
    if (tecla === 'Enter' && (now.buscando || siguiente === undefined)) {
      setTyped('');
      box.current?.focus();
      return;
    }
    if (siguiente === undefined) return;
    const suya = cajas.current.get(`${siguiente.id}|${tecla === 'Enter' ? 'cantidad' : campo}`) ?? cajas.current.get(`${siguiente.id}|cantidad`);
    suya?.focus();
  }, []);

  function repetir(una: ShopDocument) {
    const nota = igualQue(una, prefillOf(una), ordered);
    for (const { variantId, base } of nota.lines) {
      const entry = ordered.find((one) => one.id === variantId);
      const perBase = nota.quotes[variantId];
      const cajas = entry === undefined || perBase === undefined ? null : enCajas(entry, base, perBase, llegadas[variantId], factors);
      if (cajas !== null) recordar(variantId, 'paquete', cajas.trae, cajas.linea);
    }
    cargar(nota);
    setBorradores({});
    box.current?.focus();
  }

  function registrar() {
    const centavos = review?.basket.centavos ?? 0;
    const lineas = cart.flatMap((line) => {
      const entry = ordered.find((one) => one.id === line.variantId);
      return entry === undefined ? [] : [{ entry, perBase: quotes[entry.id], anterior: anteriorDe(entry) }];
    });
    const caras: readonly Subio[] = subieron(lineas, factors);
    onCommit();
    // Refused, the note is still there.
    if (useCartStore.getState().carts.buy.length > 0) return;
    setRegistrada({ centavos, cuantos: lineas.length, subieron: caras });
    box.current?.focus();
  }

  function elegir(id: string) {
    onProveedor(id);
    box.current?.focus();
  }

  function pedir() {
    const falta = cart.find((line) => quotes[line.variantId] === undefined);
    if (missing > 0 && falta !== undefined) {
      // Its row may be far down, or behind a search: brought in first, then the cursor.
      setTyped('');
      setTimeout(() => {
        const at = ahora.current.filas.findIndex((entry) => entry.id === falta.variantId);
        if (at < 0) return;
        lista.current?.scrollToIndex({ index: at, viewPosition: 0.5, animated: false });
        setTimeout(() => cajas.current.get(`${falta.variantId}|costo`)?.focus(), 100);
      }, 0);
      return;
    }
    if (canBuy) setPorConfirmar(useCartStore.getState().carts.buy);
  }

  useAtajos(libre, box, ({ key, donde, conTab }) => {
    if (key === 'F12') {
      pedir();
      return true;
    }
    if (!confirmando) return false;
    if (key === 'Escape') {
      setPorConfirmar(null);
      box.current?.focus();
      return true;
    }
    if (key !== 'Enter' || donde === 'otra' || conTab || (donde === 'buscador' && buscando)) return false;
    registrar();
    return true;
  });

  const alaVista = providers.length <= A_LA_VISTA + 1 ? providers : providers.slice(0, A_LA_VISTA);
  const chips = provider === null || alaVista.some((one) => one.id === provider.id) ? alaVista : [provider, ...alaVista.slice(0, A_LA_VISTA - 1)];
  const suyos = Object.keys(bought).length;

  return (
    <View style={{ flex: 1, paddingTop: scale.space }}>
      <View style={{ gap: scale.rowGap, paddingHorizontal: scale.space }}>
        <Text style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{ES.buy.pickFirst}</Text>
        {providers.length === 0 ? (
          <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>{esperando}</Text>
        ) : (
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.buy.pickFirst} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scale.rowGap }}>
            {chips.map((one) => (
              <Chip key={one.id} nombre={one.name} elegido={one.id === providerId} onPress={() => elegir(one.id)} />
            ))}
            {chips.length < providers.length ? <Chip nombre={ES.nota.masProveedores} elegido={null} onPress={onMasProveedores} /> : null}
          </View>
        )}
      </View>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <Buscador
            value={typed}
            onChange={setTyped}
            box={box}
            placeholder={ES.catalog.search}
            onEnter={() => {
              const primera = buscando ? filas[0] : undefined;
              if (primera !== undefined) cajas.current.get(`${primera.id}|cantidad`)?.focus();
            }}
          />
          <View style={{ flex: 1, marginLeft: scale.space, backgroundColor: PALETTE.superficie }}>
            {filas.length > 0 ? <CabezaDeNota /> : null}
            <FlatList
              ref={lista}
              data={filas}
              onScrollToIndexFailed={({ index, averageItemLength }) => lista.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })}
              keyExtractor={(entry) => entry.id}
              initialNumToRender={20}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={Separador}
              ListEmptyComponent={<Vacio line={buscando || loading || failed !== null ? catalogLine(loading, typed, failed, online) : ES.nota.vacia} />}
              ListFooterComponent={
                buscando || (suyos === 0 && todos) ? null : (
                  <Pressable accessibilityRole="button" onPress={() => setTodos(!todos)} style={{ minHeight: scale.tapTarget, justifyContent: 'center', paddingHorizontal: scale.space }}>
                    <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.compra }}>{todos ? ES.nota.soloSuyos : ES.nota.todos}</Text>
                  </Pressable>
                )
              }
              renderItem={({ item }) => (
                <FilaDeNota
                  entry={item}
                  base={bases.get(item.id) ?? 0}
                  stored={quotes[item.id]}
                  anterior={anteriorDe(item)}
                  llegada={llegadas[item.id]}
                  tecleado={borradores[item.id]}
                  factors={factors}
                  typical={typicals[item.id]}
                  boughtAt={bought[item.id]}
                  primera={memoryState(memory, providerId, item.id, canRead) === 'new-pairing'}
                  importe={importes.get(item.id) ?? null}
                  conFoto={conFoto}
                  onCambio={cambiar}
                  onModo={cambiarModo}
                  onSalir={salir}
                  onMover={mover}
                  onQuitar={sacar}
                  onCaja={guardarCaja}
                />
              )}
            />
          </View>
        </View>
        <View style={{ width: NOTA_LADO, padding: scale.space }}>
          <ResumenDeNota
            provider={provider}
            ultima={ultima?.at ?? null}
            centavos={review?.basket.centavos ?? 0}
            cuantos={cart.length}
            perdidos={perdidos.map((row) => row.variantId)}
            missing={missing}
            canBuy={canBuy}
            registrada={registrada}
            confirmando={confirmando}
            onIgual={cart.length > 0 || ultima === null ? null : () => repetir(ultima)}
            onQuitar={sacar}
            onPedir={pedir}
            onRegresar={() => setPorConfirmar(null)}
            onRegistrar={registrar}
            onVaciar={onVaciar}
          />
        </View>
      </View>
    </View>
  );
}

function Chip({ nombre, elegido, onPress }: { nombre: string; /** `null` for a button that is no choice. */ elegido: boolean | null; onPress: () => void }) {
  const { scale } = useDensity();
  return (
    <Pressable
      accessibilityRole={elegido === null ? 'button' : 'radio'}
      accessibilityState={elegido === null ? undefined : { checked: elegido }}
      onPress={onPress}
      style={{
        minHeight: scale.tapTarget * 0.75,
        justifyContent: 'center',
        paddingHorizontal: scale.space,
        borderRadius: ESQUINA.chip,
        borderWidth: 1,
        borderColor: elegido === true ? PALETTE.compra : PALETTE.linea,
        backgroundColor: elegido === true ? PALETTE.compra : PALETTE.superficie,
      }}
    >
      <Text numberOfLines={1} style={{ fontSize: scale.bodySize, fontWeight: elegido === true ? '700' : '600', color: elegido === true ? PALETTE.superficie : PALETTE.tinta }}>{nombre}</Text>
    </Pressable>
  );
}
