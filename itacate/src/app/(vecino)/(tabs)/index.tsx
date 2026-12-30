import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Punto } from '@/api/cocinas';
import { apiErrorMessage } from '@/api/errors';
import { useApartados, useCocinas, useTarjetas } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { SIN_DISTANCIAS, usePonerDistancias } from '@/lib/DistanciasProvider';
import { distanciaTexto } from '@/lib/distancia';
import { useDondeBuscar } from '@/lib/DondeBuscarProvider';
import { husoDelTelefono } from '@/lib/huso';
import { ORDEN_INICIAL, distanciasDe, tarjetasDe, type Orden, type Tarjeta } from '@/lib/lista';
import {
  NIVEL_INICIAL,
  claveDeOrigen,
  escondido,
  paddingDelMapa,
  partir,
  pinesDe,
  posicionesDe,
  type Nivel,
} from '@/lib/mapa';
import { fijadoDe } from '@/lib/misCocinas';
import {
  CODIGO_DE_MUESTRA,
  centroDeBusqueda,
  motivoDe,
  ofreceMuestra,
  origenDe,
  puntoDeOrigen,
  type Codigo,
  type Origen,
} from '@/lib/ubicacion';
import { useAhora } from '@/lib/useAhora';
import { marcaDeCocina, porCocina } from '@/lib/tarjeta';
import { usePuntosBuscados } from '@/lib/useGoogle';
import { useDondeEstoy } from '@/lib/useUbicacion';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ApartadoFijado } from '@/ui/ApartadoFijado';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cabeza } from '@/ui/Cabeza';
import { CodigoPostal } from '@/ui/CodigoPostal';
import { CreditoDeGoogle } from '@/ui/CreditoDeGoogle';
import { Formulario } from '@/ui/Formulario';
import { HojaDeLista } from '@/ui/HojaDeLista';
import { Llega } from '@/ui/Llega';
import { MapaDeCocinas } from '@/ui/MapaDeCocinas';
import { Ordenar } from '@/ui/Ordenar';
import { TarjetaCocina } from '@/ui/TarjetaCocina';
import { TarjetaPlatillo } from '@/ui/TarjetaPlatillo';
import { DibujoVacio } from '@/ui/Dibujo';

