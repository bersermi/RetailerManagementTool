import { Icono } from '@/ui/Icono';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { esDuena } from '@/api/equipo';
import { useGuardarTerminos, useKitchen, usePage, usePlace, useSuRol, useTarjeta } from '@/api/hooks';
import { colorOf } from '@/api/pagina';
import { CONDICION_MAX, PREMIO_MAX } from '@/api/tarjeta';
import { useNota } from '@/lib/NotaProvider';
import { tarjetaIntacta, tarjetaPropuesta } from '@/lib/propuestas';
import { deviceStore } from '@/lib/store';
import {
  avisoAlGuardar,
  borradorDe,
  cambiaElCartel,
  condicionDe,
  condicionesDe,
  direccionCorta,
  enVivoDe,
  lineaDelCambio,
  marcarCartel,
  previaDe,
  revisarBorrador,
  textoDeDias,
  type Borrador,
} from '@/lib/tarjeta';
import { ES } from '@/strings';
import { TITULO, letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { DosLados } from '@/ui/DosLados';
import { FilaDeRueda } from '@/ui/FilaDeRueda';
import { Formulario } from '@/ui/Formulario';
import { HojaDias } from '@/ui/HojaDias';
import { HojaAlDia, HojaPlazo, HojaSellos } from '@/ui/HojasDeTarjeta';
import { Llega } from '@/ui/Llega';
import { Mosaicos } from '@/ui/Mosaicos';
import { Propuesta } from '@/ui/Propuesta';
import { TarjetaDeLealtad } from '@/ui/TarjetaDeLealtad';

// ============================================================================
// THE CARD'S SETUP — ON ONE SCREEN, NOTHING PRE-CHOSEN, WITH ITS PREVIEW (G7, G8, G15, G34; the
// family-shell page's `cSetup`). Plan task `10.9e-ii`. Opened by *Activar* (`PREPARAR`), by her dashed
// tile on *Hoy* through the card's screen, by *Cambiar el premio, los sellos o cuándo se borran*, and
// by *Abrirla otra vez* once closed.
//   - *¿Qué les das al completarla?* (up to 60 characters, a hint in the box), then — since `10.9o` (the owner's
//     rulings of 2026-12-12; chips until then) — THREE ROWS, each opening a wheel (`@/ui/HojasDeTarjeta`): *¿Cuántos
//     sellos?* (4 to 12), *¿Cuántos puede juntar al día?* (1 to 12, or no limit) and *¿Cuándo se borran sus sellos?*
//     (*Nunca*, two weeks to a year, or typed, 14 to 365 — `@/ui/HojaDias`), counted from her last stamp or her first.
//     The stamps and the days read *Elige* until she chooses; a day's limit and the way of counting start where every
//     card before them was — one a day, from the last;
//   - the first time, over the empty form, a card proposed whole and one tap to fill the form with it
//     (`@/ui/Propuesta`, wera-mx/pendientes#79) — still nothing pre-chosen, and gone once she writes or picks;
//   - *Así la verán tus vecinos*: the card in her kitchen's colour and logo, and its conditions naming her
//     kitchen and its address (G12, G41) — what Itacate shows before her first stamp (`10.9e-iii`);
//   - ⚠️ `10.9m` (the owner's approval of 2026-11-27): HER CONDITION, DISCREET AND FULLY OPTIONAL — one quiet line at
//     the end, *+ Agregar una condición*; tapped, *Condición* with *Quitar* and a box of up to 60 characters, its hint
//     grey. Nothing asks for it: *Activar* and *Guardar cambios* never wait for it, and without one every word here is
//     as before;
//   - *Activar* the first time — then *Listo, ya está en tu Hoy* with her tile and *Ver mi Hoy*; once open the screen
//     is *Editar tu tarjeta* (`10.9m`), *Guardar cambios* — and above it, only while
//     someone holds her card, what her change does to them (`lineaDelCambio`: what only makes it easier reaches them
//     today, anything else waits for their next card); *Abrirla otra vez* once closed (a new version opens it).
// ⚠️ `set_card_terms` IS AWAITED: what her neighbours start on is the database's answer, never a guess.
// ⚠️ THE OWNER'S (G18): a helper never reaches it — no door to it is drawn for her — and if she did, the
// screen says whose it is. NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): the phone is its instrument.
// ============================================================================

type Hoja =
  | { readonly cual: 'sellos' | 'alDia' | 'plazo' }
  | { readonly cual: 'escribir'; readonly inicial: number | null; readonly desdePrimero: boolean };

export default function PrepararTarjeta() {
  const insets = useSafeAreaInsets();
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const page = usePage(kitchenId);
  const place = usePlace(kitchenId);
  const tarjeta = useTarjeta(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const { guardar, busy } = useGuardarTerminos(kitchenId);
  const { avisar } = useNota();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  // `10.9o`: what is open over the screen — a wheel, or the days' box with the way of counting chosen on its wheel.
  const [hoja, setHoja] = useState<Hoja | null>(null);
  // The box opens with the keyboard up only when she taps *+ Agregar una condición* — never when the screen opens.
  const [enfocarCondicion, setEnfocarCondicion] = useState(false);
  const cerrarHoja = useCallback(() => setHoja(null), []);
  const enviando = useRef(false);

  // Filled once, from the card as it is read: empty the first time, her terms after (`borradorDe`).
  useEffect(() => {
    if (borrador === null && tarjeta.data !== undefined) setBorrador(borradorDe(tarjeta.data.terms));
  }, [borrador, tarjeta.data]);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const editando = tarjeta.data?.terms != null && tarjeta.data.open;
  const banda = (
    <Banda
      titulo={editando ? ES.prepararTarjeta.tituloEditar : ES.prepararTarjeta.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: ES.prepararTarjeta.volver, onPress: volver }}
    />
  );
  const quiet = { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada } as const;

  if (listo && tarjeta.data !== undefined) {
    const vivo = enVivoDe(tarjeta.data, new Date());
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, paddingTop: insets.top, paddingBottom: insets.bottom + SIZE.space * 2 }}>
        <View style={{ flex: 1, justifyContent: 'center', padding: SIZE.space * 2, gap: SIZE.space * 1.5 }}>
          <Llega i={0} style={{ alignItems: 'center', gap: SIZE.rowGap }}>
            <Icono name="check-circle" size={SIZE.iconSize * 3} color={PALETTE.accion} />
            <Text accessibilityRole="header" style={{ fontSize: SIZE.titleSize + 2, ...TITULO, color: PALETTE.tinta, textAlign: 'center' }}>
              {ES.loQueUsas.listo}
            </Text>
            <Text style={{ ...quiet, textAlign: 'center' }}>{ES.loQueUsas.nombre.tarjeta}</Text>
          </Llega>
          {vivo !== null && (
            <Llega i={1}>
              <Mosaicos mosaicos={[{ servicio: 'tarjeta', abre: '/tarjeta', vivo: { ...vivo, accion: { etiqueta: ES.tarjeta.sellar, abre: '/sellar' } } }]} />
            </Llega>
          )}
        </View>
        <Llega i={2} style={{ paddingHorizontal: SIZE.space * 2 }}>
          <BotonLleno variante="principal" label={ES.loQueUsas.verMiHoy} onPress={() => router.dismissTo('/')} />
        </Llega>
      </View>
    );
  }

  // ⚠️ Nothing of the owner's is drawn until her role is read (the review of `10.9e-ii`).
  if (kitchen === null || borrador === null || page.data === undefined || rol === undefined) {
    const fallo = tarjeta.isError || page.isError;
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {fallo ? (
            <>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.tarjeta.sinLeer}</Text>
              <BotonLleno
                label={ES.tarjeta.otraVez}
                busy={tarjeta.isFetching || page.isFetching}
                onPress={() => {
                  void tarjeta.refetch();
                  void page.refetch();
                }}
              />
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
              <ActivityIndicator color={PALETTE.accion} />
              <Text style={quiet}>{ES.tarjeta.leyendo}</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  if (!esDuena(rol)) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <Text style={{ margin: SIZE.space * 2, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.tarjetaErrores.soloLaDuena}</Text>
      </View>
    );
  }

  const terms = tarjeta.data?.terms ?? null;
  const cerrada = terms !== null && tarjeta.data?.open === false;
  const primera = terms === null;
  const previa = previaDe(borrador);
  const direccion = direccionCorta(place.data?.address ?? null);
  const linea = lineaDelCambio(tarjeta.data, borrador);
  const propuesta = tarjetaPropuesta(kitchen.giroPrincipal);
  const etiqueta = busy
    ? primera
      ? ES.prepararTarjeta.activando
      : ES.prepararTarjeta.guardando
    : primera
      ? ES.prepararTarjeta.activar
      : cerrada
        ? ES.tarjeta.abrirOtraVez
        : ES.prepararTarjeta.guardar;
  const cambiar = (parte: Partial<Borrador>) => {
    setProblema(null);
    setBorrador({ ...borrador, ...parte });
  };

  async function enviar() {
    if (borrador === null || enviando.current) return;
    const falta = revisarBorrador(borrador);
    if (falta !== null) return setProblema(falta);
    enviando.current = true;
    // What the toast and the poster's row say is read BEFORE the save, against the terms she changed.
    const antes = tarjeta.data;
    const aviso = avisoAlGuardar(antes, borrador);
    const cartel = cambiaElCartel(antes?.terms ?? null, borrador);
    const fallo = await guardar({
      premio: borrador.premio,
      sellos: borrador.sellos as number,
      dias: borrador.dias as number,
      alDia: borrador.alDia,
      desdePrimero: borrador.desdePrimero,
      condicion: condicionDe(borrador),
    });
    enviando.current = false;
    if (fallo !== null) return setProblema(fallo);
    if (primera) return setListo(true);
    if (cartel && kitchenId !== null) marcarCartel(deviceStore(), kitchenId);
    avisar(aviso);
    volver();
  }

  const campos = (
    <>
      {primera && tarjetaIntacta(borrador) && (
        <Propuesta
          texto={ES.propuesta.tarjeta(propuesta.sellos ?? 0, propuesta.premio, textoDeDias(propuesta.dias ?? 0))}
          onUsar={() => cambiar(propuesta)}
        />
      )}
      <View style={{ gap: 4 }}>
        <Campo
          label={ES.prepararTarjeta.premio}
          placeholder={ES.prepararTarjeta.premioEjemplo}
          value={borrador.premio}
          maxLength={PREMIO_MAX}
          autoCapitalize="sentences"
          autoComplete="off"
          onChangeText={(premio) => cambiar({ premio })}
        />
        <Text style={{ alignSelf: 'flex-end', fontSize: SIZE.smallSize - 1, color: PALETTE.tintaApagada }}>
          {ES.prepararTarjeta.cuenta(borrador.premio.length, PREMIO_MAX)}
        </Text>
      </View>
      <FilaDeRueda
        titulo={ES.prepararTarjeta.sellos}
        valor={borrador.sellos === null ? ES.prepararTarjeta.elige : ES.prepararTarjeta.sellosN(borrador.sellos)}
        falta={borrador.sellos === null}
        onPress={() => setHoja({ cual: 'sellos' })}
      />
      <FilaDeRueda titulo={ES.prepararTarjeta.alDia} valor={ES.prepararTarjeta.alDiaN(borrador.alDia)} onPress={() => setHoja({ cual: 'alDia' })} />
      <FilaDeRueda
        titulo={ES.prepararTarjeta.dias}
        valor={borrador.dias === null ? ES.prepararTarjeta.elige : textoDeDias(borrador.dias)}
        nota={borrador.dias === null || borrador.dias === 0 ? null : borrador.desdePrimero ? ES.prepararTarjeta.delPrimero : ES.prepararTarjeta.delUltimo}
        falta={borrador.dias === null}
        onPress={() => setHoja({ cual: 'plazo' })}
      />
      {borrador.condicion === null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ES.prepararTarjeta.agregarCondicion}
          onPress={() => {
            setEnfocarCondicion(true);
            cambiar({ condicion: '' });
          }}
          hitSlop={SIZE.rowGap}
          style={{ alignSelf: 'flex-start', minHeight: SIZE.tapTarget - 8, justifyContent: 'center' }}
        >
          <Text style={{ fontSize: SIZE.smallSize + 1, fontWeight: '600', color: PALETTE.accion }}>{ES.prepararTarjeta.agregarCondicion}</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 4 }}>
          <Campo
            label={ES.prepararTarjeta.condicion}
            accion={{ etiqueta: ES.prepararTarjeta.quitar, onPress: () => cambiar({ condicion: null }) }}
            placeholder={ES.prepararTarjeta.condicionEjemplo}
            value={borrador.condicion}
            maxLength={CONDICION_MAX}
            autoCapitalize="sentences"
            autoComplete="off"
            autoFocus={enfocarCondicion}
            onChangeText={(condicion) => cambiar({ condicion })}
          />
          <Text style={{ alignSelf: 'flex-end', fontSize: SIZE.smallSize - 1, color: PALETTE.tintaApagada }}>
            {ES.prepararTarjeta.cuenta(borrador.condicion.length, CONDICION_MAX)}
          </Text>
        </View>
      )}
    </>
  );
  const vista = (
    <>
      <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
          {ES.prepararTarjeta.asiLaVeran}
        </Text>
        <TarjetaDeLealtad
          cocinaId={kitchen.id}
          nombre={kitchen.displayName}
          color={colorOf(page.data, kitchen.giroPrincipal)}
          logo={page.data.logo}
          sellos={0}
          de={previa.sellos}
          premio={previa.premio}
          dias={previa.dias}
          desdePrimero={previa.desdePrimero}
          condicion={previa.condicion}
        />
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
          {condicionesDe(kitchen.displayName, direccion, previa.sellos, previa.premio, previa.dias, previa.condicion, previa.alDia, previa.desdePrimero)}
        </Text>
      </View>
      {linea !== null && (
        <View style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: linea.masFacil ? PALETTE.accionSuave : PALETTE.superficie }}>
          <Text style={{ fontSize: SIZE.smallSize + 1, lineHeight: 20, color: linea.masFacil ? PALETTE.accion : PALETTE.tinta }}>
            <Text style={{ fontWeight: '700' }}>{linea.fuerte}</Text>
            {linea.resto === null ? '' : ` ${linea.resto}`}
          </Text>
        </View>
      )}
    </>
  );
  const guardarla = (
    <>
      {problema !== null && <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      <BotonLleno variante="principal" label={etiqueta} busy={busy} onPress={() => void enviar()} />
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {banda}
      {ancha ? (
        <DosLados
          izquierda={<View style={{ gap: SIZE.space * 1.5, padding: SIZE.space * 1.5, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>{campos}</View>}
          derecha={
            <>
              {vista}
              {guardarla}
            </>
          }
        />
      ) : (
        <>
          <Formulario
            contentContainerStyle={{ paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space * 1.5, paddingBottom: SIZE.space * 2, gap: SIZE.space * 1.5 }}
          >
            {campos}
            {vista}
          </Formulario>
          {/* ⚠️ `10.5b-vi-c`: the refusal sits with its button. At the end of the form it was under the preview, out of
              sight, and *Activar* looked as if it did nothing (the pass, 2026-11-30). */}
          <View style={{ gap: SIZE.rowGap, paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space, paddingBottom: insets.bottom + SIZE.space, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
            {guardarla}
          </View>
        </>
      )}
      {hoja?.cual === 'sellos' && (
        <HojaSellos
          sellos={borrador.sellos}
          alDia={borrador.alDia}
          premio={previa.premio}
          onCerrar={cerrarHoja}
          onListo={(sellos) => {
            setHoja(null);
            cambiar({ sellos });
          }}
        />
      )}
      {hoja?.cual === 'alDia' && (
        <HojaAlDia
          alDia={borrador.alDia}
          sellos={borrador.sellos}
          onCerrar={cerrarHoja}
          onListo={(alDia) => {
            setHoja(null);
            cambiar({ alDia });
          }}
        />
      )}
      {hoja?.cual === 'plazo' && (
        <HojaPlazo
          dias={borrador.dias}
          desdePrimero={borrador.desdePrimero}
          onCerrar={cerrarHoja}
          onListo={(dias, desdePrimero) => {
            setHoja(null);
            cambiar({ dias, desdePrimero });
          }}
          onEscribir={(inicial, desdePrimero) => setHoja({ cual: 'escribir', inicial, desdePrimero })}
        />
      )}
      {hoja?.cual === 'escribir' && (
        <HojaDias
          inicial={hoja.inicial}
          desdePrimero={hoja.desdePrimero}
          onCerrar={cerrarHoja}
          onListo={(dias) => {
            setHoja(null);
            cambiar({ dias, desdePrimero: hoja.desdePrimero });
          }}
        />
      )}
    </View>
  );
}
