import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKitchen, useMenu, usePlatillos, useSuRol } from '@/api/hooks';
import type { Kitchen } from '@/api/kitchen';
import type { Platillos } from '@/api/platillos';
import { useImportar } from '@/api/useImportar';
import { platillosPropuestos } from '@/lib/propuestaDeMenu';
import { useNota } from '@/lib/NotaProvider';
import { deviceStore } from '@/lib/store';
import {
  borradorDe,
  cambiarExtras,
  cambiarGrupo,
  cambiarRenglon,
  conLoQueDijo,
  conLoQueTiene,
  dejarAMedias,
  extrasDe,
  loQueDejo,
  platillosDe,
  porResponder,
  yaEsta,
  yaEstan,
  yaGuardado,
  type AMedias,
  type Borrador,
} from '@/lib/traerMenu';
import { ES } from '@/strings';
import { letraEncabezado, letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { DosLados } from '@/ui/DosLados';
import { Formulario } from '@/ui/Formulario';
import { DudaDeExtras, DudaDeGrupo, DudaDeRenglon, FilaDePlatillo, precioLeido } from '@/ui/PorRevisar';
import { TecladoListo } from '@/ui/TecladoListo';

// ============================================================================
// *TRAER MI MENÚ ESCRITO* — her menu, as she already sends it, read into dishes. Card 128. She pastes it, sees each
// dish, answers what was in doubt, and saves. ⚠️ NOTHING IS SAVED BEFORE SHE SEES IT, and nothing in doubt ever
// is; the rest goes without waiting for it. What she did is kept on this phone until it is all saved.
// Wide, the same pieces: what she works on at the left, the count and the button at the right.
// ============================================================================

const W = ES.traerMenu;
const PAD = 'traer-menu-listo';
const NADA = borradorDe([]);

function volver() {
  if (router.canGoBack()) router.back();
  else router.replace('/platillos');
}

export default function TraerMenu() {
  const kitchen = useKitchen();
  const rol = useSuRol(kitchen?.id ?? null);
  const platillos = usePlatillos(kitchen?.id ?? null);
  const { menu, ofrecido } = useMenu(kitchen?.id ?? null);

  const puede = rol.data === 'owner' || rol.data === 'manager';
  // Her text saved under *Tu menú* is where she starts, so it is waited for; unread, she pastes it.
  const listo = !ofrecido || menu.data !== undefined || menu.isError;
  if (kitchen !== null && puede && platillos.data?.seOfrecen === true && listo) {
    return <Traer key={kitchen.id} kitchen={kitchen} actual={platillos.data} escrito={menu.data?.texto ?? ''} />;
  }
  const no = rol.data !== undefined && !puede ? ES.platillos.soloMirar : platillos.data?.seOfrecen === false ? ES.platillos.apagado : null;
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={W.titulo} volver={{ label: W.volver, onPress: volver }} />
      <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
        {no !== null ? (
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{no}</Text>
        ) : rol.isError || platillos.isError ? (
          <>
            <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.cocina.sinLeer}</Text>
            <BotonLleno
              label={ES.cocina.otraVez}
              busy={rol.isFetching || platillos.isFetching}
              onPress={() => void (rol.isError ? rol.refetch() : platillos.refetch())}
            />
          </>
        ) : (
          <ActivityIndicator color={PALETTE.accion} />
        )}
      </View>
    </View>
  );
}