// ============================================================================
// *CERCA DE TI* — THE KITCHENS CLOSE TO HER: GOOGLE'S MAP, WITH THE LIST SLIDING OVER
// IT. Plan tasks `10.5-iv-a-i` (the list) and `10.5-iv-b-i` (the map — the owner's
// answer 4 of 2026-11-05: *"I'd prefer option C"*, as the family-shell page draws it).
// The first tab since `10.5-v-b`; her account and her way out are on the last, *Tú*.
//
// ⚠️ THE SCREEN IS TWO LAYERS:
//   - the map, the whole screen (`@/ui/MapaDeCocinas`): every kitchen the door sends as
//     a pin — on offer, or faded when quiet — wherever she moves it, pins that overlap
//     as one circle with how many it holds, and her dot where the list is measured from
//     — her location, or her postal code's centre (his answer 5);
//   - the sheet over it (`@/ui/HojaDeLista`): the head that was this screen's head —
//     *Cerca de ti*, where it is measured from with *Cambiar*, *Ordenar* — and the list,
//     at three heights (`@/lib/mapa`). It opens half-way. The map's foot is the sheet's
//     top, so Google's logo stays in sight above the list (`paddingDelMapa`).
//   A pin she taps puts that kitchen's cards first, under *En el mapa*, with *Quitar*,
//   and brings the sheet half-way; a tap on the map's ground lets go of it — as drawn.
// ⚠️ `10.9d-ii` (G39): HER RESERVATION IS PINNED IN THE SHEET'S HEAD (`@/ui/ApartadoFijado`), under
//   where the list is measured from, so it shows at every height of the list; a tap opens
//   *Apartados*, which is no longer a tab.
//
// ⚠️ WHAT IT CARRIES OUT, EVERY RULE ELSEWHERE AND PINNED:
//   - where she is — her location while the app is open, never sent anywhere
//     (`@/lib/useUbicacion`); declined or approximate, her postal code
//     (`@/ui/CodigoPostal`) IN THE SHEET, the map beside it over the city (his ruling of
//     2026-11-03), with *Usar mi ubicación* under it as her way back; outside the zone,
//     *Itacate aún no llega a tu zona* (`@/lib/ubicacion`'s `origenDe`); ⚠️ since
//     `10.5-v-b`, a postal code AT HER PICK even with her location on
//     (`@/lib/DondeBuscarProvider`, chosen on *Dónde buscar*) — and then her phone is not
//     asked at all;
//   - every kitchen the door sends (`@/api/hooks`' `useCocinas`), placed at the door's
//     point, else where her phone found its address (`@/lib/useGoogle`) — the list and
//     the map alike;
//   - its cards, in her pick of the order — *Ahora* until she picks, with *Ordenar*
//     (`@/ui/Ordenar`, plan `10.5-iv-a-iv`) at the head — made again as she walks and
//     every minute, so a window that opens or ends moves its card and fades its pin
//     (`@/lib/lista`, `@/lib/mapa`);
//   - one staggered entrance (`@/ui/Llega`, ADR-035 §2.11): the first cards arrive
//     40 ms apart when the list first draws them — never again on a new order or a
//     return to the tab, which stays mounted;
//   - a pull asks the door and her phone again; so does a return to the front;
//   - a card opens a page — a dish's card the dish's, a quiet kitchen's card hers — and
//     the list hands both pages each kitchen's distance (`@/lib/DistanciasProvider`), a
//     number and never where she is. It stays mounted under them, so as she walks the
//     pages follow.
// ⚠️ `10.5-iv-b-iii` — WHAT GOOGLE'S REPLY DECIDED, AS HE RULED IT ON 2026-11-19, EVENING:
//   - THE LIST HOLDS THE KITCHENS WITHIN 3 KM of where it measures from (D7), and there is
//     no *Ver más lejos*; the map keeps every pin, and a pin she taps beyond 3 km still
//     brings its cards (`@/lib/mapa`'s `partir`). Nothing within 3 km, while the door sent
//     kitchens: *Todavía no hay cocinas a menos de 3 km de aquí. Mueve el mapa para buscar
//     en otra zona.* — the door sent none: the old sentence, still true;
//   - *BUSCAR EN ESTA ZONA*: the map offers it once its centre is more than 1 km from where
//     the list measures (`@/ui/MapaDeCocinas`); a tap makes that centre the list's point —
//     *En esta zona del mapa*, with *Volver a donde estás* in the head — until she lets it
//     go, or picks where to search on *Dónde buscar* (`@/lib/DondeBuscarProvider`). Her dot
//     stays where she is. Outside Wera Cocina's zone: *Itacate aún no llega a esa zona.*;
//   - *GOOGLE MAPS*, small and grey, at the foot of the list (D6): its distances are worked
//     out from Google's points, and the list at full height hides the map and its logo.
// ⚠️ NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): the phone is its instrument.
// ============================================================================

/** How often the cards are made again while she looks, so an ended window drops. */
const CADA_MINUTO = 60_000;

/** Before the sheet's head is measured, its height on a phone, in points. */
const CABEZA_ANTES = 112;

const NINGUNA: ReadonlySet<string> = new Set();

