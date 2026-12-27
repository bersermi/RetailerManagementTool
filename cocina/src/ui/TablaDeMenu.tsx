import { memo, useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { FlatList, Pressable, TextInput, View, useWindowDimensions, type ScrollViewProps } from 'react-native';

import type { Kitchen } from '@/api/kitchen';
import { pesosText } from '@/api/listing';
import type { Platillo, Platillos } from '@/api/platillos';
import { useCambiarMenu } from '@/api/useCambiarMenu';
import { seLeyo } from '@/format/escrita';
import { formatMXN } from '@/format/mxn';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import { bajarArchivo, elegirArchivo } from '@/lib/archivos';
import {
  claveDe,
  cuantosDe,
  cuantosPlatillos,
  dejarDeshacer,
  enLimpio,
  escribir,
  escritosDe,
  filasDe,
  filtrados,
  loQueSeDeshace,
  pesosDe,
  porGuardar,
  trasElChoque,
  trasGuardar,
  type Choque,
  type Escrito,
  type Escritos,
  type FilaDeMenu,
  type Hecho,
} from '@/lib/cambiosDeMenu';
import { escribirLibro, leerCsv, leerLibro } from '@/lib/libroDeExcel';
import { abrirMenu, hojasDelMenu, type Archivo } from '@/lib/menuEnExcel';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { nombreDeArchivo } from '@/lib/nombreDeArchivo';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { cabeLaTabla } from '@/theme/ventanaAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { CajaDeBusqueda } from '@/ui/Buscador';
import { CambioEnGrupo } from '@/ui/CambioEnGrupo';
import { Ficha } from '@/ui/Ficha';
import { DibujoDeInterruptor } from '@/ui/FilaInterruptor';
import { Formulario } from '@/ui/Formulario';
import { Icono } from '@/ui/Icono';
import { RevisarExcel } from '@/ui/RevisarExcel';
import { Text } from '@/ui/Texto';

// ============================================================================
// HER MENU IN A TABLE, in a wide window alone: a row a dish, or one of its sizes; prices typed one under another, or many
// moved at once, seen before they are saved, and taken back with *Deshacer*. The rules are `@/lib/cambiosDeMenu`'s.
//
// ⚠️ NOTHING HERE IS SAVED UNTIL *GUARDAR*. What she wrote is kept in this tab (`@/lib/aMedias`): another room, or the browser
// reloaded, and it is still there.
// Excel is a computer's: a tablet draws neither button (`@/lib/archivos`).
// ⚠️ THE FOOT SAYS ONE THING AT A TIME: what is wrong, what waits to be saved, or what may be taken back.
// Photo, days and lists of options are changed in the dish itself, which its name opens; names and words, there or in Excel. NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const T = ES.tablaMenu;
const X = ES.menuEnExcel;
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const COLUMNA = { elegir: 44, parte: 170, precio: 200, seVende: 110 } as const;
/** A price's box. */
const CAJA = 92;
const fila = { flexDirection: 'row', alignItems: 'center', gap: SIZE.space, paddingHorizontal: SIZE.space } as const;
const cabeza = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
/** Lower than this (a browser made larger, a small laptop), what is over the rows goes up with them, or one dish would be in sight. */
const ALTO_FIJO = 640;
const TODO = '';
const SIN_PARTE = 'sin';

export function TablaDeMenu({ kitchen, menu, onAbrir }: { kitchen: Kitchen; menu: Platillos; onAbrir: (platillo: Platillo) => void }) {
  const aMedias = `tabla.${kitchen.id}`;
  const [escritos, ponerEscritos] = useState<Escritos>(() => escritosDe(leerAMedias(aMedias, new Date())?.que));
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set());
  const [busca, setBusca] = useState('');
  const [parte, setParte] = useState(TODO);
  const [chocaron, setChocaron] = useState<readonly Choque[]>([]);
  const [dicho, setDicho] = useState<{ readonly texto: string; readonly mal: boolean } | null>(null);
  const [atras, setAtras] = useState(() => loQueSeDeshace(kitchen.id, new Date()));
  const [excel, setExcel] = useState<{ readonly archivo: Archivo; readonly nombre: string } | null>(null);
  const { ocupado, guardar, deshacer } = useCambiarMenu(kitchen.id);

  const cambiar = useCallback((next: (antes: Escritos) => Escritos) => {
    setDicho(null);
    ponerEscritos(next);
  }, []);
  useEffect(() => {
    guardarAMedias(aMedias, Object.keys(escritos).length === 0 ? null : escritos, new Date());
  }, [aMedias, escritos]);

  const vistos = useMemo(
    () => filtrados(menu.platillos, busca).filter((p) => parte === TODO || (p.categoria ?? SIN_PARTE) === parte),
    [menu.platillos, busca, parte],
  );
  const filas = useMemo(() => filasDe(vistos), [vistos]);
  const { cambios, malos } = useMemo(() => porGuardar(escritos, menu), [escritos, menu]);
  const cuantos = cuantosPlatillos(cambios);
  const algo = cuantos > 0 || malos.size > 0;
  const alDia = useRef(escritos);
  alDia.current = escritos;
  const marcados = menu.platillos.filter((p) => elegidos.has(p.id));
  const aQuienes = marcados.length > 0 ? marcados : vistos;

  const { width, height } = useWindowDimensions();
  // Narrower, its part goes under its name: a dish is never left without one.
  const conParte = cabeLaTabla(width);
  const fijo = height >= ALTO_FIJO;

  const cajas = useRef(new Map<string, TextInput>());
  const orden = useRef<readonly string[]>([]);
  orden.current = filas.map((f) => f.clave);
  const mover = useCallback((clave: string, pasos: 1 | -1) => {
    const siguiente = orden.current[orden.current.indexOf(clave) + pasos];
    if (siguiente !== undefined) cajas.current.get(siguiente)?.focus();
  }, []);
  const enCaja = useCallback((clave: string, caja: TextInput | null) => {
    if (caja === null) cajas.current.delete(clave);
    else cajas.current.set(clave, caja);
  }, []);
  const onEscribir = useCallback((uno: Escrito) => cambiar((antes) => escribir(antes, uno)), [cambiar]);
  const onDejar = useCallback((clave: string) => ponerEscritos((antes) => enLimpio(antes, clave)), []);
  const onElegir = useCallback((id: string) => {
    setElegidos((antes) => {
      const van = new Set(antes);
      if (!van.delete(id)) van.add(id);
      return van;
    });
  }, []);

  async function guardarTodo() {
    if (ocupado || malos.size > 0 || cambios.length === 0) return;
    setDicho(null);
    const mandados = alDia.current;
    const salio = await guardar(cambios);
    if (salio.tipo === 'problema') return setDicho({ texto: salio.texto, mal: true });
    if (salio.tipo === 'chocan') {
      setChocaron(salio.chocan);
      ponerEscritos((antes) => trasElChoque(antes, salio.chocan));
      return setDicho({ texto: T.chocaron(cuantosPlatillos(salio.chocan.map((c) => c.cambio))), mal: true });
    }
    // ⚠️ What she typed while it was on its way stays. And it is written here too: the table may be gone by now, and its effect with it.
    const quedan = trasGuardar(alDia.current, mandados);
    guardarAMedias(aMedias, Object.keys(quedan).length === 0 ? null : quedan, new Date());
    setChocaron([]);
    ponerEscritos(quedan);
    setElegidos(new Set());
    recordar(salio.hecho);
  }

  function recordar(hecho: Hecho | null) {
    // ⚠️ A save that changed nothing (already in, from before she left the table) keeps the way back of the one that did.
    if (hecho !== null && cuantosDe(hecho) === 0) return setAtras(loQueSeDeshace(kitchen.id, new Date()));
    dejarDeshacer(kitchen.id, hecho, new Date());
    setAtras(hecho === null ? null : { hecho, en: new Date() });
  }

  async function deshacerlo() {
    if (ocupado || atras === null) return;
    setDicho(null);
    const salio = await deshacer(atras.hecho);
    if (salio.tipo === 'problema') return setDicho({ texto: T.noSeDeshizo(salio.texto), mal: true });
    recordar(null);
    setDicho({ texto: salio.quedan.length === 0 ? T.deshecho : T.quedaron(salio.quedan.join(', ')), mal: false });
  }

  // ⚠️ The file is her menu as it is saved: with something still on the table, she would think it went along.
  const conLaMesaLimpia = (hacer: () => void) => () => (algo ? setDicho({ texto: X.antesGuarda, mal: true }) : hacer());

  function bajarExcel() {
    const bajo = bajarArchivo(escribirLibro(hojasDelMenu(menu, kitchen.id, new Date())), nombreDeArchivo(X.archivo(kitchen.displayName, menu.hoy), 'xlsx'), TIPO_EXCEL);
    setDicho({ texto: bajo ? X.bajado : X.noBajo, mal: !bajo });
  }

  async function traerExcel() {
    setDicho(null);
    const elegido = await elegirArchivo('.xlsx,.csv');
    if (elegido === null) return;
    const { nombre, bytes } = elegido;
    const abierto = abrirMenu(/\.csv$/i.test(nombre) ? [leerCsv(bytes)] : await leerLibro(bytes), kitchen.id, menu);
    if (typeof abierto === 'string') setDicho({ texto: X.porqueNo[abierto], mal: true });
    else setExcel({ archivo: abierto, nombre });
  }

  const partes = [
    { id: TODO, nombre: T.todo },
    ...menu.categorias.map((c) => ({ id: c.id, nombre: c.nombre })),
    ...(menu.categorias.length > 0 && menu.platillos.some((p) => p.categoria === null) ? [{ id: SIN_PARTE, nombre: ES.platillos.sinParte }] : []),
  ];
  const nombreDeParte = useMemo(() => new Map(menu.categorias.map((c) => [c.id, c.nombre])), [menu.categorias]);
  const todosElegidos = vistos.length > 0 && vistos.every((p) => elegidos.has(p.id));

  if (excel !== null) {
    return (
      <RevisarExcel
        archivo={excel.archivo}
        nombre={excel.nombre}
        menu={menu}
        ocupado={ocupado}
        guardar={guardar}
        onCancelar={() => setExcel(null)}
        onHecho={(hecho) => {
          setExcel(null);
          recordar(hecho);
        }}
      />
    );
  }

  const barra = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.rowGap }}>
      <View style={{ width: 280 }}>
        <CajaDeBusqueda texto={busca} onTexto={setBusca} onFoco={() => {}} onBorrar={() => setBusca('')} onBuscar={() => {}} hint={T.buscar} etiqueta={T.buscar} />
      </View>
      {partes.length > 2 && (
        <View accessibilityRole="radiogroup" accessibilityLabel={T.partes} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap, flexShrink: 1 }}>
          {partes.map((p) => (
            <Ficha key={p.id} texto={p.nombre} on={parte === p.id} disabled={false} onPress={() => setParte(p.id)} />
          ))}
        </View>
      )}
      {EN_NAVEGADOR && (
        <View style={{ flexDirection: 'row', gap: SIZE.rowGap, marginLeft: 'auto' }}>
          <BotonLleno variante="discreto" label={X.bajar} onPress={conLaMesaLimpia(bajarExcel)} />
          <BotonLleno variante="discreto" label={X.traer} onPress={conLaMesaLimpia(() => void traerExcel())} />
        </View>
      )}
    </View>
  );
  const titulos = (
    <View style={{ ...fila, minHeight: SIZE.tapTarget, borderBottomWidth: 1, borderBottomColor: PALETTE.linea }}>
      <Marca
        on={todosElegidos}
        label={todosElegidos ? T.elegirNinguno : T.elegirTodos}
        onPress={() => setElegidos(todosElegidos ? new Set() : new Set(vistos.map((p) => p.id)))}
      />
      <Text style={{ ...cabeza, flex: 1 }}>{T.platillo}</Text>
      {conParte && <Text style={{ ...cabeza, width: COLUMNA.parte }}>{T.parte}</Text>}
      <View style={{ width: COLUMNA.precio }}>
        <Text style={{ ...cabeza, width: CAJA, textAlign: 'right' }}>{T.precio}</Text>
      </View>
      <Text style={{ ...cabeza, width: COLUMNA.seVende }}>{ES.platillos.seVende}</Text>
    </View>
  );
  const grupo = aQuienes.length > 0 && <CambioEnGrupo platillos={aQuienes} elegidos={marcados.length} categorias={menu.categorias} onCambiar={cambiar} />;

  return (
    <View style={{ flex: 1, paddingHorizontal: SIZE.space * 1.5, gap: SIZE.space }}>
      {fijo && barra}

      <View style={{ flex: 1, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {fijo && grupo}
        {fijo && titulos}
        <FlatList
          data={filas}
          keyExtractor={(f) => f.clave}
          initialNumToRender={24}
          renderScrollComponent={EN_NAVEGADOR ? undefined : sobreElTeclado}
          ListHeaderComponent={
            fijo ? null : (
              <View style={{ backgroundColor: PALETTE.fondo, gap: SIZE.space }}>
                {barra}
                <View style={{ backgroundColor: PALETTE.superficie }}>
                  {grupo}
                  {titulos}
                </View>
              </View>
            )
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={{ padding: SIZE.space * 1.5, fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{T.nada}</Text>}
          renderItem={({ item: f }) => {
            const suya = (campo: Escrito['campo'], tamano: string | null = null) => escritos[claveDe(f.platillo.id, tamano, campo)];
            const clavePrecio = claveDe(f.platillo.id, f.tamano?.id ?? null, 'precio');
            const parteEscrita = suya('parte');
            const parteId = parteEscrita === undefined ? f.platillo.categoria : (parteEscrita.a as string | null);
            return (
              <Fila
                fila={f}
                elegido={elegidos.has(f.platillo.id)}
                precio={escritos[clavePrecio]?.a as string | undefined}
                malo={malos.has(clavePrecio)}
                parte={parteId === null ? T.sinParte : nombreDeParte.get(parteId) ?? T.sinParte}
                parteCambia={parteEscrita !== undefined}
                conParte={conParte}
                activo={suya('activo')?.a as boolean | undefined}
                otro={chocaron.find((c) => c.cambio.platillo === f.platillo.id && (c.cambio.campo === 'precio' ? c.cambio.tamano === (f.tamano?.id ?? null) : f.primera))}
                onElegir={onElegir}
                onAbrir={onAbrir}
                onEscribir={onEscribir}
                onDejar={onDejar}
                onMover={mover}
                onCaja={enCaja}
              />
            );
          }}
        />
      </View>

      <View accessibilityLiveRegion="polite" style={{ minHeight: SIZE.tapTarget + SIZE.space, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.space, paddingBottom: SIZE.space }}>
        <Text style={{ flex: 1, fontSize: SIZE.bodySize, fontWeight: '600', color: malos.size > 0 || dicho?.mal === true ? PALETTE.error : PALETTE.tinta }}>
          {malos.size > 0 ? T.malos(malos.size) : dicho !== null ? dicho.texto : cuantos > 0 ? T.cambiaste(cuantos) : atras !== null ? T.guardaste(cuantosDe(atras.hecho), clockOf(atras.en)) : T.como}
        </Text>
        {algo ? (
          <>
            <BotonLleno
              variante="discreto"
              label={T.descartar}
              onPress={() => {
                setChocaron([]);
                cambiar(() => ({}));
              }}
            />
            <BotonLleno variante="principal" label={ES.platillos.guardar} busy={ocupado} onPress={() => void guardarTodo()} />
          </>
        ) : (
          atras !== null && <BotonLleno variante="discreto" label={ES.nota.deshacer} busy={ocupado} onPress={() => void deshacerlo()} />
        )}
      </View>
    </View>
  );
}

/** On a tablet, the price she is typing stays over the keyboard. The list's own `ref` is let go: `Formulario` keeps its own. */
const sobreElTeclado = (scroll: ScrollViewProps) => <Rodillo {...scroll} />;
function Rodillo({ ref: _suya, children, ...scroll }: ScrollViewProps & { ref?: Ref<unknown> }) {
  return <Formulario {...scroll}>{children}</Formulario>;
}

function Marca({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={{ width: COLUMNA.elegir, minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
      <Icono name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={SIZE.iconSize} color={on ? PALETTE.accion : PALETTE.tintaApagada} />
    </Pressable>
  );
}

/** ⚠️ Memoised: a menu holds hundreds, and she types in one. */
const Fila = memo(function Fila({
  fila: { clave, platillo: p, tamano, primera, precio: era },
  elegido,
  precio,
  malo,
  parte,
  parteCambia,
  conParte,
  activo,
  otro,
  onElegir,
  onAbrir,
  onEscribir,
  onDejar,
  onMover,
  onCaja,
}: {
  fila: FilaDeMenu;
  elegido: boolean;
  /** What she typed over it, or nothing. */
  precio: string | undefined;
  malo: boolean;
  parte: string;
  parteCambia: boolean;
  /** In a column of its own; under the name if not. */
  conParte: boolean;
  activo: boolean | undefined;
  /** What somebody else left there, told once when saving. */
  otro: Choque | undefined;
  onElegir: (id: string) => void;
  onAbrir: (platillo: Platillo) => void;
  onEscribir: (uno: Escrito) => void;
  /** She left a price's box. */
  onDejar: (clave: string) => void;
  onMover: (clave: string, pasos: 1 | -1) => void;
  onCaja: (clave: string, caja: TextInput | null) => void;
}) {
  const [enfocada, setEnfocada] = useState(false);
  const vende = activo ?? p.activo;
  const nombre = tamano === null ? p.nombre : `${p.nombre} ${tamano.nombre}`;
  const siguiente = (pasos: 1 | -1) => onMover(clave, pasos);
  const nuevo = precio === undefined ? null : pesosDe(precio);
  const laParte = (
    <Text numberOfLines={1} style={{ width: conParte ? COLUMNA.parte : undefined, fontSize: SIZE.bodySize - 1, fontWeight: parteCambia ? '700' : '400', color: parteCambia ? PALETTE.accion : PALETTE.tintaApagada }}>
      {parte}
    </Text>
  );
  return (
    <View style={{ borderTopWidth: primera ? 1 : 0, borderTopColor: PALETTE.linea, backgroundColor: elegido ? PALETTE.accionSuave : PALETTE.superficie }}>
      <View style={{ ...fila, minHeight: SIZE.tapTarget + SIZE.rowGap }}>
        {primera ? <Marca on={elegido} label={T.elegir(p.nombre)} onPress={() => onElegir(p.id)} /> : <View style={{ width: COLUMNA.elegir }} />}
        <View style={{ flex: 1, paddingVertical: conParte ? 0 : SIZE.rowGap, flexDirection: conParte ? 'row' : 'column', alignItems: conParte ? 'center' : 'flex-start', columnGap: SIZE.space }}>
          {primera && (
            <Pressable accessibilityRole="button" accessibilityLabel={ES.platillos.editarAyuda(p.nombre)} onPress={() => onAbrir(p)} style={{ flexShrink: 1, minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
              <Text numberOfLines={2} style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: vende ? PALETTE.tinta : PALETTE.tintaApagada }}>
                {p.nombre}
              </Text>
            </Pressable>
          )}
          {tamano !== null && <Text style={{ fontSize: SIZE.bodySize - 1, color: PALETTE.tintaApagada, marginLeft: primera ? 0 : SIZE.space }}>{tamano.nombre}</Text>}
          {!conParte && primera && laParte}
        </View>
        {conParte && (primera ? laParte : <View style={{ width: COLUMNA.parte }} />)}
        <View style={{ width: COLUMNA.precio, flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <TextInput
            ref={(caja) => onCaja(clave, caja)}
            accessibilityLabel={T.precioDe(nombre)}
            aria-invalid={malo}
            value={precio ?? pesosText(era)}
            onChangeText={(a) => onEscribir({ platillo: p.id, tamano: tamano?.id ?? null, campo: 'precio', de: era, a })}
            onFocus={() => setEnfocada(true)}
            onBlur={() => {
              setEnfocada(false);
              onDejar(claveDe(p.id, tamano?.id ?? null, 'precio'));
            }}
            onSubmitEditing={() => siguiente(1)}
            onKeyPress={(e) => {
              const { key } = e.nativeEvent;
              if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
              e.preventDefault();
              siguiente(key === 'ArrowDown' ? 1 : -1);
            }}
            submitBehavior="submit"
            selectTextOnFocus
            inputMode="decimal"
            style={{
              width: CAJA,
              minHeight: 38,
              paddingHorizontal: SIZE.rowGap,
              textAlign: 'right',
              fontSize: SIZE.bodySize,
              fontVariant: ['tabular-nums'],
              fontWeight: precio === undefined ? '400' : '700',
              color: PALETTE.tinta,
              borderWidth: enfocada || precio !== undefined ? 2 : 1,
              borderRadius: ESQUINA.campo,
              borderColor: malo ? PALETTE.error : enfocada || precio !== undefined ? PALETTE.accion : PALETTE.linea,
              backgroundColor: PALETTE.superficie,
            }}
          />
          {nuevo !== null && nuevo !== era && (
            <Text style={{ flexShrink: 1, fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>
              {/* With a comma in it, how it was read: *1,250* could be either. */}
              {[seLeyo(precio ?? '', 'pesos'), T.era(formatMXN(era))].filter((x) => x !== null).join('\n')}
            </Text>
          )}
        </View>
        <View style={{ width: COLUMNA.seVende }}>
          {primera && (
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel={T.seVendeAyuda(p.nombre)}
              accessibilityState={{ checked: vende }}
              aria-checked={vende}
              onPress={() => onEscribir({ platillo: p.id, tamano: null, campo: 'activo', de: p.activo, a: !vende })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, minHeight: SIZE.tapTarget }}
            >
              <DibujoDeInterruptor encendido={vende} />
              {activo !== undefined && <Icono name="pencil-outline" size={16} color={PALETTE.accion} />}
            </Pressable>
          )}
        </View>
      </View>
      {otro !== undefined && (
        <Text style={{ paddingLeft: SIZE.space * 2 + COLUMNA.elegir, paddingRight: SIZE.space, paddingBottom: SIZE.rowGap, fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.error }}>
          {otro.hay === undefined ? T.yaNoEsta : typeof otro.hay === 'number' ? T.otroPrecio(formatMXN(otro.hay)) : T.loCambiaron}
        </Text>
      )}
    </View>
  );
});
