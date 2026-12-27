import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { Caja, Conteo, QueMueve } from '@/api/caja';
import { cajaEnCola, deLaCocina, rechazosDeCaja } from '@/api/cola';
import { esDuena } from '@/api/equipo';
import { useCajas, useElegirServicios, useKitchen, useMoverCaja, useLugarId, usePersonas, usePoderes, useServicios, useSuRol } from '@/api/hooks';
import { trabajanVarios } from '@/api/personas';
import { sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { abiertas, cerradasHoy, cierreDe, cualesTexto, deAqui, desdeTexto, diferenciaTexto, esSuya, fueraDeCaja, laDeAqui, guardarDeAqui, nombreDeCaja, parejas, rechazoTexto, repetidas, sucesosDe, usaCaja, type Suceso } from '@/lib/caja';
import { tieneHistorial } from '@/lib/historial';
import { useCola } from '@/lib/cola';
import { useNota } from '@/lib/NotaProvider';
import { deviceStore } from '@/lib/store';
import { useEnVivo } from '@/lib/enVivo';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado, letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { TITULO_HASTA, useLetraGrande } from '@/theme/useLetraGrande';
import { AsiFunciona, useAsiFunciona } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { EsDeDos, PudieronSerUna, PuertasParaJuntar } from '@/ui/CajasJuntas';
import { DosLados } from '@/ui/DosLados';
import { Ficha } from '@/ui/Ficha';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, Enlace, useAtras, type Marco } from '@/ui/Paso';
import { AbrirCaja, ContarCaja, MoverDinero } from '@/ui/PasosDeCaja';
import { PorAutorizar } from '@/ui/PorAutorizar';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *CAJA*: opened with what is already in it, money put in and taken out and why, and counted at the end. Cards 156 and
// 157 of the board, on `0124`. ⚠️ Hers only while she uses it (*Lo que usas*) and Wera offers it; it works with no menu and
// no orders. A helper works it too.
//
// ⚠️ WHAT SHOULD BE THERE IS NOT SHOWN UNTIL IT IS ASKED FOR, and to who may not see it there is nothing to ask: the
// database never sent it. Nothing here adds it up instead.
// ⚠️ EVERYTHING GOES THROUGH THE QUEUE (`useMoverCaja`), so she opens, moves and closes with no signal; a count that has
// not gone out has no difference yet, and says so.
// ⚠️ ON A PHONE each step takes the screen; IN A WIDE WINDOW it stands beside the till.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/caja`'s.
// ============================================================================

type Donde = { readonly k: 'caja' } | { readonly k: 'abrir' } | { readonly k: 'mover'; readonly que: QueMueve } | { readonly k: 'contar' };

const AQUI: Donde = { k: 'caja' };