export default function Cerca() {
  const { session } = useAuth();
  const { codigo, zona, elegirCodigo, buscarEnZona, soltarZona } = useDondeBuscar();
  // ⚠️ NEVER ASKED BEFORE SHE SIGNS IN (found on the emulator, 2026-11-08): signed out,
  // this tab mounts for a frame before the guard moves her to the way in, and her phone
  // asked for her location over *Crear cuenta*. Signed in, she is asked here, on *Cerca*.
  const { donde, otraVez, usarUbicacion } = useDondeEstoy(codigo === null && session !== null);
  const cocinas = useCocinas();
  // ⚠️ `10.9d-ii`: her reservation, pinned in the sheet's head (G39) — shown at every height of the list.
  const apartados = useApartados();
  // ⚠️ `10.9e-iii`: her progress on each kitchen's loyalty card, as a mark on its cards (G38) — the order unchanged.
  const misCards = useTarjetas().data;
  const misTarjetas = useMemo(() => porCocina(misCards), [misCards]);
  const buscados = usePuntosBuscados(cocinas.data);
  const ahora = useAhora(CADA_MINUTO);
  const fijado = fijadoDe(apartados.data, ahora);
  const insets = useSafeAreaInsets();
  const [jalando, setJalando] = useState(false);
  const [orden, setOrden] = useState<Orden>(ORDEN_INICIAL);
  const [alto, setAlto] = useState(0);
  const [cabeza, setCabeza] = useState(CABEZA_ANTES);
  const [nivel, setNivel] = useState<Nivel>(NIVEL_INICIAL);
  const [elegidas, setElegidas] = useState<ReadonlySet<string>>(NINGUNA);
  const lista = useRef<FlatList<Tarjeta>>(null);

  // ⚠️ `10.5-iv-b-iii`: where the list measures from — a zone of the map she searched, else her
  // pick — and where SHE is, her dot, which a zone never moves.
  const origen = origenDe(donde, codigo, zona);
  const mide = puntoDeOrigen(origen);
  // From abroad, one tap to where there are kitchens; a neighbour in Mexico is never offered it.
  const deMuestra = ofreceMuestra(origen, husoDelTelefono());
  const desde = puntoDeOrigen(origenDe(donde, codigo));
  // Every card, near or far — the list shows those within 3 km (`partir`), a pin she taps its own.
  const tarjetas = useMemo(
    () => (mide === null || cocinas.data === undefined ? [] : tarjetasDe(cocinas.data, mide, buscados, ahora, orden)),
    [cocinas.data, mide, buscados, ahora, orden],
  );
  const pines = useMemo(
    () => (cocinas.data === undefined ? [] : pinesDe(cocinas.data, buscados, ahora)),
    [cocinas.data, buscados, ahora],
  );
  const { enElMapa, resto } = useMemo(() => partir(tarjetas, elegidas), [tarjetas, elegidas]);

  // The sheet's three heights: full leaves the phone's clock free.
  const arriba = insets.top + SIZE.rowGap;
  const posiciones = useMemo(() => posicionesDe(alto, arriba, cabeza), [alto, arriba, cabeza]);
  const padding = useMemo(() => paddingDelMapa(nivel, posiciones, alto, insets.top), [nivel, posiciones, alto, insets.top]);

  // Each kitchen's distance, to her two pages — and none once the list leaves (her sign-out).
  const ponerDistancias = usePonerDistancias();
  const distancias = useMemo(() => distanciasDe(tarjetas), [tarjetas]);
  useEffect(() => ponerDistancias(distancias), [ponerDistancias, distancias]);
  useEffect(() => () => ponerDistancias(SIN_DISTANCIAS), [ponerDistancias]);

  // A kitchen she tapped that the door no longer sends is let go.
  useEffect(() => {
    if (elegidas.size === 0) return;
    const quedan = [...elegidas].filter((id) => pines.some((pin) => pin.cocina === id));
    if (quedan.length !== elegidas.size) setElegidas(quedan.length === 0 ? NINGUNA : new Set(quedan));
  }, [pines, elegidas]);

  function elegir(ids: readonly string[]) {
    setElegidas(new Set(ids));
    setNivel('medio');
    lista.current?.scrollToOffset({ offset: 0, animated: true });
  }

  function soltar() {
    if (elegidas.size > 0) setElegidas(NINGUNA);
  }

  /** *Buscar en esta zona*: the list measures from the map's centre, and comes half-way to show it. */
  function alBuscarAqui(centro: Punto) {
    buscarEnZona(centro);
    setElegidas(NINGUNA);
    setNivel('medio');
    lista.current?.scrollToOffset({ offset: 0, animated: false });
  }

  function enCodigo(nuevo: Codigo) {
    Keyboard.dismiss();
    elegirCodigo(nuevo);
    setNivel('medio');
  }

  async function refrescar() {
    setJalando(true);
    otraVez();
    try {
      // `10.9d-ii`: her reservations too — the pin sits in this sheet's head.
      await Promise.all([cocinas.refetch(), apartados.refetch()]);
    } finally {
      setJalando(false);
    }
  }

  const hayLista = mide !== null;
  const visibles = enElMapa.length + resto.length;
  const pie = SIZE.space * 2 + escondido(nivel, posiciones);

  const tarjeta = (item: Tarjeta) =>
    item.kind === 'platillo' ? (
      <TarjetaPlatillo
        cocina={item.cocina}
        oferta={item.oferta}
        platillo={item.platillo}
        distancia={item.metros === null ? null : distanciaTexto(item.metros)}
        ahora={ahora}
        marca={marcaDeCocina(misTarjetas, item.cocina.id)}
        onPress={() =>
          router.push({
            pathname: '/platillo/[cocina]/[oferta]/[linea]',
            params: { cocina: item.cocina.id, oferta: item.oferta.id, linea: String(item.platillo.lineNo) },
          })
        }
      />
    ) : (
      <TarjetaCocina
        tarjeta={item}
        ahora={ahora}
        marca={marcaDeCocina(misTarjetas, item.cocina.id)}
        onPress={() => router.push({ pathname: '/cocina/[id]', params: { id: item.cocina.id } })}
      />
    );

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo, overflow: 'hidden' }} onLayout={(e) => setAlto(e.nativeEvent.layout.height)}>
      <MapaDeCocinas
        pines={pines}
        desde={desde}
        claveDeOrigen={claveDeOrigen(origen)}
        cp={codigo === null ? null : codigo.cp}
        elegidas={elegidas}
        padding={padding}
        centroDeBusqueda={centroDeBusqueda(origen)}
        enZona={origen.kind === 'zona'}
        onElegir={elegir}
        onSoltar={soltar}
        onBuscarAqui={alBuscarAqui}
        onVolver={soltarZona}
      />
      {alto > 0 && (
        <HojaDeLista
          alto={alto}
          posiciones={posiciones}
          nivel={nivel}
          onNivel={setNivel}
          onCabeza={setCabeza}
          cabeza={
            <Cabeza
              titulo={ES.cerca.titulo}
              enHoja
              derecha={hayLista && visibles > 1 ? <Ordenar orden={orden} onOrden={setOrden} /> : null}
            >
              {origen.kind === 'zona' ? (
                <EnEstaZona cp={codigo === null ? null : codigo.cp} onVolver={soltarZona} />
              ) : (
                hayLista && <Desde origen={origen} onCambiar={() => router.push('/donde')} />
              )}
              {fijado !== null && (
                <View style={{ paddingTop: SIZE.rowGap / 2 }}>
                  <ApartadoFijado
                    fijado={fijado}
                    puerta={cocinas.data?.find((cocina) => cocina.id === fijado.apartado.cocina.id)}
                    ahora={ahora}
                    onPress={() => router.push('/apartados')}
                  />
                </View>
              )}
            </Cabeza>
          }
        >
          {origen.kind === 'buscando' && (
            <Llega i={0}>
              <Aviso texto={ES.cerca.buscandote} esperando />
            </Llega>
          )}

          {origen.kind === 'zona' && origen.fuera && (
            <Llega i={0}>
              <Aviso texto={ES.mapa.zonaFuera} />
            </Llega>
          )}

          {(origen.kind === 'pide-codigo' || origen.kind === 'fuera') && (
            <Formulario style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: pie }}>
              <Llega i={0} style={{ padding: SIZE.space * 1.5, gap: SIZE.space }}>
                {origen.kind === 'fuera' && (
                  <View style={{ gap: SIZE.rowGap / 2 }}>
                    <Text style={{ fontSize: SIZE.titleSize - 2, ...TITULO, color: PALETTE.tinta }}>{ES.cerca.fueraDeZona}</Text>
                    <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>
                      {ES.cerca.fueraDeZonaDetalle}
                    </Text>
                  </View>
                )}
                {deMuestra && <VerEnCiudadDeMexico onPress={() => enCodigo(CODIGO_DE_MUESTRA)} />}
                <CodigoPostal
                  motivo={origen.kind === 'fuera' ? ES.cerca.otroCodigo : motivoDe(origen.porque)}
                  onLugar={enCodigo}
                  onFocus={() => setNivel('lleno')}
                />
                {origen.kind === 'pide-codigo' && (
                  <BotonLleno label={ES.cerca.usarUbicacion} icon="crosshairs-gps" variante="discreto" onPress={usarUbicacion} />
                )}
              </Llega>
            </Formulario>
          )}

          {hayLista && (
            <FlatList<Tarjeta>
              ref={lista}
              data={resto}
              keyExtractor={(item) => item.key}
              renderItem={({ item, index }) => (
                <Llega i={index}>{tarjeta(item)}</Llega>
              )}
              ListHeaderComponent={
                enElMapa.length > 0 ? (
                  <View style={{ gap: SIZE.space, paddingBottom: SIZE.space }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tintaApagada }}>
                        {ES.mapa.enElMapa}
                      </Text>
                      <Pressable accessibilityRole="button" onPress={soltar} hitSlop={SIZE.rowGap}>
                        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.mapa.quitar}</Text>
                      </Pressable>
                    </View>
                    {enElMapa.map((item) => (
                      <View key={item.key}>{tarjeta(item)}</View>
                    ))}
                    {resto.length > 0 && <View style={{ height: 1, backgroundColor: PALETTE.linea, marginTop: SIZE.rowGap / 2 }} />}
                  </View>
                ) : null
              }
              ListEmptyComponent={
                enElMapa.length > 0 ? null : (
                  <Llega i={0}>
                    {cocinas.isPending ? (
                      <Aviso texto={ES.cerca.cargando} esperando />
                    ) : cocinas.isError ? (
                      <Aviso texto={apiErrorMessage(cocinas.error)} />
                    ) : (
                      <>
                        <Aviso texto={tarjetas.length === 0 ? ES.cerca.vacio : ES.mapa.nadaAqui} dibujo="mapa" />
                        {deMuestra && <VerEnCiudadDeMexico onPress={() => enCodigo(CODIGO_DE_MUESTRA)} />}
                      </>
                    )}
                  </Llega>
                )
              }
              ListFooterComponent={
                visibles > 0 ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <CreditoDeGoogle />
                  </View>
                ) : null
              }
              refreshControl={<RefreshControl refreshing={jalando} onRefresh={() => void refrescar()} />}
              contentContainerStyle={{
                paddingHorizontal: SIZE.space * 1.5,
                paddingTop: SIZE.space,
                paddingBottom: pie,
                gap: SIZE.space,
              }}
            />
          )}
        </HojaDeLista>
      )}
    </View>
  );
}

