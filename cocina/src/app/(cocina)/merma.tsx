import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { deLaCocina, mermaEnCola } from '@/api/cola';
import { useAnotarMerma, useInsumos, useKitchen, useMerma, useLugarId, usePlatillos, usePoderes, useQuitarMerma, useServicios } from '@/api/hooks';
import type { MermaNueva } from '@/api/merma';
import { sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { encolarEnvio, useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { enSuLista, usaInsumos } from '@/lib/insumos';
import type { Tirado } from '@/lib/merma';
import { useNota } from '@/lib/NotaProvider';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DosLados } from '@/ui/DosLados';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, Enlace, useAtras, type Marco } from '@/ui/Paso';
import { CuantoSeTiro, FilaDeMerma, QueSeTiro, UnaMerma } from '@/ui/PasosDeMerma';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *MERMA*: what went bad, was left over or fell, in three taps, and what was thrown away before. Card 185 of the board, on `0142`
// (`@/api/merma`). ⚠️ Part of *Insumos*: there while she uses them. `insumo`: that supply, already chosen.
//
// ⚠️ WRITING ONE NEEDS NO SIGNAL (`useAnotarMerma`, the queue). Taking one back needs it.
// ⚠️ ON A PHONE it is written on the screen, and what was before is behind a link; IN A WIDE WINDOW they stand side by side.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/merma`'.
// ============================================================================

type Donde = { readonly k: 'raiz' | 'antes' } | { readonly k: 'cuanto'; readonly que: Tirado } | { readonly k: 'una'; readonly de: string };
const RAIZ: Donde = { k: 'raiz' };