export default function PantallaCaja() {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaCaja(servicios);
  const rol = useSuRol(kitchenId).data;
  const duena = esDuena(rol);
  const poderes = usePoderes(kitchenId);
  const personas = usePersonas(kitchenId).data;
  // Card 153: opening and counting it is not every post's.
  const laLleva = sePuede(poderes, 'caja');
  const lectura = useCajas(kitchenId, { activa: usa });
  const mover = useMoverCaja(kitchenId);
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  useEnVivo(usa ? kitchenId : null);
  const ahora = useAhora(60_000);
  const senal = useSenal();
  const asi = useAsiFunciona(kitchenId ?? '', 'caja');
  const { elegir, busy: quitando } = useElegirServicios(kitchenId);
  const { avisar } = useNota();
  const [donde, setDonde] = useState<Donde>(AQUI);
  const [elegida, setElegida] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);

  const alaCaja = useCallback(() => setDonde(AQUI), []);
  useAtras(donde.k === 'caja' ? null : alaCaja);
  // Kept, so a till is opened with no signal after a restart.
  const lugarLeido = useLugarId(usa ? kitchenId : null);
  useEffect(() => {
    if (kitchenId !== null && lugarLeido !== null) guardarDeAqui(deviceStore(), kitchenId, { lugar: lugarLeido });
  }, [kitchenId, lugarLeido]);

  if (servicios !== undefined && !usa) return <Redirect href="/" />;
  // Neither opened, moved nor charged into by her post.
  if (!laLleva && !sePuede(poderes, 'movimiento') && !sePuede(poderes, 'cobrar')) return <Redirect href="/" />;

  const cajas = lectura.data;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const banda = <Banda titulo={ES.caja.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.caja.volver, onPress: salir }} />;
  const enCola = cajaEnCola(deLaCocina(cola, userId, kitchenId));
  const suyas = cajas === undefined ? [] : abiertas(cajas);
  const aqui = kitchenId === null ? null : deAqui(deviceStore(), kitchenId);
  const guardada = aqui?.elegida ?? null;
  const fuera = cajas === undefined ? null : fueraDeCaja(cajas, aqui?.fuera ?? null);
  // Hers may not have been opened, because another was: then the one this phone goes by.
  const laElegida = suyas.find((c) => elegida !== null && esSuya(c, elegida)) ?? suyas.find((c) => guardada !== null && esSuya(c, guardada));
  const iguales = cajas === undefined ? [] : repetidas(cajas);
  // With one, it is the one; with more, the one this phone charges to, and none until she says.
  const caja = suyas.length > 1 ? laElegida : suyas[0];
  const cerradas = cajas === undefined ? [] : cerradasHoy(cajas, ahora);
  // Card 211: only whoever may see what there should be joins them.
  const puedeJuntar = cajas !== undefined && !cajas.aCiegas && tieneHistorial(rol, servicios, poderes);
  const dobles = puedeJuntar ? parejas([...suyas, ...cerradas], ahora) : [];
  const [doblesAbiertas, doblesCerradas] = [dobles.filter(([a, b]) => a.cerradaEn === null && b.cerradaEn === null), dobles.filter(([a, b]) => a.cerradaEn !== null || b.cerradaEn !== null)];
  const noQuedo = rechazosDeCaja(cola, userId, kitchenId, ahora);

  function elegirCaja(id: string) {
    if (kitchenId === null) return;
    guardarDeAqui(deviceStore(), kitchenId, { elegida: id });
    setElegida(id);
    setDonde(AQUI);
  }

  function abrir(fondo: number, nombre: string | null): string | null {
    const lugar = kitchenId === null ? null : (lugarLeido ?? deAqui(deviceStore(), kitchenId).lugar);
    if (mover === null || lugar === null) return ES.caja.sinLugar;
    asi.usado();
    // What was charged before is in the money she opens with: it is not said again.
    if (kitchenId !== null && cajas !== undefined && cajas.sinCaja !== null) guardarDeAqui(deviceStore(), kitchenId, { fuera: { dia: cajas.dia, monto: cajas.sinCaja } });
    setElegida(mover.abrir(lugar, nombre, fondo));
    setDonde(AQUI);
    return null;
  }

  async function dejar() {
    setProblema(null);
    const fallo = await elegir({ caja: 'off' });
    if (fallo !== null) return setProblema(fallo);
    router.dismissTo('/');
    avisar(ES.caja.dejados, () => elegir({ caja: 'on' }), { hecho: ES.caja.vueltos, fallo: ES.caja.noVolvieron });
  }

  const paso = (marco: Marco) => {
    if (cajas === undefined || mover === null) return null;
    if (caja !== undefined && donde.k === 'mover') {
      return (
        <MoverDinero
          key={donde.que}
          que={donde.que}
          onAtras={alaCaja}
          onListo={(m) => {
            mover.mover(laDeAqui(caja, elegida ?? guardada), m);
            setDonde(AQUI);
          }}
          marco={marco}
        />
      );
    }
    if (caja !== undefined && donde.k === 'contar') {
      return (
        <ContarCaja
          key={caja.id}
          cual={`${userId ?? ''}/${caja.id}`}
          porTotal={personas !== undefined && !trabajanVarios(personas)}
          onAtras={alaCaja}
          onListo={(c) => {
            mover.contar(caja.id, c);
            setDonde(AQUI);
          }}
          marco={marco}
        />
      );
    }
    if (donde.k === 'abrir' && cajas.seOfrece && laLleva) return <AbrirCaja otras={suyas.map((c) => c.nombre)} onAbrir={abrir} onAtras={alaCaja} marco={marco} />;
    return null;
  };

  // ⚠️ Said again while she counts: money taken out that still waits for its PIN is not in the count's difference.
  const porPin = (pide: boolean) => kitchenId !== null && <PorAutorizar kitchenId={kitchenId} que="caja" pide={pide} nota={donde.k === 'contar' ? ES.caja.porPinAlContar : undefined} />;
  const encima = (
    <>
      {senal === false && <SinSenal sinSenal leidoEn={cajas === undefined ? null : new Date(lectura.dataUpdatedAt)} porEnviar={enCola} ahora={ahora} />}
      {porPin(true)}
      {asi.visible && kitchenId !== null && <AsiFunciona servicio="caja" onCerrar={asi.cerrar} />}
      {noQuedo.map((r) => (
        <View key={`${r.tipo}:${r.reserva}`} accessibilityLiveRegion="polite" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
          <Text style={texto}>{rechazoTexto(r)}</Text>
        </View>
      ))}
    </>
  );

  const cual = suyas.length > 1 && (
    <View style={{ gap: SIZE.rowGap }}>
      {iguales.length > 0 && (
        <View accessibilityLiveRegion="polite" style={{ gap: 4, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <Text style={{ ...texto, fontWeight: '600' }}>{ES.caja.dosIguales(cualesTexto(iguales, ahora))}</Text>
          <Text style={texto}>{doblesAbiertas.length > 0 ? ES.caja.unSoloCajonJunta : ES.caja.unSoloCajon}</Text>
          <PuertasParaJuntar parejas={doblesAbiertas} ahora={ahora} />
        </View>
      )}
      <Text style={{ ...texto, fontWeight: '600' }}>{ES.caja.cual}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.caja.cual} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {suyas.map((c) => (
          <Ficha key={c.id} texto={nombreDeCaja(c, iguales, ahora)} on={c.id === caja?.id} disabled={false} onPress={() => elegirCaja(c.id)} />
        ))}
      </View>
      {caja === undefined && <Text style={{ ...texto, color: PALETTE.marca }}>{ES.caja.cualFalta}</Text>}
    </View>
  );

  const alFondo = (
    <>
      <PudieronSerUna parejas={doblesCerradas} ahora={ahora} />
      {cerradas.map((c) => (
        <Cerrada key={c.id} kitchenId={kitchenId} puedeJuntar={puedeJuntar} caja={c} conNombre={cajas !== undefined && cajas.cajas.length > 1} aCiegas={cajas?.aCiegas === true} espera={enCola.some((e) => e.tipo === 'cuenta' && e.caja === c.id)} ahora={ahora} />
      ))}
      {fuera !== null && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.caja.sinCaja(formatMXN(fuera))}</Text>}
      {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      <View>
        {suyas.length > 0 && laLleva && cajas?.seOfrece === true && <Enlace texto={ES.caja.abrirOtra} onPress={() => setDonde({ k: 'abrir' })} />}
        {tieneHistorial(rol, servicios, poderes) && <Enlace texto={ES.ventas.cortesAntes} onPress={() => router.push('/ventas')} />}
        {duena && <Enlace apagado texto={quitando ? ES.caja.dejando : ES.caja.dejar} onPress={() => void (quitando ? undefined : dejar())} />}
      </View>
    </>
  );

  const cuerpo =
    cajas === undefined ? (
      lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text style={texto}>{ES.caja.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <ActivityIndicator color={PALETTE.accion} />
          <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.caja.leyendo}</Text>
        </View>
      )
    ) : (
      <>
        {cual}
        {/* ⚠️ In a wide window the count is beside this: what there should be is out of sight until she has counted. */}
        {caja !== undefined && <Abierta kitchenId={kitchenId} puedeJuntar={puedeJuntar} caja={donde.k === 'contar' ? { ...caja, debe: null } : caja} faltaEnviar={deLaCocina(cola, userId, kitchenId).length > 0} ahora={ahora} />}
        {suyas.length === 0 && !cajas.seOfrece && <Text style={texto}>{ES.caja.noSeOfrece}</Text>}
        {suyas.length === 0 && cajas.seOfrece && !laLleva && <Text style={texto}>{ES.caja.laAbreOtro}</Text>}
        {alFondo}
      </>
    );

  const botones = caja !== undefined && (
    <>
      {sePuede(poderes, 'movimiento') && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          <View style={{ flexGrow: 1, flexBasis: 130 }}>
            <BotonLleno icon="plus" label={ES.caja.entrada} onPress={() => setDonde({ k: 'mover', que: 'entrada' })} />
          </View>
          <View style={{ flexGrow: 1, flexBasis: 130 }}>
            <BotonLleno icon="minus" label={ES.caja.retiro} onPress={() => setDonde({ k: 'mover', que: 'retiro' })} />
          </View>
        </View>
      )}
      {laLleva && <BotonLleno variante="principal" label={ES.caja.contar} onPress={() => setDonde({ k: 'contar' })} />}
    </>
  );
  const porAbrir = cajas !== undefined && suyas.length === 0 && cajas.seOfrece && laLleva;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          conPie
          izquierda={
            <>
              {encima}
              {porAbrir && cerradas.length === 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.caja.eligeUno}</Text>}
              {cuerpo}
            </>
          }
          derecha={paso(EnCaja) ?? (porAbrir ? <AbrirCaja otras={[]} onAbrir={abrir} onAtras={null} marco={EnCaja} /> : <View style={{ gap: SIZE.rowGap }}>{botones}</View>)}
        />
      </View>
    );
  }
  const enPantalla =
    (titulo: string | null): Marco =>
    ({ titulo: suyo, cuerpo: dentro, pie, atras }) => (
      <PantallaConPie
        bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
        banda={titulo === null ? <Banda titulo={suyo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.caja.volver, onPress: atras ?? salir }} /> : banda}
        pie={pie}
        gap={SIZE.space * 1.5}
      >
        {titulo !== null ? encima : donde.k === 'contar' && porPin(false)}
        {dentro}
        {titulo !== null && alFondo}
      </PantallaConPie>
    );
  const suPaso = paso(enPantalla(null));
  if (suPaso !== null) return suPaso;
  // Closed today and nothing open: what it came to is what she came to see, and opening it again waits behind a tap.
  if (porAbrir && cerradas.length === 0) return <AbrirCaja otras={[]} onAbrir={abrir} onAtras={null} marco={enPantalla(ES.caja.titulo)} />;
  return (
    <PantallaConPie banda={banda} pie={porAbrir ? <BotonLleno label={ES.caja.abrirDeNuevo} onPress={() => setDonde({ k: 'abrir' })} /> : caja !== undefined ? botones : null} gap={SIZE.space * 1.5}>
      {encima}
      {cuerpo}
    </PantallaConPie>
  );
}

