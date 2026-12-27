import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { deLaCocina, insumosEnCola, rechazosDeInsumos } from '@/api/cola';
import { esDuena } from '@/api/equipo';
import { useDecirDeInsumo, useElegirServicios, useGuardarInsumos, useInsumos, useKitchen, useMarcarAgotado, useLugarId, usePlatillos, usePoderes, useServicios, useSuRol } from '@/api/hooks';
import type { CambiosDeInsumos, EnLugar, EstadoDeInsumo, Insumo } from '@/api/insumos';
import { sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { hoyDe } from '@/lib/agotados';
import { aqui, cuantoTexto, cuantosFaltan, enSuLista, loLlevan, loLlevanTexto, rechazoTexto, usaInsumos, type LoLleva } from '@/lib/insumos';
import { useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { useNota } from '@/lib/NotaProvider';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { useAncha } from '@/theme/useAncha';
import { AsiFunciona, useAsiFunciona } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DosLados } from '@/ui/DosLados';
import { Ficha } from '@/ui/Ficha';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, Enlace, useAtras, type Marco } from '@/ui/Paso';
import { AgregarInsumos, AnotadoDeInsumo, CambiarInsumo, CuantoDeInsumo, Estados, MandarFalta, UnInsumo } from '@/ui/PasosDeInsumo';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *INSUMOS*: what her kitchen uses, how each stands in one tap, how much of those she wants to count, and what is missing, to
// send. Cards 203 and 204 of the board, on `0131` (`@/api/insumos`). ⚠️ Hers only while she uses it (*Lo que usas*) and Wera
// offers it; it works with nothing else on. A helper marks and counts; the list itself is changed by whoever runs the kitchen.
//
// ⚠️ WHAT SHE SAYS GOES THROUGH THE QUEUE (`useDecirDeInsumo`), so it is said with no signal. Changing the list needs it.
// ⚠️ THE ROWS NEVER MOVE AS SHE TAPS: the order is the name's, and *Lo que falta* is another view of it.
// ⚠️ ON A PHONE each step takes the screen; IN A WIDE WINDOW it stands beside the list.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/insumos`'.
// ============================================================================

type Donde = { readonly k: 'lista' | 'agregar' | 'mandar' } | { readonly k: 'uno' | 'conteo' | 'entrada' | 'salida' | 'cambiar' | 'anotado'; readonly de: string };

const LISTA: Donde = { k: 'lista' };

