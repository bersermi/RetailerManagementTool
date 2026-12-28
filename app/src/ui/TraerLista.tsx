// ============================================================================
// HER OWN LIST, BROUGHT IN (card wera-mx/pendientes#61): she pastes it, or opens a file on a computer, and beside
// it sees every line as it would stay: at the right, or underneath on a phone. Nothing is kept until the button.
//
// ⚠️ A PHONE ONLY PASTES. Opening a file there needs a module no installed build has, so it waits for a store one.
//
// ⚠️ A FILE BECOMES THE TEXT IN THE BOX, so what a sheet said wrong is mended there and read again.
//
// ⚠️ A CUT IN THE MIDDLE KEEPS THE SAME ROWS FOR THE SECOND TRY (`intento`): new ids would make two of
// whatever had already landed.
// ============================================================================

import { useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isoDay, priceLabel, searchKey, type CatalogEntry } from '@/api/catalog';
import { catalogWriteErrorMessage } from '@/api/catalogWrite';
import { apiErrorMessage } from '@/api/errors';
import { useSuLista } from '@/api/hooks';
import { enCaja, type Cambios } from '@/api/priceTable';
import { altasDe, leerLista, sinAcentos, verLista, type Altas, type Elegidos, type Estado, type Visto } from '@/api/suLista';
import { abrirLista } from '@/lib/abrirLista';
import { newWriteId } from '@/lib/ids';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA, letraHasta } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { LISTA_ANCHO } from '@/theme/ventana';
import { comportamientoTeclado } from '@/lib/teclado';
import { BotonLleno } from '@/ui/BotonLleno';
import { Interruptor } from '@/ui/Interruptor';
import { Separador } from '@/ui/Separador';
import { Texto as Text } from '@/ui/Texto';
import { Vacio } from '@/ui/Vacio';
import { Velo } from '@/ui/Velo';

const SIN_UNIDAD = ['pza', 'kg'] as const;
const LAS_UNIDADES = { pza: ES.units.pza, kg: ES.units.kg };
const W = ES.suLista;
/** How tall the box is on a phone, in times its letter: some four lines, and more is scrolled inside it. */
const RENGLONES_EN_TELEFONO = 7;
/** Letters larger than this make it no taller: her lines must still fit under it. */
const LETRA_HASTA = 1.5;
/** Over a keyboard, a screen shorter than this many of her letters has no room for a title and buttons that hold still. */
const LETRAS_DE_ALTO = 19;

const TINTA: Readonly<Record<Estado, string>> = {
  nuevo: PALETTE.accion,
  cambia: PALETTE.compra,
  igual: PALETTE.tintaApagada,
  repetido: PALETTE.tintaApagada,
  sinPrecio: PALETTE.error,
  ilegible: PALETTE.error,
  otraUnidad: PALETTE.error,
  retirado: PALETTE.error,
  dudoso: PALETTE.error,
};

