import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { CompraNueva } from '@/api/compras';
import { useCambiarCompras, useComprar, useCompras, useInsumos, useKitchen, useLugarId, usePoderes, useServicios } from '@/api/hooks';
import { sePuede } from '@/api/poderes';
import { comprasEnCola, deLaCocina } from '@/api/cola';
import { useAuth } from '@/auth/AuthProvider';
import { EN_BLANCO, borradorDe, guardarBorrador, type Borrador } from '@/lib/compras';
import { encolarEnvio, useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { enSuLista, usaInsumos } from '@/lib/insumos';
import { useNota } from '@/lib/NotaProvider';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DosLados } from '@/ui/DosLados';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, Enlace, useAtras, type Marco } from '@/ui/Paso';
import { CompraNuevaPaso, FilaDeCompra, UnProveedor, UnaCompra } from '@/ui/PasosDeCompra';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *COMPRAS*: what she bought, written in a few taps from what was missing, and what was bought before. Card 185 of the board, on
// `0141` (`@/api/compras`). ⚠️ Part of *Insumos*: there while she uses them and Wera offers it.
//
// ⚠️ WRITING ONE NEEDS NO SIGNAL (`useComprar`, the queue). Taking one back, and a supplier's name, need it.
// ⚠️ WHAT SHE PAID IS TOLD BY THE DATABASE TO WHOM IT MAY BE, and is never kept on the phone.
// ⚠️ ON A PHONE the purchase is the screen, and those before are behind a link; IN A WIDE WINDOW they stand side by side.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/compras`'.
// ============================================================================

type Donde = { readonly k: 'raiz' | 'antes' | 'proveedores' } | { readonly k: 'una' | 'proveedor'; readonly de: string };
const RAIZ: Donde = { k: 'raiz' };

/** ⚠️ Keyed by whose it is: opened cold it draws before that is read, and what she left half written would be written over. */
export default function PantallaCompras() {
  const kitchenId = useKitchen()?.id ?? null;
  const userId = useAuth().session?.user.id ?? null;
  const cual = `${userId ?? ''}/${kitchenId ?? ''}`;
  return <Compras key={cual} cual={cual} />;
}

