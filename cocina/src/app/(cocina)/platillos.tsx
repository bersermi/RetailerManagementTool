import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { agotadosEnCola, deLaCocina } from '@/api/cola';
import { guardada } from '@/api/fotos';
import { useKitchen, useMarcarAgotado, usePlatillos, usePoderes, useServicios, useSuRol, useDondeEsta, useSucursales } from '@/api/hooks';
import { seOfrece } from '@/api/menu';
import type { Grupo as Lista, Platillo, Platillos, QueNoHay } from '@/api/platillos';
import { sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { hoyDe, menuParaVender, porqueNoHay } from '@/lib/agotados';
import { useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { useNota } from '@/lib/NotaProvider';
import { enCuantos, opcionesTexto, reglaTexto } from '@/lib/opciones';
import { partesDe, precioTexto } from '@/lib/platillos';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { dondeCuestaOtro } from '@/lib/preciosDeLugar';
import { abiertasDe } from '@/lib/sucursal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cuarto } from '@/ui/Cuarto';
import { EditorDePlatillo } from '@/ui/EditorDePlatillo';
import { Fila } from '@/ui/Fila';
import { Foto } from '@/ui/Foto';
import { Grupo } from '@/ui/Grupo';
import { HayHoy } from '@/ui/HayHoy';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { HojaDeOpciones } from '@/ui/HojaDeOpciones';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { useAtras } from '@/ui/Paso';
import { Segmento } from '@/ui/Segmento';
import { SinSenal } from '@/ui/SinSenal';
import { TablaDeMenu } from '@/ui/TablaDeMenu';
import { Text } from '@/ui/Texto';

// ============================================================================
// *MENÚ*: her dishes, by the parts of her menu. Card 129 of the board, on `0113`; ⚠️ off for
// everyone while Wera's switch `platillos` is off. A dish opens where it is changed; *Agregar
// platillo* asks its name and its price. A helper reads it, and its names and prices are not hers.
// ⚠️ CARD 131: the switch at a dish's end is *hay hoy*, anybody's who works there, one tap and no save:
// it is on the phone at once and goes with the queue (`useMarcarAgotado`).
//
// ⚠️ ON A PHONE a dish opens a screen of its own (`/platillo`); IN A WIDE WINDOW it opens beside the
// list, which stays in sight. Another dish tapped with something unsaved asks first. There, whoever may change it also has it
// in a table (`@/ui/TablaDeMenu`): many prices at once.
// ⚠️ `unknown` IS NOT `none`: a menu not read says so, never *Escribe lo que vendes*.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

/** What the box at the right holds: nothing, a new dish, or one of hers. `vuelta` empties it for another. */
interface Abierto {
  readonly platillo: Platillo | null;
  readonly vuelta: number;
  readonly recien?: string;
}

export default function Menu() {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const platillos = usePlatillos(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  // Card 227: with several places, which one what she marks is of.
  const abiertas = abiertasDe(useSucursales(kitchenId).data);
  const { donde } = useDondeEsta(kitchenId);
  const conTexto = seOfrece(useServicios(kitchenId).data);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const { avisar } = useNota();
  const [opciones, setOpciones] = useState<Lista | null>(null);
  const [sucio, setSucio] = useState(false);
  // Where she was going when something was still unsaved; `volver` leaves the room.
  const [pendiente, setPendiente] = useState<Abierto | 'volver' | 'lista' | 'tabla' | null>(null);
  const [enTabla, setEnTabla] = useState(false);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);
  // Turned upright with one open, it stays open as the whole screen, and back closes it.
  const cerrarlo = useCallback(() => (sucio ? setPendiente('lista') : setAbierto(null)), [sucio]);
  useAtras(!ancha && abierto !== null ? cerrarlo : null);

  // ⚠️ What another device changes is drawn a moment later; what she is writing, in the table or in a dish, is hers and stays.
  useEnVivo(kitchenId);

  const menu = platillos.data;
  const senal = useSenal();
  const cola = useCola();
  const userId = useAuth().session?.user.id ?? null;
  const ahora = useAhora(60_000);
  const marcar = useMarcarAgotado(kitchenId);
  const onHay = (que: QueNoHay, id: string, hay: boolean) => marcar(que, id, !hay);
  // Her PIN on the owner's own phone: the login is the owner's, the dishes are not hers to write.
  const puede = (rol === 'owner' || rol === 'manager') && sePuede(poderes, 'menu');
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));

  function abrir(platillo: Platillo | null) {
    if (!ancha) return router.push(platillo === null ? '/platillo' : { pathname: '/platillo', params: { id: platillo.id } });
    if (platillo !== null && abierto?.platillo?.id === platillo.id) return;
    const destino = { platillo, vuelta: (abierto?.vuelta ?? 0) + 1 };
    if (sucio) setPendiente(destino);
    else setAbierto(destino);
  }

  function verTabla(si: boolean) {
    setEnTabla(si);
    if (si) setAbierto(null);
  }

  const banda = (
    <Banda
      titulo={ES.platillos.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: ES.platillos.volver, onPress: () => (ancha && sucio ? setPendiente('volver') : salir()) }}
    />
  );

  if (kitchen === null || menu === undefined || !menu.seOfrecen) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {menu !== undefined && !menu.seOfrecen ? (
            <Text style={texto}>{ES.platillos.apagado}</Text>
          ) : platillos.isError && menu === undefined ? (
            <>
              <Text style={texto}>{ES.platillos.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={platillos.isFetching} onPress={() => void platillos.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const hoy = hoyDe(menu, ahora);
  // ⚠️ Her page shows her dishes once one is sold, and the text she wrote before only until then.
  const losVen = menu.platillos.some((p) => p.activo);
  // ⚠️ Who changes no price reads what is charged where this phone is; who does, the menu's own, and which places charge another.
  const comoSeCobra = puede ? menu : menuParaVender(menu, donde.k === 'aqui' ? donde.sucursal.id : null);
  const lista = (
    <>
      {senal === false && (
        <SinSenal sinSenal leidoEn={new Date(platillos.dataUpdatedAt)} porEnviar={agotadosEnCola(deLaCocina(cola, userId, kitchen.id))} ahora={ahora} />
      )}
      {menu.platillos.length > 0 && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{donde.k === 'aqui' ? `${ES.platillos.comoHay} ${ES.preciosDeLugar.hayEn(donde.sucursal.nombre)}` : ES.platillos.comoHay}</Text>}
      {menu.platillos.length === 0 ? (
        <>
          {puede && <AsiFuncionaVacia kitchenId={kitchen.id} servicio="menu" vacia />}
          <Text style={texto}>{ES.platillos.vacio}</Text>
        </>
      ) : (
        partesDe(comoSeCobra).map((parte) => (
          <View key={parte.id ?? 'sin'} style={{ gap: SIZE.rowGap }}>
            {parte.nombre !== null && (
              <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
                {parte.nombre}
              </Text>
            )}
            <Grupo sinIconos>
              {parte.platillos.map((p) => (
                <Renglon key={p.id} menu={menu} platillo={p} otros={puede ? dondeCuestaOtro(p, menu, abiertas) : []} hoy={hoy} onHay={onHay} elegido={ancha && abierto?.platillo?.id === p.id} onPress={puede ? () => abrir(p) : undefined} />
              ))}
            </Grupo>
          </View>
        ))
      )}
      {/* ⚠️ Only once she has written one: a kitchen of three dishes never meets the word. */}
      {menu.grupos.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
            {ES.opciones.titulo}
          </Text>
          <Grupo sinIconos>
            {menu.grupos.map((g) => (
              <RenglonDeOpciones key={g.id} hoy={hoy} onHay={onHay} lista={g} platillos={enCuantos(menu, g.id)} onPress={puede ? () => setOpciones(g) : undefined} />
            ))}
          </Grupo>
        </View>
      )}
      {conTexto && losVen && comoSeCobra === menu && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.platillos.losVen}</Text>}
      {rol !== undefined && !puede && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.platillos.soloMirar}</Text>}
      {puede && (
        <Grupo>
          <Fila icono="file-document-outline" titulo={ES.platillos.traer} detalle={ES.platillos.traerDetalle} onPress={() => router.push('/traer-menu')} />
          {conTexto && !losVen && <Fila icono="pencil-outline" titulo={ES.platillos.menuEscrito} detalle={ES.platillos.menuEscritoDetalle} onPress={() => router.push('/menu')} />}
        </Grupo>
      )}
    </>
  );
  const hoja = opciones !== null && (
    <HojaDeOpciones
      kitchenId={kitchen.id}
      menu={menu}
      abre={opciones}
      onCerrar={() => setOpciones(null)}
      onListo={({ kind, nombre }) => {
        setOpciones(null);
        avisar(kind === 'guardada' ? ES.opciones.guardaste(nombre) : ES.platillos.quitaste(nombre));
      }}
    />
  );
  const agregar = puede ? <BotonLleno variante="principal" icon="plus" label={ES.platillos.agregar} onPress={() => abrir(null)} /> : null;

  const conTabla = puede && menu.platillos.length > 0;
  const bandaAncha = (
    <View>
      {banda}
      {conTabla && (
        <View style={{ position: 'absolute', right: SIZE.space * 1.5, bottom: 0, width: 240 }}>
          <Segmento
            mitades={[
              { valor: 'lista', label: ES.tablaMenu.vistas.lista },
              { valor: 'tabla', label: ES.tablaMenu.vistas.tabla },
            ]}
            valor={enTabla ? 'tabla' : 'lista'}
            onCambio={(vista) => (vista === 'tabla' && sucio ? setPendiente('tabla') : verTabla(vista === 'tabla'))}
          />
        </View>
      )}
    </View>
  );

  // ⚠️ With the table in sight no dish is open, so a tablet turned upright loses nothing: what she wrote in it waits (`@/lib/aMedias`).
  if (ancha && conTabla && enTabla) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {bandaAncha}
        <TablaDeMenu
          key={kitchen.id}
          kitchen={kitchen}
          menu={menu}
          onAbrir={(platillo) => {
            setEnTabla(false);
            abrir(platillo);
          }}
        />
        {hoja}
      </View>
    );
  }

  return (
    <Cuarto
      banda={bandaAncha}
      lista={lista}
      sobre={agregar}
      paso={
        puede && abierto !== null ? (
          <EditorDePlatillo
            key={abierto.vuelta}
            enCaja={ancha}
            banda={<Banda titulo={abierto.platillo === null ? ES.platillos.nuevo : ES.platillos.editar} antetitulo={kitchen.displayName} volver={{ label: ES.platillos.volver, onPress: cerrarlo }} />}
            kitchen={kitchen}
            menu={menu}
            platillo={abierto.platillo}
            recien={abierto.recien ?? null}
            onCambio={onCambio}
            onListo={(otro) => setAbierto(otro === null ? null : { platillo: null, vuelta: abierto.vuelta + 1, recien: otro })}
          />
        ) : null
      }
      sinPaso={puede && menu.platillos.length > 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.platillos.eligeUno}</Text>}
      angosto={
        <PantallaConPie banda={banda} pie={agregar} gap={SIZE.space * 1.5}>
          {lista}
        </PantallaConPie>
      }
    >
      {hoja}
      <HojaConfirmar
        visible={pendiente !== null}
        titulo={ES.platillos.salirTitulo}
        texto={ES.platillos.salirTexto}
        confirmar={ES.platillos.salir}
        confirmando={ES.platillos.salir}
        cancelar={ES.platillos.seguir}
        ocupado={false}
        quedarse
        onConfirmar={async () => {
          const destino = pendiente;
          setPendiente(null);
          setSucio(false);
          if (destino === 'volver') salir();
          else if (destino === 'tabla') verTabla(true);
          else setAbierto(destino === 'lista' ? null : destino);
          return null;
        }}
        onCerrar={() => setPendiente(null)}
      />
    </Cuarto>
  );
}