export function TraerLista({
  entries,
  onCerrar,
  onListo,
}: {
  entries: readonly CatalogEntry[];
  onCerrar: () => void;
  /** The ids of the products just made, and the prices of hers that change. */
  onListo: (nuevos: readonly string[], precios: Cambios) => void;
}) {
  const { scale } = useDensity();
  const ancha = useAncha();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  /** The phone's sheet as it is, and as tall as it has been: shorter than that, the keyboard is up. */
  const [alto, setAlto] = useState({ ahora: 0, lleno: 0 });
  const { shopId, factors, bases, taken, failed, crear, busy, refrescar } = useSuLista();
  const [texto, setTexto] = useState('');
  const [sinUnidad, setSinUnidad] = useState<(typeof SIN_UNIDAD)[number]>('pza');
  const [elegidos, setElegidos] = useState<Elegidos>({});
  const [mal, setMal] = useState<string | null>(null);
  const intento = useRef<{ altas: Altas; precios: Cambios } | null>(null);

  const renglones = useMemo(() => leerLista(texto), [texto]);
  const vistos = useMemo(
    () => verLista(renglones, entries, taken?.retirados ?? [], factors, sinUnidad, elegidos),
    [renglones, entries, taken, factors, sinUnidad, elegidos],
  );
  const nuevos = vistos.filter((uno) => uno.estado === 'nuevo').length;
  const cambian = vistos.filter((uno) => uno.estado === 'cambia').length;
  const fuera = vistos.length - nuevos - cambian;
  const problema = mal ?? (failed === null ? null : catalogWriteErrorMessage(failed));

  /** Another list, or another answer about it, is another try, and what the last one left is read first. */
  function deNuevo() {
    if (intento.current !== null) void refrescar();
    intento.current = null;
    setMal(null);
  }

  function cambiarTexto(next: string) {
    deNuevo();
    setTexto(next);
  }

  async function abrir() {
    const abierta = await abrirLista();
    if (abierta === 'cancelado') return;
    if (abierta === 'ilegible') setMal(W.archivoMal);
    else cambiarTexto(abierta.texto);
  }

  function cerrar() {
    if (intento.current !== null) void refrescar();
    onCerrar();
  }

  async function guardar() {
    if (taken === null || shopId === null || busy) return;
    intento.current ??= {
      altas: altasDe(vistos, shopId, taken.familias, factors, bases, isoDay(new Date()), newWriteId),
      precios: Object.fromEntries(
        vistos.flatMap((uno) => (uno.estado === 'cambia' && uno.entry !== null && uno.centavos !== null ? [[uno.entry.id, enCaja(uno.centavos)]] : [])),
      ),
    };
    setMal(null);
    const { altas, precios } = intento.current;
    try {
      if (altas.productos.length > 0) await crear(altas);
    } catch (thrown) {
      const dicho = catalogWriteErrorMessage(thrown);
      setMal(dicho === apiErrorMessage(null) ? W.aMedias : `${dicho} ${W.aMedias}`);
      return;
    }
    if (altas.productos.length > 0) await refrescar();
    onListo(altas.productos.map((uno) => uno.id), precios);
  }

  const boton = nuevos > 0 === cambian > 0 ? W.guardar : cambian > 0 ? W.cambiar(cambian) : W.crear(nuevos);
  const titulo = <Text accessibilityRole="header" style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{W.traer}</Text>;
  const pega = (
    <>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{W.pega}</Text>
      {/* On a phone it gives its room to her lines once she has some. */}
      {!ancha && texto !== '' ? null : <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ancha ? W.pegaTexto : W.pegaTelefono}</Text>}
      <TextInput
        maxFontSizeMultiplier={letraHasta(scale)}
        multiline
        autoFocus={ancha}
        value={texto}
        onChangeText={cambiarTexto}
        editable={!busy}
        spellCheck={false}
        autoCorrect={false}
        accessibilityLabel={W.pega}
        placeholder={W.ejemplo}
        placeholderTextColor={PALETTE.tintaApagada}
        style={{
          ...(ancha ? { flex: 1 } : { height: scale.bodySize * RENGLONES_EN_TELEFONO * Math.min(fontScale, LETRA_HASTA) }),
          padding: scale.space,
          borderWidth: 1,
          borderColor: PALETTE.linea,
          borderRadius: ESQUINA.campo,
          backgroundColor: PALETTE.superficie,
          fontSize: scale.bodySize,
          color: PALETTE.tinta,
          textAlignVertical: 'top',
        }}
      />
    </>
  );
  const asiQuedan = <Text style={{ flex: ancha ? 1 : undefined, fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{W.asiQuedan}</Text>;
  const preguntaUnidad = renglones.some((uno) => uno.unidad === null && uno.precio !== null) && (
    <>
      <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{W.sinUnidad}</Text>
      <View style={{ width: ancha ? scale.space * 9 : undefined }}>
        <Interruptor
          options={SIN_UNIDAD}
          labels={LAS_UNIDADES}
          picked={sinUnidad}
          onPick={(cual) => {
            deNuevo();
            setSinUnidad(cual);
          }}
        />
      </View>
    </>
  );
  const lista = (cabeza: ReactElement | null, pie: ReactElement | null = null) => (
    <FlatList
      style={{ flex: 1, backgroundColor: cabeza === null ? PALETTE.superficie : undefined }}
      data={vistos}
      keyExtractor={(_uno, i) => String(i)}
      initialNumToRender={20}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ItemSeparatorComponent={Separador}
      ListHeaderComponent={cabeza}
      ListFooterComponent={pie}
      ListEmptyComponent={<Vacio line={W.vacia} />}
      renderItem={({ item }) => (
        <Fila
          visto={item}
          ancha={ancha}
          onElegir={(id) => {
            if (busy) return;
            deNuevo();
            setElegidos((antes) => ({ ...antes, [sinAcentos(item.nombre)]: id }));
          }}
        />
      )}
    />
  );
  const cuenta = vistos.length > 0 && (
    <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.tinta }}>
      {[nuevos > 0 ? W.nuevos(nuevos) : null, cambian > 0 ? W.cambian(cambian) : null, fuera > 0 ? W.fuera(fuera) : null].filter(Boolean).join(' · ')}
    </Text>
  );
  const dicho = problema !== null && (
    <Text accessibilityLiveRegion="polite" style={{ flex: ancha ? 1 : undefined, fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>
  );
  const botones = (
    <>
      <BotonLleno label={W.cancelar} variante="discreto" off={busy} onPress={cerrar} />
      <BotonLleno label={boton} variante="principal" off={nuevos + cambian === 0 || taken === null} busy={busy} onPress={() => void guardar()} />
    </>
  );
  if (!ancha) {
    // ⚠️ THE BOX SCROLLS WITH HER LINES: over a phone's keyboard there is room for one of the two, and never for both held still.
    // ⚠️ THE ROOM AT THE EDGES IS THE INNER VIEW'S: over the keyboard `KeyboardAvoidingView` writes its own `paddingBottom`, and
    // on Android it kept it, so the buttons sat under the gesture bar.
    // ⚠️ WITH THE PHONE'S LARGEST LETTERS the title and the buttons alone filled what a keyboard leaves, and *Guardar* went behind it:
    // there they scroll with the rest, until the keyboard goes down.
    const apretado = alto.ahora < alto.lleno * 0.85 && alto.ahora < LETRAS_DE_ALTO * scale.bodySize * fontScale;
    const cierre = (
      <View style={{ gap: scale.space, paddingTop: apretado ? scale.space : 0 }}>
        {cuenta}
        {dicho}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: scale.space }}>{botones}</View>
      </View>
    );
    return (
      <Modal visible animationType="slide" onRequestClose={busy ? undefined : cerrar}>
        <KeyboardAvoidingView behavior={comportamientoTeclado(Platform.OS, Platform.Version)} style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
          <View
            onLayout={({ nativeEvent: { layout } }) => setAlto(({ lleno }) => ({ ahora: layout.height, lleno: Math.max(lleno, layout.height) }))}
            style={{ flex: 1, gap: scale.space, paddingHorizontal: scale.space, paddingTop: insets.top + scale.space, paddingBottom: insets.bottom + scale.space }}
          >
            {apretado ? null : titulo}
            {lista(
              <View style={{ gap: scale.rowGap, paddingBottom: scale.rowGap }}>
                {apretado ? titulo : null}
                {pega}
                <View style={{ height: scale.rowGap }} />
                {preguntaUnidad}
                {asiQuedan}
              </View>,
              apretado ? cierre : null,
            )}
            {apretado ? null : cierre}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Velo onPress={busy ? () => {} : cerrar} label={W.cancelar} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', padding: scale.space * 1.5 }}>
        <View
          style={{ flex: 1, width: '100%', maxWidth: LISTA_ANCHO, padding: scale.space * 1.5, gap: scale.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.fondo }}
        >
          {titulo}
          <View style={{ flex: 1, flexDirection: 'row', gap: scale.space * 1.5 }}>
            <View style={{ flex: 2, gap: scale.rowGap }}>
              {pega}
              <BotonLleno label={W.archivo} icon="cloud-upload-outline" variante="discreto" off={busy} onPress={() => void abrir()} />
              <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{W.archivoTexto}</Text>
            </View>
            <View style={{ flex: 3, gap: scale.rowGap }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
                {asiQuedan}
                {preguntaUnidad}
              </View>
              {lista(null)}
              {cuenta}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: scale.space }}>
            {dicho}
            {botones}
          </View>
        </View>
      </View>
    </View>
  );
}