function Compras({ cual }: { cual: string }) {
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const userId = useAuth().session?.user.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaInsumos(servicios);
  const insumos = useInsumos(kitchenId, { activa: usa }).data;
  const offline = useSenal() === false;
  const seOfrece = insumos?.compras === true;
  const lectura = useCompras(kitchenId, { activa: usa && seOfrece });
  const { data, compras } = lectura;
  const lugarLeido = useLugarId(usa ? kitchenId : null);
  const puede = sePuede(usePoderes(kitchenId), 'compras');
  useEnVivo(usa ? kitchenId : null);
  const comprar = useComprar(kitchenId);
  const { quitar, cambiarProveedor, busy } = useCambiarCompras(kitchenId);
  const cola = useCola();
  const ahora = useAhora(60_000);
  const { avisar } = useNota();
  const [donde, setDonde] = useState<Donde>(RAIZ);
  const [borrador, setBorrador] = useState<Borrador>(() => borradorDe(cual));
  useEffect(() => guardarBorrador(cual, borrador), [cual, borrador]);

  const atras = useCallback(() => setDonde((d) => (d.k === 'proveedor' ? { k: 'proveedores' } : ancha || d.k === 'antes' ? RAIZ : { k: 'antes' })), [ancha]);
  useAtras(donde.k === 'raiz' ? null : atras);

  if (servicios !== undefined && !usa) return <Redirect href="/" />;

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/insumos'));
  const banda = <Banda titulo={ES.compras.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.compras.volver, onPress: salir }} />;
  const proveedores = data?.pages[0]?.proveedores ?? [];
  const cambia = data?.pages[0]?.cambia === true;
  const lugar = lugarLeido ?? (insumos === undefined ? null : enSuLista(insumos)[0]?.lugares[0]?.lugar) ?? null;
  const laDe = donde.k === 'una' ? compras?.find((c) => c.id === donde.de) : undefined;
  const elProveedor = donde.k === 'proveedor' ? proveedores.find((p) => p.id === donde.de) : undefined;

  function guardar(c: CompraNueva) {
    // ⚠️ Before it is sent: closed right here, it would be written twice.
    guardarBorrador(cual, EN_BLANCO);
    setBorrador(EN_BLANCO);
    comprar(c);
    avisar(ES.compras.guardada);
    if (!ancha) salir();
  }

  async function quitarla(id: string): Promise<string | null> {
    // Still waiting on this phone, it goes with no signal. ⚠️ Looked for now: it may have just been sent.
    const espera = comprasEnCola(deLaCocina(cola, userId, kitchenId)).find((e) => e.compra.id === id);
    if (espera !== undefined) {
      // ⚠️ Or it was sent and the answer lost: the database is told too, when it can be.
      if (userId !== null && kitchenId !== null) encolarEnvio({ usuario: userId, cocina: kitchenId, tipo: 'quita', reserva: `${id}:quita`, en: new Date(), que: 'compra', cual: id });
      atras();
      return null;
    }
    return quitar(id);
  }

  const lista =
    compras === undefined ? (
      lectura.isError || lectura.fetchStatus === 'paused' ? (
        <>
          <Text style={texto}>{ES.compras.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
        </>
      ) : (
        <Leyendo texto={ES.compras.leyendo} />
      )
    ) : compras.length === 0 ? (
      <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.compras.vacia}</Text>
    ) : (
      <>
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {compras.map((c, n) => (
            <FilaDeCompra key={c.id} compra={c} ahora={ahora} primero={n === 0} abierta={ancha && laDe?.id === c.id} onAbrir={() => setDonde({ k: 'una', de: c.id })} />
          ))}
        </View>
        {lectura.hasNextPage && <BotonLleno label={ES.compras.verMas} busy={lectura.isFetchingNextPage} onPress={() => void lectura.fetchNextPage()} />}
      </>
    );
  const susProveedores = cambia && proveedores.length > 0 && (
    <Grupo>
      <Fila icono="account-group-outline" titulo={ES.compras.proveedores} detalle={proveedores.slice(0, 3).map((p) => p.nombre).join(', ')} onPress={() => setDonde({ k: 'proveedores' })} />
    </Grupo>
  );

  const paso = (marco: Marco) => {
    if (laDe !== undefined) return <UnaCompra key={laDe.id} compra={laDe} ahora={ahora} busy={busy} onQuitar={() => quitarla(laDe.id)} onAtras={atras} marco={marco} />;
    if (elProveedor !== undefined) {
      return (
        <UnProveedor
          key={elProveedor.id}
          proveedor={elProveedor}
          busy={busy}
          onGuardar={async (p, guardado) => {
            const fallo = await cambiarProveedor(p, guardado);
            if (fallo === null) setDonde({ k: 'proveedores' });
            return fallo;
          }}
          onAtras={atras}
          marco={marco}
        />
      );
    }
    if (donde.k === 'proveedores') {
      const cuerpo = (
        <Grupo sinIconos>
          {proveedores.map((p) => (
            <Fila key={p.id} icono="account-outline" titulo={p.nombre} onPress={() => setDonde({ k: 'proveedor', de: p.id })} />
          ))}
        </Grupo>
      );
      return marco({ titulo: ES.compras.proveedores, cuerpo, pie: null, atras });
    }
    return null;
  };

  const encima = (
    <>
      {offline && <SinSenal sinSenal leidoEn={null} porEnviar={comprasEnCola(deLaCocina(cola, userId, kitchenId))} ahora={ahora} />}
      {kitchenId !== null && puede && seOfrece && <AsiFuncionaVacia kitchenId={kitchenId} servicio="compras" vacia={compras === undefined ? undefined : compras.length === 0} />}
    </>
  );
  const nueva = (marco: Marco, alFinal: ReactNode) =>
    insumos === undefined || lugar === null || !seOfrece || !puede ? null : (
      <CompraNuevaPaso borrador={borrador} onBorrador={setBorrador} insumos={insumos} lugar={lugar} proveedores={proveedores} alFinal={alFinal} onGuardar={guardar} onAtras={null} marco={marco} />
    );
  const sinEscribir = insumos === undefined || lugar === null ? <Leyendo texto={ES.insumos.leyendo} /> : <Text style={texto}>{seOfrece ? ES.compras.noEsLoTuyo : ES.compras.noSeOfrece}</Text>;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          conPie
          izquierda={
            <>
              {encima}
              {seOfrece && lista}
              {susProveedores}
            </>
          }
          derecha={paso(EnCaja) ?? nueva(EnCaja, null) ?? sinEscribir}
        />
      </View>
    );
  }
  const enPantalla =
    (propia: boolean): Marco =>
    ({ titulo, cuerpo, pie, atras: volver }) => (
      <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={propia ? banda : <Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.compras.volver, onPress: volver ?? salir }} />} pie={pie} gap={SIZE.space * 1.5}>
        {propia && encima}
        {cuerpo}
      </PantallaConPie>
    );
  const suPaso = paso(enPantalla(false));
  if (suPaso !== null) return suPaso;
  if (donde.k === 'raiz') {
    const escribe = nueva(enPantalla(true), <Enlace texto={ES.compras.verAntes} onPress={() => setDonde({ k: 'antes' })} />);
    if (escribe !== null) return escribe;
  }
  return enPantalla(donde.k === 'raiz')({
    titulo: ES.compras.antes,
    cuerpo: (
      <>
        {donde.k === 'raiz' && sinEscribir}
        {seOfrece && lista}
        {susProveedores}
      </>
    ),
    pie: null,
    atras: donde.k === 'raiz' ? null : atras,
  });
}

function Leyendo({ texto }: { texto: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
      <ActivityIndicator color={PALETTE.accion} />
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>{texto}</Text>
    </View>
  );
}