const LADO_DE_FOTO = 44;
const detalle = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
const agotado = { fontSize: SIZE.smallSize, lineHeight: 18, fontWeight: '700', color: PALETTE.marca } as const;

/**
 * One dish: its words open it, the switch at its end says whether there is any today, and under it each size with
 * its own. ⚠️ The two are side by side, never one inside the other: a screen reader finds both.
 */
function Renglon({
  menu,
  platillo: p,
  otros,
  hoy,
  elegido,
  onPress,
  onHay,
}: {
  menu: Platillos;
  platillo: Platillo;
  /** Card 227: the places where it costs something else. */
  otros: readonly string[];
  hoy: string;
  elegido: boolean;
  onPress?: () => void;
  onHay: (que: QueNoHay, id: string, hay: boolean) => void;
}) {
  const grande = useLetraGrande();
  const precio = precioTexto(p);
  const pide = menu.grupos.filter((g) => p.grupos.includes(g.id)).map((g) => g.nombre);
  const porque = p.activo ? porqueNoHay(menu, p, hoy) : null;
  const estado = !p.activo ? ES.platillos.noSeVende : porque === null ? null : ES.platillos.yaNoHay(porque.kind === 'opciones' ? porque.grupo.nombre : porque.kind);
  const palabras = (
    <>
      {p.foto !== null && (
        <View style={{ width: LADO_DE_FOTO, height: LADO_DE_FOTO, borderRadius: ESQUINA.hoja, overflow: 'hidden', backgroundColor: PALETTE.banda }}>
          <Foto foto={guardada(p.foto)} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: estado === null ? PALETTE.tinta : PALETTE.tintaApagada }}>{p.nombre}</Text>
        {p.descripcion !== null && (
          <Text numberOfLines={2} style={detalle}>
            {p.descripcion}
          </Text>
        )}
        {pide.length > 0 && <Text style={detalle}>{pide.join(' · ')}</Text>}
        {p.tamanos.length === 0 && <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: PALETTE.tinta }}>{precio}</Text>}
        {otros.length > 0 && <Text style={detalle}>{ES.preciosDeLugar.otroEn(otros)}</Text>}
        {estado !== null && <Text style={agotado}>{estado}</Text>}
      </View>
    </>
  );
  const cabeza = {
    flex: grande ? undefined : 1,
    minHeight: SIZE.tapTarget + SIZE.rowGap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZE.space,
    paddingLeft: SIZE.space,
    paddingRight: grande ? SIZE.space : 0,
    paddingVertical: SIZE.rowGap,
  } as const;
  return (
    <View style={{ backgroundColor: elegido ? PALETTE.accionSuave : PALETTE.superficie, paddingBottom: p.tamanos.length > 0 ? SIZE.rowGap / 2 : 0 }}>
      <View style={grande ? null : { flexDirection: 'row', alignItems: 'center' }}>
        {onPress === undefined ? (
          <View style={cabeza}>{palabras}</View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[ES.platillos.editarAyuda(p.nombre), precio, estado].filter((x) => x !== null).join('. ')}
            accessibilityState={{ selected: elegido }}
            onPress={onPress}
            style={({ pressed }) => [cabeza, { opacity: pressed ? 0.6 : 1 }]}
          >
            {palabras}
          </Pressable>
        )}
        {p.activo && (
          <HayHoy nombre={p.nombre} hay={porque === null} fijo={porque !== null && porque.kind !== 'marcado'} onCambiar={(hay) => onHay('platillo', p.id, hay)} />
        )}
      </View>
      {p.tamanos.map((t) => (
        <UnaDeVarias
          key={t.id}
          texto={`${t.nombre} ${formatMXN(t.precio)}`}
          nombre={`${p.nombre} ${t.nombre}`}
          hay={t.noHay !== hoy}
          // With the whole dish out, or not on sale, a size's own switch would say something else.
          onHay={p.activo && porque?.kind !== 'marcado' ? (hay) => onHay('tamano', t.id, hay) : null}
        />
      ))}
    </View>
  );
}

