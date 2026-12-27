// ============================================================================
// PRODUCTOS ON A COMPUTER: every price in a table, many changed at once and seen before they are
// saved, and one product's figures beside it (card wera-mx/pendientes#60, the page the owner approved on
// 2026-12-25). Only `useAncha` draws it; the phone's list is `productos.tsx`'s own.
//
// ⚠️ `cambios` is the route's: this holds nothing that a narrower window would lose.
// ============================================================================

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, View, useWindowDimensions, type ScrollView, type TextInput } from 'react-native';

import { catalogLine, isoDay, type CatalogEntry } from '@/api/catalog';
import { canWriteCatalog } from '@/api/catalogWrite';
import { useCatalog, useLastCosts, useMyRole, useSales, useUnitFactors, useWorkspace } from '@/api/hooks';
import { conCambio, porGuardar, vendidoEstaSemana, type Cambios, type PorGuardar } from '@/api/priceTable';
import { aislesOf, inAisle } from '@/api/productPage';
import { queuePrice, type QueuedPrice } from '@/api/shelfPrice';
import { CambioEnGrupo } from '@/computadora/CambioEnGrupo';
import { FichaAlLado } from '@/computadora/FichaAlLado';
import { CabezaDePrecios, FilaDePrecio } from '@/computadora/FilaDePrecio';
import { Letreros } from '@/computadora/Letreros';
import { TraerLista } from '@/computadora/TraerLista';
import { useSalirSinGuardar } from '@/computadora/useSalirSinGuardar';
import type { ComoSale } from '@/letreros/hoja';
import { commitPrices } from '@/lib/commitRunner';
import { newWriteId, nowIso } from '@/lib/ids';
import { useOnline } from '@/offline/useOnline';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { cabeLaFicha, cabeLaSemana } from '@/theme/ventana';
import { BotonLleno } from '@/ui/BotonLleno';
import { Buscador } from '@/ui/Buscador';
import { Interruptor } from '@/ui/Interruptor';
import { Pasillos } from '@/ui/Pasillos';
import { Pregunta } from '@/ui/Pregunta';
import { Separador } from '@/ui/Separador';
import { Vacio } from '@/ui/Vacio';

type Pestana = 'lista' | 'letreros';
const PESTANAS: readonly Pestana[] = ['lista', 'letreros'];

/** How long *3 precios guardados.* stays. */
const AVISO_MS = 5_000;