function Traer({ kitchen, actual, escrito }: { kitchen: Kitchen; actual: Platillos; escrito: string }) {
  const insets = useSafeAreaInsets();
  const ancha = useAncha();
  // With large letters the header and the button scroll with her dishes.
  const grande = useLetraGrande();
  const { avisar } = useNota();
  const { importar, deshacer } = useImportar(kitchen.id);
  const [dejado] = useState(() => loQueDejo(deviceStore(), kitchen.id));
  const [amedias, setAmedias] = useState<AMedias>(dejado ?? { texto: escrito, leido: NADA, dicho: NADA });
  const [revisando, setRevisando] = useState(dejado !== null && dejado.dicho.renglones.length + dejado.dicho.grupos.length > 0);
  const [busy, setBusy] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const aqui = useRef(true);
  useEffect(() => {
    aqui.current = true;
    return () => {
      aqui.current = false;
    };
  }, []);

  const { texto, leido, dicho } = amedias;
  /** Every change is kept on the phone as it is made. */
  function pon(nuevo: AMedias) {
    setProblema(null);
    setAmedias(nuevo);
    dejarAMedias(deviceStore(), kitchen.id, nuevo);
  }
  const di = (nuevo: Borrador) => pon({ ...amedias, dicho: nuevo });

  function leer() {
    Keyboard.dismiss();
    const nuevo = borradorDe(platillosPropuestos(texto));
    if (nuevo.renglones.length + nuevo.grupos.length === 0) return setProblema(W.nada);
    pon({ texto, leido: nuevo, dicho: conLoQueTiene(conLoQueDijo(nuevo, leido, dicho), actual) });
    return setRevisando(true);
  }

  async function guardar() {
    if (busy) return;
    Keyboard.dismiss();
    setProblema(null);
    setBusy(true);
    const resultado = await importar(dicho);
    if (aqui.current) setBusy(false);
    if (resultado.tipo === 'problema') return setProblema(resultado.texto);
    if (resultado.tipo === 'nada') return undefined;
    const { importado, alGuardar } = resultado;
    const cerrado = yaGuardado(dicho, importado, alGuardar);
    const faltan = porResponder(cerrado, alGuardar).size;
    const antes = amedias;
    const terminado = faltan === 0;
    if (terminado) dejarAMedias(deviceStore(), kitchen.id, null);
    else pon({ ...antes, dicho: cerrado });
    avisar(
      W.guardados(importado.nuevos.size, faltan),
      async () => {
        const deshecho = await deshacer(importado, alGuardar);
        if ('problema' in deshecho) return W.noSeDeshizo(deshecho.problema);
        // Her answers come back with it: she did not lose the work, only the save.
        dejarAMedias(deviceStore(), kitchen.id, antes);
        if (aqui.current) setAmedias(antes);
        return deshecho.quedan.length === 0 ? null : W.quedaron(deshecho.quedan.join(', '));
      },
      { hecho: W.deshecho, fallo: (porque) => porque },
    );
    if (terminado && aqui.current) volver();
    return undefined;
  }

  const banda = <Banda titulo={W.titulo} antetitulo={kitchen.displayName} volver={{ label: W.volver, onPress: () => !busy && volver() }} />;
  // Out of the form's own margins, which the header has already.
  const bandaAdentro = <View style={{ marginHorizontal: -SIZE.space * 2, marginTop: -insets.top }}>{banda}</View>;
  const arriba = { flex: 1, marginTop: grande ? insets.top : 0 } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const error = problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>;

  if (!revisando) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {!grande && banda}
        <Formulario style={arriba} contentContainerStyle={{ paddingHorizontal: SIZE.space * 2, paddingTop: grande ? 0 : SIZE.space, paddingBottom: SIZE.space * 2 + insets.bottom, gap: SIZE.space }}>
          {grande && bandaAdentro}
          <Text style={quieto}>{W.como}</Text>
          <Campo
            label={W.caja}
            value={texto}
            onChangeText={(nuevo) => pon({ ...amedias, texto: nuevo })}
            placeholder={W.ejemplo}
            autoCapitalize="sentences"
            multiline
            alto={SIZE.tapTarget * (ancha ? 8 : 5)}
            textAlignVertical="top"
            submitBehavior="newline"
            returnKeyType="default"
          />
          {error}
          <BotonLleno variante="principal" label={W.leer} onPress={leer} />
        </Formulario>
      </View>
    );
  }

  const platillos = platillosDe(dicho);
  const ya = yaEstan(dicho, platillos, actual);
  const faltan = porResponder(dicho, actual);
  const seGuardan = platillos.filter((p) => p.falta === null && !ya.has(p.clave)).length;
  const elegibles = platillos.filter((p) => p.falta === null);
  const renglon = (clave: string) => dicho.renglones.find((r) => r.clave === clave) ?? null;
  // A greeting or her hours is no question; it is shown below, among what is not saved.
  const enDuda = dicho.renglones.filter((r) => r.duda !== null && r.guardado === null && !ya.has(r.clave) && !(r.duda === 'pareceAviso' && r.precio === '' && r.estado === 'fuera'));
  const fuera = dicho.renglones.filter((r) => r.estado === 'fuera' && r.guardado === null && !enDuda.includes(r));
  const grupos = dicho.grupos.filter((g) => g.guardado === null && !yaEsta(g, actual));
  const extras = extrasDe(dicho).filter((e) => faltan.has(`x${e.seccion}`) || (dicho.extrasPara[e.seccion] ?? []).length > 0);
  const secciones = dicho.secciones.map((titulo, seccion) => ({ titulo, seccion, suyos: platillos.filter((p) => p.seccion === seccion) })).filter((s) => s.suyos.length > 0);
  // A choice answered for a dish already saved is a save with no new dish.
  const soloCambios = seGuardan === 0 && [...dicho.grupos.filter((g) => g.guardado === null && g.modo === 'elige' && !yaEsta(g, actual)).map((g) => g.para), ...extras.map((e) => dicho.extrasPara[e.seccion] ?? [])].some((para) => para.some((c) => ya.has(c)));

  const encabezado = (titulo: string) => (
    <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta, marginTop: SIZE.space }}>
      {titulo}
    </Text>
  );

  const cuenta = (
    <View style={{ gap: SIZE.rowGap / 2 }}>
      <Text maxFontSizeMultiplier={2.4} style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>{W.cuantos(platillos.length)}</Text>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: faltan.size > 0 ? PALETTE.marca : PALETTE.tintaApagada }}>
        {faltan.size > 0 ? W.porRevisar(faltan.size) : seGuardan === 0 && !soloCambios ? W.yaTodos : W.completos}
      </Text>
    </View>
  );

  const trabajo = (
    <>
      {enDuda.length + grupos.length + extras.length > 0 && encabezado(W.revisa)}
      {enDuda.map((uno) => (
        <DudaDeRenglon
          key={uno.clave}
          borrador={dicho}
          uno={uno}
          platillo={platillos.find((p) => p.clave === uno.clave && uno.estado !== 'tamano') ?? null}
          responde={!faltan.has(uno.clave) && (uno.estado !== 'pendiente' || platillos.some((p) => p.clave === uno.clave && p.falta === null))}
          editable={!busy}
          padId={PAD}
          onCambio={(parte) => di(cambiarRenglon(dicho, uno.clave, parte))}
          onBorrador={di}
        />
      ))}
      {extras.map(({ seccion, extras: suyos }) => (
        <DudaDeExtras
          key={`x${seccion}`}
          seccion={seccion}
          extras={suyos}
          para={dicho.extrasPara[seccion] ?? []}
          responde={!faltan.has(`x${seccion}`)}
          platillos={elegibles}
          editable={!busy}
          onPara={(para) => di(cambiarExtras(dicho, seccion, para))}
        />
      ))}
      {grupos.map((uno) => (
        <DudaDeGrupo
          key={uno.clave}
          uno={uno}
          responde={!faltan.has(uno.clave)}
          platillos={elegibles}
          editable={!busy}
          onCambio={(parte) => di(cambiarGrupo(dicho, uno.clave, parte))}
        />
      ))}

      {platillos.length > 0 && encabezado(W.asiQuedan)}
      {secciones.map(({ titulo, seccion, suyos }) => (
        <View key={seccion} style={{ gap: SIZE.rowGap }}>
          {secciones.length > 1 || titulo !== null ? (
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tintaApagada }}>{titulo ?? W.otros}</Text>
          ) : null}
          {suyos.map((p) => {
            const uno = renglon(p.clave);
            return (
              <FilaDePlatillo
                key={p.clave}
                platillo={p}
                uno={uno?.estado === 'tamano' ? null : uno}
                yaEsta={ya.has(p.clave)}
                editable={!busy}
                padId={PAD}
                onCambio={(parte) => di(cambiarRenglon(dicho, p.clave, parte))}
              />
            );
          })}
        </View>
      ))}

      {fuera.length > 0 && encabezado(W.fuera)}
      {fuera.map((uno) => (
        <View key={uno.clave} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SIZE.space }}>
          <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>
            {uno.precio === '' ? uno.nombre : `${uno.nombre} ${precioLeido(uno.precio)}`}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={W.siEsAyuda(uno.nombre)}
            disabled={busy}
            onPress={() => di(cambiarRenglon(dicho, uno.clave, { estado: uno.duda === null ? 'listo' : 'pendiente' }))}
            style={{ minHeight: SIZE.tapTarget, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{W.siEs}</Text>
          </Pressable>
        </View>
      ))}
    </>
  );

  const hayQueGuardar = seGuardan > 0 || soloCambios;
  const boton = (
    <>
      {error}
      {hayQueGuardar && <BotonLleno variante="principal" label={seGuardan > 0 ? W.guardar(seGuardan) : W.guardarLoDemas} busy={busy} onPress={() => void guardar()} />}
      {hayQueGuardar && faltan.size > 0 && <Text style={quieto}>{W.seQuedan}</Text>}
    </>
  );
  const cambiar = <BotonLleno variante="discreto" label={W.cambiarTexto} onPress={() => !busy && setRevisando(false)} />;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <DosLados
          izquierda={<View style={{ gap: SIZE.space }}>{trabajo}</View>}
          derecha={
            <>
              {cuenta}
              {boton}
              {cambiar}
            </>
          }
        />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {!grande && banda}
      <Formulario style={arriba} contentContainerStyle={{ paddingHorizontal: SIZE.space * 2, paddingBottom: SIZE.space * 3, gap: SIZE.space }}>
        {grande && bandaAdentro}
        {cuenta}
        {trabajo}
        {grande && boton}
        {cambiar}
      </Formulario>
      {!grande && (hayQueGuardar || problema !== null) && (
        <View style={{ paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space, paddingBottom: SIZE.space + insets.bottom, gap: SIZE.rowGap, backgroundColor: PALETTE.superficie, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
          {boton}
        </View>
      )}
      <TecladoListo padId={PAD} label={W.listo} />
    </View>
  );
}
