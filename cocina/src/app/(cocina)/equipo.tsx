import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useKitchen, usePersonas, useReglas, useServicios, useSuRol } from '@/api/hooks';
import { REGLAS, avisoDePin, llevaElEquipo, queHace, seCambia, type Miembro } from '@/api/personas';
import { podraTexto } from '@/lib/ayudante';
import { tieneHistorial } from '@/lib/historial';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cuarto } from '@/ui/Cuarto';
import { EditorDePersona, SalirDePersona } from '@/ui/EditorDePersona';
import { Fila } from '@/ui/Fila';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { Grupo } from '@/ui/Grupo';
import { HojaInvitar } from '@/ui/HojaInvitar';
import { Icono } from '@/ui/Icono';
import { LoQueHizo } from '@/ui/LoQueHizo';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { useAtras } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// *EQUIPO*: who works in her kitchen, what each one does, and their PIN. Card 150 of the board, on
// `0120` and `0121`; ⚠️ off for everyone while Wera's switch `equipo` is off. *Mi cocina* opens it with
// one row, once there are two people: someone cooking alone never meets it.
//
// *Agregar a alguien* asks a name; *Invitar con un código* is the invitation there was already, for who
// uses Wera Cocina on her own phone, and it is the owner's alone (`0083`).
// ⚠️ ON A PHONE a person opens a screen of its own (`/persona`); IN A WIDE WINDOW it opens beside the
// list, and what she did these seven days under it. Another one tapped with something unsaved asks first.
// ⚠️ WHAT THE MANAGER MAY DO IS THE OWNER'S TO SAY, and it is only drawn once there is a manager.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

/** What the box at the right holds: a new person or one of hers. `vuelta` empties it for another. */
interface Abierta {
  readonly miembro: Miembro | null;
  readonly vuelta: number;
}

