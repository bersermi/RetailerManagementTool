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

import { useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isoDay, priceLabel, type CatalogEntry } from '@/api/catalog';
import { catalogWriteErrorMessage } from '@/api/catalogWrite';
import { apiErrorMessage } from '@/api/errors';
import { useSuLista } from '@/api/hooks';
import { enCaja, type Cambios } from '@/api/priceTable';
import { altasDe, leerLista, verLista, type Altas, type Estado, type Visto } from '@/api/suLista';
import { abrirLista } from '@/lib/abrirLista';
import { newWriteId } from '@/lib/ids';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { LISTA_ANCHO } from '@/theme/ventana';
import { comportamientoTeclado } from '@/lib/teclado';
import { BotonLleno } from '@/ui/BotonLleno';
import { Interruptor } from '@/ui/Interruptor';
import { Separador } from '@/ui/Separador';
import { Vacio } from '@/ui/Vacio';
import { Velo } from '@/ui/Velo';

const SIN_UNIDAD = ['pza', 'kg'] as const;
const LAS_UNIDADES = { pza: ES.units.pza, kg: ES.units.kg };
const W = ES.suLista;

const TINTA: Readonly<Record<Estado, string>> = {
  nuevo: PALETTE.accion,
  cambia: PALETTE.compra,
  igual: PALETTE.tintaApagada,
  repetido: PALETTE.tintaApagada,
  sinPrecio: PALETTE.error,
  ilegible: PALETTE.error,
  otraUnidad: PALETTE.error,
  retirado: PALETTE.error,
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
  const { shopId, factors, bases, taken, failed, crear, busy, refrescar } = useSuLista();
  const [texto, setTexto] = useState('');
  const [sinUnidad, setSinUnidad] = useState<(typeof SIN_UNIDAD)[number]>('pza');
  const [mal, setMal] = useState<string | null>(null);
  const intento = useRef<{ altas: Altas; precios: Cambios } | null>(null);

  const renglones = useMemo(() => leerLista(texto), [texto]);
  const vistos = useMemo(
    () => verLista(renglones, entries, taken?.retirados ?? [], factors, sinUnidad),
    [renglones, entries, taken, factors, sinUnidad],
  );
  const nuevos = vistos.filter((uno) => uno.estado === 'nuevo').length;
  const cambian = vistos.filter((uno) => uno.estado === 'cambia').length;
  const fuera = vistos.length - nuevos - cambian;
  const problema = mal ?? (failed === null ? null : catalogWriteErrorMessage(failed));

  function cambiarTexto(next: string) {
    // Another list is another try, and what the last one left is read first.
    if (intento.current !== null) void refrescar();
    intento.current = null;
    setMal(null);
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
  const dentro = (
    <>
      <Text accessibilityRole="header" style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{W.traer}</Text>
      <View style={{ flex: 1, flexDirection: ancha ? 'row' : 'column', gap: scale.space * (ancha ? 1.5 : 1) }}>
        <View style={{ flex: 2, gap: scale.rowGap }}>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{W.pega}</Text>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ancha ? W.pegaTexto : W.pegaTelefono}</Text>
          <TextInput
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
              flex: 1,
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
          {ancha ? (
            <>
              <BotonLleno label={W.archivo} icon="cloud-upload-outline" variante="discreto" off={busy} onPress={() => void abrir()} />
              <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{W.archivoTexto}</Text>
            </>
          ) : null}
        </View>
        <View style={{ flex: 3, gap: scale.rowGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
            <Text style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{W.asiQuedan}</Text>
            {renglones.some((uno) => uno.unidad === null && uno.precio !== null) ? (
              <>
                <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{W.sinUnidad}</Text>
                <View style={{ width: scale.space * 9 }}>
                  <Interruptor options={SIN_UNIDAD} labels={LAS_UNIDADES} picked={sinUnidad} onPick={setSinUnidad} />
                </View>
              </>
            ) : null}
          </View>
          <FlatList
            style={{ flex: 1, backgroundColor: PALETTE.superficie }}
            data={vistos}
            keyExtractor={(_uno, i) => String(i)}
            initialNumToRender={20}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={Separador}
            ListEmptyComponent={<Vacio line={W.vacia} />}
            renderItem={({ item }) => <Fila visto={item} />}
          />
          {vistos.length === 0 ? null : (
            <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.tinta }}>
              {[nuevos > 0 ? W.nuevos(nuevos) : null, cambian > 0 ? W.cambian(cambian) : null, fuera > 0 ? W.fuera(fuera) : null].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: scale.space }}>
        {problema === null ? null : (
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>
        )}
        <BotonLleno label={W.cancelar} variante="discreto" off={busy} onPress={cerrar} />
        <BotonLleno label={boton} variante="principal" off={nuevos + cambian === 0 || taken === null} busy={busy} onPress={() => void guardar()} />
      </View>
    </>
  );
  if (!ancha) {
    return (
      <Modal visible animationType="slide" onRequestClose={busy ? undefined : cerrar}>
        <KeyboardAvoidingView
          behavior={comportamientoTeclado(Platform.OS, Platform.Version)}
          style={{ flex: 1, gap: scale.space, paddingHorizontal: scale.space, paddingTop: insets.top + scale.space, paddingBottom: insets.bottom + scale.space, backgroundColor: PALETTE.fondo }}
        >
          {dentro}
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
          {dentro}
        </View>
      </View>
    </View>
  );
}

function Fila({ visto }: { visto: Visto }) {
  const { scale } = useDensity();
  const { nombre, centavos, unidad, pasillo, estado, entry } = visto;
  const fuera = estado !== 'nuevo' && estado !== 'cambia';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space, paddingHorizontal: scale.space, paddingVertical: scale.rowGap }}>
      <View style={{ flex: 3 }}>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: fuera ? PALETTE.tintaApagada : PALETTE.tinta }}>{nombre}</Text>
        {pasillo === null || estado !== 'nuevo' ? null : <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{pasillo}</Text>}
      </View>
      <View style={{ flex: 2, alignItems: 'flex-end' }}>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: fuera ? PALETTE.tintaApagada : PALETTE.tinta }}>
          {centavos === null ? '' : priceLabel(centavos, unidad)}
        </Text>
        {estado === 'cambia' || estado === 'otraUnidad' ? <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{W.antes(entry?.price ?? '')}</Text> : null}
      </View>
      <Text style={{ flex: 2, fontSize: scale.smallSize, fontWeight: '700', color: TINTA[estado] }}>{W.estado[estado]}</Text>
    </View>
  );
}