/** A size of a dish or an option of a list, with its own switch. */
function UnaDeVarias({ texto, nombre, hay, onHay }: { texto: string; nombre: string; hay: boolean; onHay: ((hay: boolean) => void) | null }) {
  const grande = useLetraGrande();
  return (
    <View
      style={{
        minHeight: onHay === null ? SIZE.tapTarget / 1.5 : SIZE.tapTarget,
        paddingLeft: SIZE.space * 2,
        // Stacked, a line above each: without it the switch under one name reads as the next one's.
        ...(grande ? { paddingTop: SIZE.rowGap, borderTopWidth: 1, borderTopColor: PALETTE.linea } : { flexDirection: 'row', alignItems: 'center' }),
      }}
    >
      <View style={grande ? { paddingRight: SIZE.space } : { flex: 1 }}>
        <Text style={{ fontSize: SIZE.bodySize - 1, color: hay ? PALETTE.tinta : PALETTE.tintaApagada }}>{texto}</Text>
        {!hay && onHay !== null && <Text style={agotado}>{ES.platillos.yaNoHay('marcado')}</Text>}
      </View>
      {onHay !== null && <HayHoy nombre={nombre} hay={hay} onCambiar={onHay} />}
    </View>
  );
}

/** One of her lists: its name opens it, and each option has its switch. */
function RenglonDeOpciones({
  lista,
  platillos,
  hoy,
  onPress,
  onHay,
}: {
  lista: Lista;
  platillos: number;
  hoy: string;
  onPress?: () => void;
  onHay: (que: QueNoHay, id: string, hay: boolean) => void;
}) {
  const regla = `${reglaTexto(lista)} · ${ES.opciones.enUso(platillos)}`;
  return (
    <View style={{ backgroundColor: PALETTE.superficie, paddingBottom: SIZE.rowGap / 2 }}>
      <Pressable
        accessibilityRole={onPress === undefined ? undefined : 'button'}
        accessibilityLabel={`${onPress === undefined ? lista.nombre : ES.opciones.cambiarAyuda(lista.nombre)}. ${regla}`}
        disabled={onPress === undefined}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: SIZE.tapTarget + SIZE.rowGap,
          flexDirection: 'row',
          alignItems: 'center',
          gap: SIZE.space,
          paddingHorizontal: SIZE.space,
          paddingVertical: SIZE.rowGap,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{lista.nombre}</Text>
          <Text style={detalle}>{regla}</Text>
        </View>
        {onPress !== undefined && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
      </Pressable>
      {lista.opciones.map((o) => (
        <UnaDeVarias key={o.id} texto={opcionesTexto({ opciones: [o] })} nombre={o.nombre} hay={o.noHay !== hoy} onHay={(hay) => onHay('opcion', o.id, hay)} />
      ))}
    </View>
  );
}