export default function SuEquipo() {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const personas = usePersonas(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const manda = useReglas(kitchenId, rol === 'owner' || rol === 'manager');
  const servicios = useServicios(kitchenId);
  const [invitando, setInvitando] = useState(false);
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [sucio, setSucio] = useState(false);
  // Where she was going when something was still unsaved; `volver` leaves the room.
  const [pendiente, setPendiente] = useState<Abierta | 'volver' | 'lista' | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);
  // Turned upright with one open, it stays open as the whole screen, and back closes it.
  const cerrarla = useCallback(() => (sucio ? setPendiente('lista') : setAbierta(null)), [sucio]);
  useAtras(!ancha && abierta !== null ? cerrarla : null);

  const t = ES.personas;
  const equipo = personas.data;
  const lleva = llevaElEquipo(rol, manda.reglas);
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));

  function abrir(miembro: Miembro | null) {
    if (!ancha) return router.push(miembro === null ? '/persona' : { pathname: '/persona', params: { id: miembro.id } });
    if (miembro !== null && abierta?.miembro?.id === miembro.id) return;
    const destino = { miembro, vuelta: (abierta?.vuelta ?? 0) + 1 };
    if (sucio) setPendiente(destino);
    else setAbierta(destino);
  }

  const banda = (
    <Banda
      titulo={t.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: t.volver, onPress: () => (ancha && sucio ? setPendiente('volver') : salir()) }}
    />
  );

  const leyendoReglas = rol === 'manager' && manda.reglas === undefined;
  if (kitchen === null || equipo === undefined || rol === undefined || !equipo.seOfrece || !lleva) {
    const sinLeer = (personas.isError && equipo === undefined) || (suRol.isError && rol === undefined) || (leyendoReglas && manda.fallo);
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {sinLeer ? (
            <>
              <Text style={texto}>{t.sinLeer}</Text>
              <BotonLleno
                label={ES.cocina.otraVez}
                busy={personas.isFetching || suRol.isFetching || manda.leyendo}
                onPress={() => {
                  void personas.refetch();
                  void suRol.refetch();
                  if (leyendoReglas) manda.otraVez();
                }}
              />
            </>
          ) : equipo === undefined || rol === undefined || kitchen === null || leyendoReglas ? (
            <ActivityIndicator color={PALETTE.accion} />
          ) : (
            <Text style={texto}>{!equipo.seOfrece ? t.apagado : t.noPuedes}</Text>
          )}
        </View>
      </View>
    );
  }

  const hayEncargada = equipo.personas.some((m) => m.nivel === 'manager');
  const lista = (
    <>
      <AsiFuncionaVacia kitchenId={kitchen.id} servicio="equipo" vacia={equipo.personas.length <= 1} />
      <Grupo>
        {equipo.personas.map((m) => (
          <Renglon key={m.id} miembro={m} elegida={ancha && abierta?.miembro?.id === m.id} onPress={seCambia(m, rol) ? () => abrir(m) : undefined} />
        ))}
      </Grupo>
      {rol === 'owner' && hayEncargada && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
            {t.reglasTitulo}
          </Text>
          {manda.reglas === undefined ? (
            manda.fallo ? (
              <BotonLleno label={ES.cocina.otraVez} busy={manda.leyendo} onPress={manda.otraVez} />
            ) : (
              <ActivityIndicator color={PALETTE.accion} />
            )
          ) : (
            <Grupo>
              {REGLAS.map((regla) => (
                <FilaInterruptor
                  key={regla}
                  icono={ICONO_DE_REGLA[regla]}
                  titulo={t.reglas[regla].nombre}
                  detalle={t.reglas[regla].detalle}
                  encendido={manda.reglas?.[regla] === true}
                  disabled={manda.busy}
                  onCambiar={(puede) => manda.cambiar(regla, puede)}
                />
              ))}
            </Grupo>
          )}
          {manda.problema !== null && (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
              {manda.problema}
            </Text>
          )}
        </View>
      )}
      {rol === 'owner' && (
        <Grupo>
          <Fila icono="qrcode" titulo={t.invitar} detalle={t.invitarDetalle} onPress={() => setInvitando(true)} />
        </Grupo>
      )}
    </>
  );
  const hoja = <HojaInvitar visible={invitando} kitchenId={kitchen.id} cocina={kitchen.displayName} podra={podraTexto(servicios.data)} onCerrar={() => setInvitando(false)} />;
  const agregar = <BotonLleno variante="principal" icon="account-plus-outline" label={t.agregar} onPress={() => abrir(null)} />;

  return (
    <Cuarto
      banda={banda}
      lista={
        <>
          {lista}
          {abierta?.miembro != null && tieneHistorial(rol, servicios.data, undefined) && <LoQueHizo key={abierta.miembro.id} kitchenId={kitchen.id} persona={abierta.miembro} />}
        </>
      }
      sobre={agregar}
      paso={
        abierta === null ? null : (
          <EditorDePersona
            key={abierta.vuelta}
            enCaja={ancha}
            banda={<Banda titulo={abierta.miembro === null ? t.nueva : t.editar} antetitulo={kitchen.displayName} volver={{ label: t.volver, onPress: cerrarla }} />}
            kitchenId={kitchen.id}
            equipo={equipo}
            rol={rol}
            miembro={abierta.miembro}
            onCambio={onCambio}
            onListo={() => setAbierta(null)}
          />
        )
      }
      sinPaso={<Text style={{ ...texto, color: PALETTE.tintaApagada }}>{t.eligeUna}</Text>}
      angosto={
        <PantallaConPie banda={banda} pie={agregar} gap={SIZE.space * 1.5}>
          {lista}
        </PantallaConPie>
      }
    >
      {hoja}
      <SalirDePersona
        visible={pendiente !== null}
        onSalir={() => {
          const destino = pendiente;
          setPendiente(null);
          setSucio(false);
          if (destino === 'volver') salir();
          else setAbierta(destino === 'lista' ? null : destino);
        }}
        onSeguir={() => setPendiente(null)}
      />
    </Cuarto>
  );
}

const ICONO_DE_REGLA = { promociones: 'tag-outline', numeros: 'chart-bar', equipo: 'account-group-outline' } as const;

/** One person: who she is, what she does, and her PIN when something is wrong with it. */
function Renglon({ miembro: m, elegida, onPress }: { miembro: Miembro; elegida: boolean; onPress?: () => void }) {
  const hace = queHace(m);
  const aviso = avisoDePin(m);
  const contenido = (
    <>
      <Icono name={m.nivel === 'staff' ? 'account-outline' : 'account-tie-outline'} size={SIZE.iconSize} color={PALETTE.tintaApagada} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{m.nombre}</Text>
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>{hace}</Text>
        {aviso !== null && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, fontWeight: '600', color: PALETTE.error }}>{aviso}</Text>}
      </View>
      {onPress !== undefined && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </>
  );
  const fila = {
    minHeight: SIZE.tapTarget + SIZE.rowGap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZE.space,
    padding: SIZE.space,
  } as const;
  if (onPress === undefined) return <View style={fila}>{contenido}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[m.nombre, hace, aviso].filter((x) => x !== null).join('. ')}
      accessibilityState={{ selected: elegida }}
      onPress={onPress}
      style={({ pressed }) => [fila, { backgroundColor: elegida ? PALETTE.accionSuave : pressed ? PALETTE.fondo : PALETTE.superficie }]}
    >
      {contenido}
    </Pressable>
  );
}