export function ProductosAncha({
  cambios,
  onCambios,
}: {
  cambios: Cambios;
  onCambios: (next: Cambios | ((antes: Cambios) => Cambios)) => void;
}) {
  const { scale } = useDensity();
  const { width } = useWindowDimensions();
  const conFicha = cabeLaFicha(width);
  const conSemana = cabeLaSemana(width);
  const { nuevo, pasillo, ver } = useLocalSearchParams<{ nuevo?: string; pasillo?: string; ver?: string }>();
  const [typed, setTyped] = useState('');
  const [aisle, setAisle] = useState<string | null>(pasillo ?? null);
  const [elegido, setElegido] = useState<string | null>(nuevo ?? null);
  const [soloCambiados, setSoloCambiados] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trayendo, setTrayendo] = useState(false);
  const [pestana, setPestana] = useState<Pestana>(ver === 'letreros' ? 'letreros' : 'lista');
  // Card wera-mx/pendientes#64: what was last saved here is what her shelves say wrong.
  const [cambiaron, setCambiaron] = useState<readonly string[]>([]);
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set());
  const [como, setComo] = useState<ComoSale>({ tamano: 'mediano', letra: 'mano', vaquita: true });

  const role = useMyRole();
  const escribe = canWriteCatalog(role);
  const workspace = useWorkspace();
  const factors = useUnitFactors();
  const online = useOnline();
  const { loading, entries, failed } = useCatalog(typed);
  const todos = useCatalog('').entries;
  const costos = useLastCosts();
  const { sales, today } = useSales();
  const vendido = useMemo(() => vendidoEstaSemana(sales.days, today), [sales.days, today]);

  useEffect(() => {
    if (pasillo !== undefined) setAisle(pasillo);
  }, [pasillo]);
  useEffect(() => {
    if (nuevo === undefined) return;
    setTyped('');
    setAisle(null);
    setElegido(nuevo);
  }, [nuevo]);
  useEffect(() => {
    if (aviso === null) return undefined;
    const reloj = setTimeout(() => setAviso(null), AVISO_MS);
    return () => clearTimeout(reloj);
  }, [aviso]);

  const pendiente = useMemo(
    () => porGuardar(cambios, todos, factors, workspace?.id ?? '', isoDay(new Date())),
    [cambios, todos, factors, workspace?.id],
  );
  const cuantos = pendiente.lista.length;
  const malos = pendiente.ilegibles.size;
  const sucio = cuantos + malos > 0;
  const salida = useSalirSinGuardar(sucio, () => onCambios({}));

  const enPasillo = inAisle(entries, aisle);
  // As on the phone: a search that finds nothing in this aisle looks in all of them.
  const vistos = enPasillo.length > 0 || typed.trim() === '' ? enPasillo : entries;
  const filas = soloCambiados && sucio ? todos.filter((entry) => cambios[entry.id] !== undefined) : vistos;
  const producto = todos.find((entry) => entry.id === elegido) ?? filas[0] ?? null;

  const box = useRef<TextInput>(null);
  const strip = useRef<ScrollView>(null);
  const lista = useRef<FlatList<CatalogEntry>>(null);
  const cajas = useRef(new Map<string, TextInput>());
  const orden = useRef<readonly string[]>([]);
  orden.current = filas.map((entry) => entry.id);

  const at = nuevo === undefined ? -1 : filas.findIndex((entry) => entry.id === nuevo);
  const llevado = useRef<string | null>(null);
  useEffect(() => {
    if (nuevo === undefined || at < 0 || llevado.current === nuevo) return;
    llevado.current = nuevo;
    lista.current?.scrollToIndex({ index: at, viewPosition: 0.5, animated: false });
  }, [nuevo, at]);

  const escribir = useCallback((entry: CatalogEntry, text: string) => onCambios((antes) => conCambio(antes, entry, text)), [onCambios]);
  const guardarCaja = useCallback((id: string, caja: TextInput | null) => {
    if (caja === null) cajas.current.delete(id);
    else cajas.current.set(id, caja);
  }, []);
  const mover = useCallback((id: string, pasos: 1 | -1) => {
    const siguiente = orden.current[orden.current.indexOf(id) + pasos];
    if (siguiente !== undefined) cajas.current.get(siguiente)?.focus();
  }, []);
  const abrir = useCallback(
    (id: string) => (conFicha ? setElegido(id) : router.push({ pathname: '/ficha/[id]', params: { id } })),
    [conFicha],
  );

  function sacarLetreros(ids: readonly string[]) {
    setElegidos(new Set(ids));
    setAviso(null);
    setPestana('letreros');
  }

  function guardarPrecios(lista: PorGuardar['lista']): readonly string[] {
    const now = nowIso();
    const precios = lista
      .map(({ draft }) => queuePrice(draft, { id: newWriteId(), now }))
      .filter((price): price is QueuedPrice => price !== null);
    if (precios.length === 0) return [];
    commitPrices(precios);
    return precios.map((price) => price.variantId);
  }

  function guardar(): readonly string[] {
    const ids = guardarPrecios(pendiente.lista);
    if (ids.length === 0) return ids;
    setCambiaron(ids);
    onCambios({});
    setSoloCambiados(false);
    setAviso(ES.tablaPrecios.guardados(ids.length));
    return ids;
  }

  function trajo(nuevos: readonly string[], precios: Cambios) {
    const lista = porGuardar(precios, todos, factors, workspace?.id ?? '', isoDay(new Date())).lista;
    const ids = guardarPrecios(lista);
    setTrayendo(false);
    setCambiaron([...nuevos, ...ids]);
    setAviso([nuevos.length > 0 ? ES.suLista.listo(nuevos.length) : null, ids.length > 0 ? ES.tablaPrecios.guardados(ids.length) : null].filter(Boolean).join(' '));
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scale.rowGap, paddingHorizontal: scale.space, paddingTop: scale.space }}>
        <Text style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{ES.catalog.title}</Text>
        <View style={{ width: scale.space * 18 }}>
          <Interruptor options={PESTANAS} labels={ES.letreros.pestanas} picked={pestana} onPick={setPestana} />
        </View>
        <View style={{ flexGrow: 1 }} />
        {escribe && pestana === 'lista' ? (
          <>
            <BotonLleno label={ES.starter.entry} icon="book-open-variant" variante="discreto" onPress={() => router.push('/catalogo')} />
            <BotonLleno
              label={ES.catalog.create.row}
              icon="plus"
              variante="discreto"
              onPress={() =>
                router.push({
                  pathname: '/producto/nuevo',
                  params: { nombre: typed.trim(), ...(aisle === null ? {} : { familia: aisle }) },
                })
              }
            />
            <BotonLleno label={ES.suLista.traer} icon="cloud-upload-outline" variante="discreto" onPress={() => setTrayendo(true)} />
          </>
        ) : null}
      </View>
      {pestana === 'letreros' ? (
        <Letreros elegidos={elegidos} onElegidos={setElegidos} como={como} onComo={setComo} cambiaron={cambiaron} enTres={conFicha} />
      ) : (
        <>
          <Buscador value={typed} onChange={setTyped} box={box} placeholder={ES.catalog.search} />
          <Pasillos aisles={aislesOf(todos)} chosen={aisle} onChoose={setAisle} strip={strip} tono={PALETTE.accion} />

          <View style={{ flex: 1, flexDirection: 'row', gap: scale.space, paddingHorizontal: scale.space }}>
            <View style={{ flex: 1, backgroundColor: PALETTE.superficie }}>
              {escribe && filas.length > 0 ? (
                <CambioEnGrupo filas={filas} todos={filas.length === todos.length} cambios={cambios} onCambios={onCambios} />
              ) : null}
              {filas.length > 0 ? <CabezaDePrecios conSemana={conSemana} /> : null}
              <FlatList
                ref={lista}
                data={filas}
                keyExtractor={(entry) => entry.id}
                initialNumToRender={20}
                keyboardShouldPersistTaps="handled"
                ItemSeparatorComponent={Separador}
                ListEmptyComponent={<Vacio line={catalogLine(loading, typed, failed, online)} />}
                onScrollToIndexFailed={({ index, averageItemLength }) => lista.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })}
                renderItem={({ item }) => (
                  <FilaDePrecio
                    entry={item}
                    typed={cambios[item.id]}
                    ilegible={pendiente.ilegibles.has(item.id)}
                    costo={costos.get(item.id) ?? null}
                    vendido={vendido.get(item.id) ?? null}
                    conSemana={conSemana}
                    elegida={conFicha && producto?.id === item.id}
                    escribe={escribe}
                    onEscribir={escribir}
                    onAbrir={abrir}
                    onMover={mover}
                    onCaja={guardarCaja}
                  />
                )}
              />
            </View>
            {conFicha && producto !== null ? <FichaAlLado key={producto.id} entry={producto} escribe={escribe} onLetrero={() => sacarLetreros([producto.id])} /> : null}
          </View>
        </>
      )}

      {sucio || aviso !== null ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: scale.space,
            minHeight: scale.tapTarget + scale.rowGap * 2,
            paddingHorizontal: scale.space,
            borderTopWidth: 1,
            borderTopColor: PALETTE.linea,
            backgroundColor: sucio ? PALETTE.superficie : PALETTE.accionSuave,
          }}
        >
          <Text style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '700', color: malos > 0 ? PALETTE.error : sucio ? PALETTE.tinta : PALETTE.accion }}>
            {malos > 0 ? ES.tablaPrecios.ilegibles(malos) : sucio ? ES.tablaPrecios.cambiaste(cuantos) : aviso}
          </Text>
          {sucio ? (
            <>
              <BotonLleno label={soloCambiados ? ES.tablaPrecios.verTodos : ES.tablaPrecios.verlos} variante="discreto" onPress={() => setSoloCambiados((antes) => !antes)} />
              <BotonLleno
                label={ES.tablaPrecios.deshacer}
                variante="discreto"
                onPress={() => {
                  onCambios({});
                  setSoloCambiados(false);
                }}
              />
              <BotonLleno label={ES.tablaPrecios.guardar} variante="discreto" off={malos > 0} onPress={() => void guardar()} />
              <BotonLleno label={ES.letreros.guardarYSacar} icon="printer-outline" variante="principal" off={malos > 0} onPress={() => sacarLetreros(guardar())} />
            </>
          ) : (
            <BotonLleno label={ES.letreros.sacarlos} icon="printer-outline" variante="discreto" onPress={() => sacarLetreros(cambiaron)} />
          )}
        </View>
      ) : null}

      {trayendo ? <TraerLista entries={todos} onCerrar={() => setTrayendo(false)} onListo={trajo} /> : null}
      <Pregunta
        shown={salida.preguntando}
        title={ES.leave.unsaved.title}
        body={ES.leave.unsaved.body}
        keep={ES.leave.unsaved.keep}
        go={ES.leave.unsaved.go}
        onKeep={salida.seguir}
        onGo={salida.salir}
      />
    </View>
  );
}