export default function PantallaInsumos() {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaInsumos(servicios);
  const duena = esDuena(useSuRol(kitchenId).data);
  const lectura = useInsumos(kitchenId, { activa: usa });
  const lugarLeido = useLugarId(usa ? kitchenId : null);
  // ⚠️ Her menu is read only once something of it says what it takes.
  const menu = usePlatillos(usa && lectura.data?.insumos.some((i) => i.usadoEn.length > 0) === true ? kitchenId : null).data;
  const marcar = useMarcarAgotado(kitchenId);
  useEnVivo(usa ? kitchenId : null);
  const decir = useDecirDeInsumo(kitchenId);
  const { guardar, busy } = useGuardarInsumos(kitchenId);
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  const poderes = usePoderes(kitchenId);
  const ahora = useAhora(60_000);
  const senal = useSenal();
  const asi = useAsiFunciona(kitchenId ?? '', 'insumos');
  const { elegir, busy: quitando } = useElegirServicios(kitchenId);
  const { avisar } = useNota();
  const [donde, setDonde] = useState<Donde>(LISTA);
  const [soloFalta, setSoloFalta] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);

  const atras = useCallback(() => setDonde((d) => ('de' in d && d.k !== 'uno' ? { k: 'uno', de: d.de } : LISTA)), []);
  useAtras(donde.k === 'lista' ? null : atras);

  if ((servicios !== undefined && !usa) || !sePuede(poderes, 'insumos')) return <Redirect href="/" />;

  const leidos = lectura.data;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const banda = <Banda titulo={ES.insumos.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.insumos.volver, onPress: salir }} />;
  const enCola = insumosEnCola(deLaCocina(cola, userId, kitchenId));
  const noQuedo = rechazosDeInsumos(cola, userId, kitchenId, ahora);
  const suyos = leidos === undefined ? [] : enSuLista(leidos);
  // ⚠️ With no signal after a restart her place is not read, and each supply says which are hers.
  const lugar = lugarLeido ?? suyos[0]?.lugares[0]?.lugar ?? null;
  const faltan = leidos === undefined ? 0 : cuantosFaltan(leidos, lugar);
  const compra = leidos?.compras === true && sePuede(poderes, 'compras');
  const puedeCambiar = leidos?.cambia === true && leidos.seOfrece;
  const llevan = (i: Insumo): readonly LoLleva[] => (menu === undefined ? [] : loLlevan(i, menu, hoyDe(menu, ahora)));
  const laDe = 'de' in donde ? suyos.find((i) => i.id === donde.de) : undefined;

  const dice = (i: Insumo, estado: EstadoDeInsumo) => {
    if (lugar === null) return;
    asi.usadoAqui();
    decir(i.id, lugar, { que: 'estado', estado });
  };

  async function agregar(cambios: CambiosDeInsumos): Promise<string | null> {
    const fallo = await guardar(cambios);
    if (fallo === null) setDonde(LISTA);
    return fallo;
  }

  async function quitar(i: Insumo): Promise<string | null> {
    const como = (guardado: boolean): CambiosDeInsumos => ({ insumos: [{ id: i.id, nombre: i.nombre, unidad: i.unidad, porCantidad: i.porCantidad, guardado }], minimos: [] });
    const fallo = await guardar(como(true));
    if (fallo !== null) return fallo;
    setDonde(LISTA);
    avisar(ES.insumos.quitado(i.nombre), () => guardar(como(false)), { hecho: ES.insumos.regresado(i.nombre), fallo: ES.insumos.noVolvieron });
    return null;
  }

  async function dejar() {
    setProblema(null);
    const fallo = await elegir({ insumos: 'off' });
    if (fallo !== null) return setProblema(fallo);
    router.dismissTo('/');
    avisar(ES.insumos.dejados, () => elegir({ insumos: 'on' }), { hecho: ES.insumos.vueltos, fallo: ES.insumos.noVolvieron });
  }

  const paso = (marco: Marco) => {
    if (leidos === undefined) return null;
    if (donde.k === 'agregar' && puedeCambiar) return <AgregarInsumos insumos={leidos} busy={busy} onGuardar={agregar} onAtras={atras} marco={marco} />;
    if (donde.k === 'mandar' && lugar !== null && faltan > 0) return <MandarFalta insumos={leidos} lugar={lugar} cocina={kitchen?.displayName ?? ''} ahora={ahora} onAtras={atras} marco={marco} />;
    if (laDe === undefined || lugar === null) return null;
    const suyo = aqui(laDe, lugar);
    const clave = `${donde.k}:${laDe.id}`;
    if (donde.k === 'uno') {
      return <UnInsumo key={clave} insumo={laDe} aqui={suyo} cambia={leidos.cambia} ahora={ahora} llevan={llevan(laDe)} onHay={(que, id, hay) => marcar(que, id, !hay)} onDecir={(e) => dice(laDe, e)} onMerma={() => router.push({ pathname: '/merma', params: { insumo: laDe.id } })} onIr={(k) => setDonde({ k, de: laDe.id })} onAtras={atras} marco={marco} />;
    }
    if (donde.k === 'cambiar' && puedeCambiar) {
      return (
        <CambiarInsumo
          key={clave}
          insumo={laDe}
          aqui={suyo}
          busy={busy}
          onGuardar={async (c) => {
            const fallo = await guardar(c);
            if (fallo === null) setDonde({ k: 'uno', de: laDe.id });
            return fallo;
          }}
          onQuitar={() => quitar(laDe)}
          onAtras={atras}
          marco={marco}
        />
      );
    }
    if (donde.k === 'anotado') return <AnotadoDeInsumo key={clave} kitchenId={kitchenId} insumo={laDe} lugar={lugar} ahora={ahora} onAtras={atras} marco={marco} />;
    if ((donde.k === 'conteo' || donde.k === 'entrada' || donde.k === 'salida') && laDe.unidad !== null) {
      return (
        <CuantoDeInsumo
          key={clave}
          insumo={laDe}
          unidad={laDe.unidad}
          que={donde.k}
          onListo={(d) => {
            asi.usado();
            decir(laDe.id, lugar, d);
            setDonde({ k: 'uno', de: laDe.id });
          }}
          onAtras={atras}
          marco={marco}
        />
      );
    }
    return null;
  };

  const encima = (
    <>
      {senal === false && <SinSenal sinSenal leidoEn={leidos === undefined ? null : new Date(lectura.dataUpdatedAt)} porEnviar={enCola} ahora={ahora} />}
      {asi.visible && kitchenId !== null && <AsiFunciona servicio="insumos" onCerrar={asi.cerrar} />}
      {noQuedo.map((r) => (
        <View key={r.reserva} accessibilityLiveRegion="polite" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
          <Text style={texto}>{rechazoTexto(r, leidos)}</Text>
        </View>
      ))}
      {leidos !== undefined && !leidos.seOfrece && <Text style={texto}>{ES.insumos.noSeOfrece}</Text>}
    </>
  );

  const alFondo = (
    <>
      {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      {duena && (
        <View>
          <Enlace apagado texto={quitando ? ES.insumos.dejando : ES.insumos.dejar} onPress={() => void (quitando ? undefined : dejar())} />
        </View>
      )}
    </>
  );

  // Marked as there again, the last one missing: the view goes back to the whole list.
  const deFalta = soloFalta && faltan > 0;
  const vistos = deFalta ? suyos.filter((i) => ['poco', 'no_hay'].includes(aqui(i, lugar).estado ?? '')) : suyos;
  const cuerpo =
    leidos === undefined ? (
      lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text style={texto}>{ES.insumos.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <ActivityIndicator color={PALETTE.accion} />
          <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.insumos.leyendo}</Text>
        </View>
      )
    ) : suyos.length === 0 ? (
      puedeCambiar ? null : leidos.seOfrece && <Text style={texto}>{ES.insumos.vaciaAyudante}</Text>
    ) : (
      <>
        <Grupo>
          {compra && <Fila icono="shopping-outline" titulo={ES.compras.titulo} detalle={ES.compras.entrada} onPress={() => router.push('/compras')} />}
          <Fila icono="delete-outline" titulo={ES.tirado.titulo} detalle={ES.tirado.entrada} onPress={() => router.push('/merma')} />
        </Grupo>
        {/* ⚠️ There with nothing missing too: coming in at the first mark it would push the list down under her finger. */}
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.insumos.ver} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          <Ficha texto={ES.insumos.todo(suyos.length)} on={!deFalta} disabled={false} onPress={() => setSoloFalta(false)} />
          <Ficha texto={ES.insumos.soloFalta(faltan)} on={deFalta} disabled={faltan === 0} onPress={() => setSoloFalta(true)} />
        </View>
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {vistos.map((i, n) => (
            <Uno key={i.id} insumo={i} aqui={aqui(i, lugar)} llevan={llevan(i)} primero={n === 0} abierto={ancha && laDe?.id === i.id} onAbrir={() => setDonde({ k: 'uno', de: i.id })} onDecir={(e) => dice(i, e)} />
          ))}
        </View>
      </>
    );

  const botones = leidos !== undefined && suyos.length > 0 && (faltan > 0 || puedeCambiar) && (
    <>
      {puedeCambiar && <BotonLleno icon="plus" label={ES.insumos.agregar} onPress={() => setDonde({ k: 'agregar' })} />}
      {faltan > 0 && <BotonLleno variante="principal" label={ES.insumos.mandar(faltan)} onPress={() => setDonde({ k: 'mandar' })} />}
    </>
  );
  const porHacer = leidos !== undefined && suyos.length === 0 && puedeCambiar;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          conPie
          izquierda={
            <>
              {encima}
              {porHacer && !asi.visible && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.asiFunciona.pasos.insumos[1]}</Text>}
              {cuerpo}
              {alFondo}
            </>
          }
          derecha={
            paso(EnCaja) ??
            (porHacer ? (
              <AgregarInsumos insumos={leidos} busy={busy} onGuardar={agregar} onAtras={null} marco={EnCaja} />
            ) : (
              <View style={{ gap: SIZE.rowGap }}>
                {botones}
                {suyos.length > 0 && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.insumos.eligeUno}</Text>}
              </View>
            ))
          }
        />
      </View>
    );
  }
  const enPantalla =
    (propia: boolean): Marco =>
    ({ titulo, cuerpo: dentro, pie, atras: volver }) => (
      <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={propia ? banda : <Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.insumos.volver, onPress: volver ?? salir }} />} pie={pie} gap={SIZE.space * 1.5}>
        {propia && encima}
        {dentro}
        {propia && alFondo}
      </PantallaConPie>
    );
  const suPaso = paso(enPantalla(false));
  if (suPaso !== null) return suPaso;
  if (porHacer) return <AgregarInsumos insumos={leidos} busy={busy} onGuardar={agregar} onAtras={null} marco={enPantalla(true)} />;
  return (
    <PantallaConPie banda={banda} pie={botones === false ? null : botones} gap={SIZE.space * 1.5}>
      {encima}
      {cuerpo}
      {alFondo}
    </PantallaConPie>
  );
}