function Fila({ visto, ancha, onElegir }: { visto: Visto; ancha: boolean; onElegir: (id: string) => void }) {
  const { scale } = useDensity();
  const { nombre, centavos, unidad, pasillo, estado, entry, entre } = visto;
  const fuera = estado !== 'nuevo' && estado !== 'cambia';
  const chica = { fontSize: scale.smallSize, color: PALETTE.tintaApagada } as const;
  const elNombre = (
    <>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: fuera ? PALETTE.tintaApagada : PALETTE.tinta }}>{nombre}</Text>
      {pasillo === null || estado !== 'nuevo' ? null : <Text style={chica}>{pasillo}</Text>}
      {entry === null || searchKey(entry.name) === searchKey(nombre) ? null : <Text style={chica}>{W.esTu(entry.name)}</Text>}
    </>
  );
  const elPrecio = (
    <>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: fuera ? PALETTE.tintaApagada : PALETTE.tinta }}>
        {centavos === null ? '' : priceLabel(centavos, unidad)}
      </Text>
      {estado === 'cambia' || estado === 'otraUnidad' ? <Text style={chica}>{W.antes(entry?.price ?? '')}</Text> : null}
    </>
  );
  const elEstado = <Text style={{ flex: ancha ? 2 : undefined, fontSize: scale.smallSize, fontWeight: '700', color: TINTA[estado] }}>{W.estado[estado]}</Text>;
  return (
    <View style={{ gap: scale.rowGap, paddingHorizontal: scale.space, paddingVertical: scale.rowGap, backgroundColor: PALETTE.superficie }}>
      {ancha ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
          <View style={{ flex: 3 }}>{elNombre}</View>
          <View style={{ flex: 2, alignItems: 'flex-end' }}>{elPrecio}</View>
          {elEstado}
        </View>
      ) : (
        // Very large letters: the price goes under the name, and no word is cut in its middle.
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: scale.space }}>
          <View style={{ flexShrink: 1 }}>
            {elNombre}
            {elEstado}
          </View>
          <View style={{ alignItems: 'flex-end' }}>{elPrecio}</View>
        </View>
      )}
      {entre.length > 0 && (estado === 'dudoso' || entry !== null) && (
        <View accessibilityLabel={W.estado.dudoso} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scale.rowGap }}>
          {entre.map((una) => (
            <BotonLleno key={una.id} label={una.name} variante={una.id === entry?.id ? 'suave' : 'discreto'} onPress={() => onElegir(una.id)} />
          ))}
        </View>
      )}
    </View>
  );
}