/** *Ver cocinas en Ciudad de México* — a code is kept nowhere, so from abroad it was typed at every opening. */
function VerEnCiudadDeMexico({ onPress }: { onPress: () => void }) {
  return <BotonLleno label={ES.cerca.verEnCiudadDeMexico} icon="magnify" variante="principal" onPress={onPress} />;
}

/**
 * Where the distances are measured from, and *Cambiar* — which opens *Dónde buscar*,
 * the same screen as *Tú*'s row (`10.5-v-b`), from her location as from a postal code.
 */
function Desde({ origen, onCambiar }: { origen: Origen; onCambiar: () => void }) {
  const desde = origen.kind === 'codigo' ? ES.cerca.desdeCodigo(origen.cp) : ES.cerca.desdeTuUbicacion;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
      <Text style={{ flex: 1, fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{desde}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={ES.cerca.cambiarDonde} onPress={onCambiar} hitSlop={SIZE.rowGap}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.cerca.cambiarCodigo}</Text>
      </Pressable>
    </View>
  );
}

/**
 * `10.5-iv-b-iii`: the head while the list measures from a zone of the map — *En esta zona del
 * mapa*, and *Volver a donde estás* (her postal code's words while she searches from one),
 * which lets the zone go; the map flies back to her.
 */
function EnEstaZona({ cp, onVolver }: { cp: string | null; onVolver: () => void }) {
  const volver = cp === null ? ES.mapa.volverATi : ES.mapa.volverAlCodigo(cp);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
      <Text style={{ flex: 1, fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{ES.mapa.enEstaZona}</Text>
      <Pressable accessibilityRole="button" onPress={onVolver} hitSlop={SIZE.rowGap}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{volver}</Text>
      </Pressable>
    </View>
  );
}

/** One line in the middle of the sheet — while something is on its way, or why there is nothing. */
/** ⚠️ `11.10-ii`: a drawing only on *nothing here yet* (row `11.4`'s map) — never while it reads or on a failure. */
function Aviso({ texto, esperando = false, dibujo }: { texto: string; esperando?: boolean; dibujo?: 'mapa' }) {
  return (
    <View style={{ alignItems: 'center', gap: SIZE.space, paddingVertical: SIZE.space * 3, paddingHorizontal: SIZE.space * 2 }}>
      {dibujo !== undefined && <DibujoVacio dibujo={dibujo} />}
      {esperando && <ActivityIndicator color={PALETTE.accion} />}
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada, textAlign: 'center' }}>{texto}</Text>
    </View>
  );
}