export default function PantallaMerma() {
  const { insumo } = useLocalSearchParams<{ insumo?: string }>();
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const userId = useAuth().session?.user.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaInsumos(servicios);
  const insumos = useInsumos(kitchenId, { activa: usa }).data;
  const menu = usePlatillos(usa ? kitchenId : null).data;
  const lectura = useMerma(kitchenId, { activa: usa });
  const { data, merma } = lectura;
  const lugarLeido = useLugarId(usa ? kitchenId : null);
  useEnVivo(usa ? kitchenId : null);
  const anotar = useAnotarMerma(kitchenId);
  const { quitar, busy } = useQuitarMerma(kitchenId);
  const cola = useCola();
  const ahora = useAhora(60_000);
  const offline = useSenal() === false;
  const { avisar } = useNota();
  const [puesto, setDonde] = useState<Donde | null>(null);
  const hace = sePuede(usePoderes(kitchenId), 'insumos');

  // ⚠️ From one supply's page: it is chosen as soon as her list is read, and *Volver* leaves.
  const elDe = insumos === undefined || insumo === undefined ? undefined : enSuLista(insumos).find((i) => i.id === insumo);
  const donde: Donde = puesto ?? (elDe === undefined ? RAIZ : { k: 'cuanto', que: { insumo: elDe } });
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/insumos'));
  const atras = useCallback(() => setDonde(donde.k === 'una' && !ancha ? { k: 'antes' } : RAIZ), [donde.k, ancha]);
  const sale = donde.k === 'raiz' || (puesto === null && !ancha);
  useAtras(sale ? null : atras);

  if ((servicios !== undefined && !usa) || !hace) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const banda = <Banda titulo={ES.tirado.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.tirado.volver, onPress: salir }} />;
  const lugar = lugarLeido ?? (insumos === undefined ? null : enSuLista(insumos)[0]?.lugares[0]?.lugar) ?? null;
  const laDe = donde.k === 'una' ? merma?.find((m) => m.id === donde.de) : undefined;
  const todo = data?.pages[0]?.todo !== false;

  function guardar(m: MermaNueva) {
    anotar(m);
    avisar(ES.tirado.guardada);
    if (ancha) setDonde(RAIZ);
    else salir();
  }

  async function quitarla(id: string): Promise<string | null> {
    // Still waiting on this phone, it goes with no signal. ⚠️ Looked for now: it may have just been sent.
    const espera = mermaEnCola(deLaCocina(cola, userId, kitchenId)).find((e) => e.merma.id === id);
    if (espera !== undefined) {
      // ⚠️ Or it was sent and the answer lost: the database is told too, when it can be.
      if (userId !== null && kitchenId !== null) encolarEnvio({ usuario: userId, cocina: kitchenId, tipo: 'quita', reserva: `${id}:quita`, en: new Date(), que: 'merma', cual: id });
      atras();
      return null;
    }
    return quitar(id);
  }

  const lista = (
    <>
      {!todo && <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.tirado.soloTuyo}</Text>}
      {merma === undefined ? (
        lectura.isError || lectura.fetchStatus === 'paused' ? (
          <>
            <Text style={texto}>{ES.tirado.sinLeer}</Text>
            <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <Leyendo texto={ES.tirado.leyendo} />
        )
      ) : merma.length === 0 ? (
        <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{todo ? ES.tirado.vacia : ES.tirado.vaciaHoy}</Text>
      ) : (
        <>
          <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
            {merma.map((m, n) => (
              <FilaDeMerma key={m.id} merma={m} ahora={ahora} primero={n === 0} abierta={ancha && laDe?.id === m.id} onAbrir={() => setDonde({ k: 'una', de: m.id })} />
            ))}
          </View>
          {lectura.hasNextPage && <BotonLleno label={ES.tirado.verMas} busy={lectura.isFetchingNextPage} onPress={() => void lectura.fetchNextPage()} />}
        </>
      )}
    </>
  );

  const paso = (marco: Marco, alFinal: ReactNode) => {
    if (laDe !== undefined) return <UnaMerma key={laDe.id} merma={laDe} ahora={ahora} busy={busy} onQuitar={() => quitarla(laDe.id)} onAtras={atras} marco={marco} />;
    if (insumos === undefined || lugar === null) return donde.k === 'antes' ? null : marco({ titulo: ES.tirado.nueva, cuerpo: <Leyendo texto={ES.insumos.leyendo} />, pie: null, atras: null });
    if (!insumos.seOfrece) return marco({ titulo: ES.tirado.titulo, cuerpo: <Text style={texto}>{ES.insumos.noSeOfrece}</Text>, pie: null, atras: null });
    if (donde.k === 'cuanto') {
      const { que } = donde;
      const id = 'platillo' in que ? que.platillo.id : que.insumo.id;
      const lleva = 'platillo' in que && insumos.insumos.some((i) => i.usadoEn.some((u) => u.id === id || que.platillo.tamanos.some((t) => t.id === u.id)));
      return <CuantoSeTiro key={id} que={que} lugar={lugar} lleva={lleva} onGuardar={guardar} onAtras={sale ? salir : atras} marco={marco} />;
    }
    return donde.k === 'antes' ? null : <QueSeTiro insumos={insumos} menu={menu} alFinal={alFinal} onElegir={(que) => setDonde({ k: 'cuanto', que })} marco={marco} />;
  };

  const encima = offline && <SinSenal sinSenal leidoEn={null} porEnviar={mermaEnCola(deLaCocina(cola, userId, kitchenId))} ahora={ahora} />;
  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          conPie
          izquierda={
            <>
              {encima}
              {lista}
            </>
          }
          derecha={paso(EnCaja, null)}
        />
      </View>
    );
  }
  const enPantalla: Marco = ({ titulo, cuerpo, pie, atras: volver }) => (
    <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={volver === null ? banda : <Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.tirado.volver, onPress: volver }} />} pie={pie} gap={SIZE.space * 1.5}>
      {volver === null && encima}
      {cuerpo}
    </PantallaConPie>
  );
  return paso(enPantalla, <Enlace texto={ES.tirado.verAntes} onPress={() => setDonde({ k: 'antes' })} />) ?? enPantalla({ titulo: ES.tirado.antes, cuerpo: lista, pie: null, atras });
}

function Leyendo({ texto }: { texto: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
      <ActivityIndicator color={PALETTE.accion} />
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>{texto}</Text>
    </View>
  );
}