/** One of them: its name opens it, and how it stands is one tap. */
function Uno({ insumo: i, aqui: l, llevan, primero, abierto, onAbrir, onDecir }: { insumo: Insumo; aqui: EnLugar; llevan: readonly LoLleva[]; primero: boolean; abierto: boolean; onAbrir: () => void; onDecir: (e: EstadoDeInsumo) => void }) {
  const grande = useLetraGrande();
  const usado = loLlevanTexto(l.estado, llevan);
  const dice = [ES.insumos.abrir(i.nombre), i.porCantidad ? cuantoTexto(i, l) : null, usado?.texto ?? null].filter((x) => x !== null).join('. ');
  return (
    <View style={{ gap: SIZE.rowGap / 2, paddingHorizontal: SIZE.space, paddingBottom: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dice}
        accessibilityState={{ selected: abierto }}
        onPress={onAbrir}
        style={({ pressed }) => ({ minHeight: SIZE.tapTarget, flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, opacity: pressed ? 0.6 : 1 })}
      >
        <View style={{ flex: 1, paddingVertical: SIZE.rowGap / 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: abierto ? PALETTE.accion : PALETTE.tinta }}>{i.nombre}</Text>
          {i.porCantidad && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, fontVariant: ['tabular-nums'], color: l.faltaContar ? PALETTE.marca : PALETTE.tintaApagada }}>{cuantoTexto(i, l)}</Text>}
          {/* ⚠️ Said whether there is any or not: a line that came and went as she taps would move the rows under her finger. */}
          {usado !== null && (
            <Text numberOfLines={grande || usado.sigue ? undefined : 1} style={{ fontSize: SIZE.smallSize, lineHeight: 19, fontWeight: usado.sigue ? '700' : '400', color: usado.sigue ? PALETTE.marca : PALETTE.tintaApagada }}>
              {usado.texto}
            </Text>
          )}
        </View>
        <Icono name="chevron-right" size={18} color={PALETTE.tintaApagada} />
      </Pressable>
      <Estados nombre={i.nombre} estado={l.estado} onDecir={onDecir} />
    </View>
  );
}