/** One open: since when, with how much, and what has happened in it. */
function Abierta({ kitchenId, puedeJuntar, caja, faltaEnviar, ahora }: { kitchenId: string | null; puedeJuntar: boolean; caja: Caja; faltaEnviar: boolean; ahora: Date }) {
  const [verDebe, setVerDebe] = useState(false);
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const sucesos = sucesosDe(caja);
  return (
    <>
      <View style={{ gap: 4, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
          {ES.caja.abierta}
        </Text>
        <Text style={{ ...quieto, color: PALETTE.tinta }}>
          {[desdeTexto(caja, ahora), caja.fondo === null ? null : ES.caja.empezo(formatMXN(caja.fondo)), caja.abrio === null ? null : ES.caja.abrio(caja.abrio)].filter((x) => x !== null).join(' · ')}
        </Text>
        {caja.debe !== null &&
          (verDebe ? (
            <View accessible accessibilityLiveRegion="polite" style={{ gap: 2, paddingTop: SIZE.rowGap }}>
              <Text style={{ ...quieto, color: PALETTE.tinta }}>{ES.caja.debeHaber}</Text>
              <Text style={{ ...letraNumero(SIZE), color: PALETTE.tinta }} maxFontSizeMultiplier={TITULO_HASTA}>{formatMXN(caja.debe)}</Text>
              {faltaEnviar && <Text style={quieto}>{ES.caja.faltaEnviar}</Text>}
            </View>
          ) : (
            <Enlace texto={ES.caja.verDebe} onPress={() => setVerDebe(true)} />
          ))}
        <EsDeDos kitchenId={kitchenId} caja={caja} puede={puedeJuntar} ahora={ahora} />
      </View>
      {sucesos.length === 0 ? <Text style={quieto}>{ES.caja.sinMovimientos}</Text> : <Sucesos sucesos={sucesos} ahora={ahora} />}
    </>
  );
}

function Sucesos({ sucesos, ahora }: { sucesos: readonly Suceso[]; ahora: Date }) {
  const grande = useLetraGrande();
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.caja.movimientos}
      </Text>
      <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {sucesos.map((s, i) => {
          const que = 'mueve' in s ? s.mueve : s.cuenta;
          const titulo = 'mueve' in s ? `${s.mueve.que === 'entrada' ? ES.caja.entro : ES.caja.salio} · ${s.mueve.porque}` : s.cuenta.cerroLaOtra ? ES.caja.cerroLaOtra : ES.caja.conteo;
          const monto = 'mueve' in s ? `${s.mueve.que === 'entrada' ? '+' : '−'}${formatMXN(s.mueve.monto)}` : formatMXN(s.cuenta.contado);
          const cuadra = 'cuenta' in s ? diferenciaTexto(s.cuenta) : null;
          return (
            <View
              key={que.id}
              accessible
              style={{
                gap: SIZE.rowGap,
                padding: SIZE.space,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: PALETTE.linea,
                ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }),
              }}
            >
              <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{titulo}</Text>
                <Text style={quieto}>{[momentOf(que.en, ahora), que.quien, 'cuenta' in s ? s.cuenta.nota : null].filter((x) => x !== null).join(' · ')}</Text>
              </View>
              <View style={{ gap: 2, alignItems: grande ? 'flex-start' : 'flex-end' }}>
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{monto}</Text>
                {cuadra !== null && <Text style={quieto}>{cuadra}</Text>}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** One closed today: whether it squared, to who may know. What happened in it opens under it. */
function Cerrada({ kitchenId, puedeJuntar, caja, conNombre, aCiegas, espera, ahora }: { kitchenId: string | null; puedeJuntar: boolean; caja: Caja; conNombre: boolean; aCiegas: boolean; espera: boolean; ahora: Date }) {
  const [abierta, setAbierta] = useState(false);
  const cierre: Conteo | null = cierreDe(caja);
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const dice = cierre === null ? null : diferenciaTexto(cierre);
  const cuadra = cierre?.diferencia === 0;
  const antes = sucesosDe(caja).filter((s) => 'mueve' in s || !s.cuenta.cierra);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <View style={{ gap: 4, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: dice === null ? PALETTE.superficie : cuadra ? PALETTE.accionSuave : PALETTE.marcaSuave }}>
        <Text style={{ ...quieto, fontWeight: '600', color: PALETTE.tinta }}>{[conNombre ? caja.nombre : null, ES.caja.laCerrada, caja.cerradaEn === null ? null : momentOf(caja.cerradaEn, ahora), cierre?.quien ?? null].filter((x) => x !== null).join(' · ')}</Text>
        {cierre !== null && (
          <View accessible accessibilityLiveRegion="polite" style={{ gap: 2 }}>
            <Text style={{ ...letraNumero(SIZE), color: dice === null ? PALETTE.tinta : cuadra ? PALETTE.accion : PALETTE.marca }} maxFontSizeMultiplier={TITULO_HASTA}>{dice ?? ES.caja.contaste(formatMXN(cierre.contado))}</Text>
            {dice !== null && cierre.debia !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`${ES.caja.contaste(formatMXN(cierre.contado))} · ${ES.caja.debia(formatMXN(cierre.debia))}`}</Text>}
            {cierre.tarde !== null && cierre.tarde !== 0 && <Text style={quieto}>{ES.caja.llegoTarde(formatMXN(cierre.tarde))}</Text>}
            {cierre.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${cierre.nota}»`}</Text>}
            {dice === null && (aCiegas ? !espera : true) && <Text style={quieto}>{aCiegas ? ES.caja.aCiegas : ES.caja.sinEnviar}</Text>}
          </View>
        )}
        <EsDeDos kitchenId={kitchenId} caja={caja} puede={puedeJuntar} ahora={ahora} />
        {antes.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={ES.caja.movimientos} accessibilityState={{ expanded: abierta }} onPress={() => setAbierta(!abierta)} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
            <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: PALETTE.accion }}>{ES.caja.movimientos}</Text>
          </Pressable>
        )}
      </View>
      {abierta && <Sucesos sucesos={antes} ahora={ahora} />}
    </View>
  );
}
