import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { deLaCocina, noEntroDe, pedidosEnCola, sigueAqui } from '@/api/cola';
import { delLugar } from '@/api/domicilio';
import { useDomicilio, useDondeEsta, useKitchen, useMoverPedido, usePedidos, useMenuParaVender, usePoderes, usePromos, useSala, useServicios, useVender } from '@/api/hooks';
import { PLATAFORMA, type MesaDePedido, type PagoNuevo, type Pedido, type RenglonNuevo } from '@/api/pedidos';
import type { Platillo, Platillos } from '@/api/platillos';
import { sePuede } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { enCurso, guardarEnCurso } from '@/lib/carro';
import { useCola } from '@/lib/cola';
import { useEnVivo } from '@/lib/enVivo';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { conDescuento, pedidoTomado, usaComandas, usaDomicilio, usaPedidos } from '@/lib/pedidos';
import { partesDe, precioTexto } from '@/lib/platillos';
import { nombresDeSentadas } from '@/lib/sala';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import {
  cobradoTexto,
  COMO_VA,
  SIN_BUSCADOR,
  agregar,
  cambiar,
  cuantosDe,
  cuantosVan,
  eleccionNueva,
  losQueVende,
  porqueNoSeVende,
  renglonDe,
  seEntregaAlCobrar,
  seVendeDeUnToque,
  sumar,
  cuentasDe,
  esDeLejos,
  enPromo,
  type Carro,
  type ComoVa,
  type Cuentas,
  pedidoDe,
} from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { columnasDe } from '@/theme/ventanaAncha';
import { AvisoDeCaja } from '@/ui/AvisoDeCaja';
import { useAsiFunciona } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { CajaDeBusqueda } from '@/ui/Buscador';
import { PonerDescuento } from '@/ui/CambiosDePedido';
import { Cifra } from '@/ui/Cifra';
import { Cobro } from '@/ui/Cobro';
import { Cuarto } from '@/ui/Cuarto';
import { CompartirTicket } from '@/ui/CompartirTicket';
import { Cuenta, HojaHora } from '@/ui/Cuenta';
import { AlgoSuelto, ElegirPlatillo } from '@/ui/ElegirPlatillo';
import { Ficha } from '@/ui/Ficha';
import { NoEntro } from '@/ui/NoEntro';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, Enlace, useAtras, type Marco, type UnPaso } from '@/ui/Paso';
import { PorAutorizar } from '@/ui/PorAutorizar';
import { SinSenal } from '@/ui/SinSenal';
import { Text } from '@/ui/Texto';

// ============================================================================
// *VENDER*: her dishes to touch, the account, and the charge. Cards 140, 141 and 143 of the board, on `0114` and `0117`.
// ⚠️ Hers with *Pedidos* and gone with it. A helper sells too.
//
// ⚠️ THREE TAPS FROM A DISH TO SOLD: the dish, *Cobrar*, *Cobrar*. Nothing may be put between them; a name, an hour, a
// tip or a bill are there for who needs them. After it she is on her dishes again, with the change in sight.
// ⚠️ THE SALE IS ON THE PHONE BEFORE ANYTHING IS SENT (`useVender`): it sells the same with no signal.
// ⚠️ ON A PHONE each step takes the screen; IN A WIDE WINDOW the account and its steps stand beside the dishes.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/vender`'s.
// ============================================================================

type Donde =
  | { readonly k: 'platillos' }
  | { readonly k: 'elegir'; readonly platillo: Platillo; readonly renglon: RenglonNuevo | null }
  | { readonly k: 'suelto' }
  | { readonly k: 'cuenta' }
  | { readonly k: 'descuento' }
  /** `pedido`: one already taken, charged in parts; `null`, the account in sight. */
  /** `seEntrega`: once it is charged whole, it was handed over (`seEntregaAlCobrar`). */
  /** `deLaCuenta`: she came from the account, and goes back to it. `vista`: the account as she saw it when she tapped *Cobrar*, its promotion's hours judged then. */
  | { readonly k: 'cobrar'; readonly vista: Vista | null; readonly pedido: string | null; readonly debe: number; readonly cobrado: number; readonly deLaCuenta?: true; readonly seEntrega: boolean };

interface Vista {
  readonly cuentas: Cuentas;
  readonly en: Date;
}

/** The sale just made: its change stays in sight until the next dish. */
interface Hecha {
  readonly id: string;
  readonly cobrado: number;
  readonly cambio: number;
  readonly debe: number;
}

/** How many dishes are drawn at first: a whole menu at once is slow on a cheap phone. */
const DE_GOLPE = 60;

/** `?pedido=…&folio=…`: more dishes for an order already taken (card 136); `?mesa=…`, an order for the people of a table
 * (card 197); without either, a sale. ⚠️ Keyed, so no account is ever another's. */
export default function Vender() {
  const { pedido, folio, mesa } = useLocalSearchParams<{ pedido?: string; folio?: string; mesa?: string }>();
  const sentada = mesa === undefined || mesa === '' ? null : mesa;
  const kitchenId = useKitchen()?.id ?? null;
  const userId = useAuth().session?.user.id ?? null;
  // ⚠️ KEYED BY WHOSE IT IS TOO: opened cold it draws before that is read, and an account begun by nobody would be
  // written over the one she left half made. And by which of her places: what is on it has that one's prices.
  const { donde } = useDondeEsta(kitchenId);
  const cual = `${userId ?? ''}/${kitchenId ?? ''}/${pedido ?? sentada ?? ''}${donde.k === 'aqui' ? `/${donde.sucursal.id}` : ''}`;
  return <Mostrador key={cual} cual={cual} sentada={sentada} para={pedido === undefined || pedido === '' ? null : { id: pedido, folio: folio ?? '' }} />;
}

function Mostrador({ cual, para, sentada }: { cual: string; para: { readonly id: string; readonly folio: string } | null; sentada: string | null }) {
  const ancha = useAncha();
  const grande = useLetraGrande();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const userId = useAuth().session?.user.id ?? null;
  const servicios = useServicios(kitchenId).data;
  const usa = usaPedidos(servicios);
  const platillos = useMenuParaVender(kitchenId);
  const pedidos = usePedidos(kitchenId, { activa: usa });
  const promos = usePromos(kitchenId, { activa: usa });
  // Card 214: she delivers, and each place charges its own.
  const lleva = para === null && sentada === null && usaDomicilio(servicios);
  const tarifa = delLugar(useDomicilio(lleva ? kitchenId : null).data, useDondeEsta(kitchenId).donde);
  const vender = useVender(kitchenId);
  const mover = useMoverPedido(kitchenId);
  const ahora = useAhora(30_000);
  const senal = useSenal();
  const cola = useCola();
  useEnVivo(usa ? kitchenId : null);
  const { avisar } = useNota();
  // Selling is what *Pedidos* is for: its three pictures are not waiting there after the first one.
  const { usado } = useAsiFunciona(kitchenId ?? '', 'pedidos');
  const vende = sePuede(usePoderes(kitchenId), 'pedir');
  // Whose table it is. ⚠️ Kept once known: freed from another phone while she writes, what she wrote is not lost.
  const sala = useSala(kitchenId, { activa: sentada !== null });
  const [mesa, setMesa] = useState<{ readonly dicha: string; readonly suya: MesaDePedido } | null>(null);
  const seSento = sentada === null || mesa !== null ? undefined : sala.data?.sentadas?.find((s) => s.id === sentada);
  if (seSento !== undefined) {
    setMesa({ dicha: nombresDeSentadas(sala.data).get(seSento.id) ?? ES.sala.titulo, suya: { sentada: seSento.id, mesa: seSento.mesas[0] ?? null, desde: seSento.desde.toISOString() } });
  }

  const [{ carro, como }, setCuenta] = useState(() => enCurso(cual));
  useEffect(() => guardarEnCurso(cual, { carro, como }), [cual, carro, como]);
  const [donde, setDonde] = useState<Donde>({ k: 'platillos' });
  const [hecha, setHecha] = useState<Hecha | null>(null);
  const [hora, setHora] = useState(false);
  const [parte, setParte] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const ponCarro = (c: Carro) => setCuenta((antes) => ({ ...antes, carro: c }));
  const ponComo = (c: ComoVa) => setCuenta((antes) => ({ ...antes, como: c }));
  const alosPlatillos = useCallback(() => setDonde({ k: 'platillos' }), []);
  const salir = () => (router.canGoBack() ? router.back() : router.replace(sentada === null ? '/pedidos' : '/mesas'));
  // ⚠️ In parts, what is owed is the order's as it is now: another phone may have added to it, or charged of it.
  const enPartes = donde.k === 'cobrar' && donde.pedido !== null ? pedidos.data?.pedidos.find((p) => p.id === donde.pedido) : undefined;
  const porCobrar = donde.k === 'cobrar' ? (enPartes?.debe ?? donde.debe) : 0;
  if (donde.k === 'cobrar' && donde.pedido !== null && porCobrar <= 0) {
    setHecha({ id: donde.pedido, cobrado: donde.cobrado, cambio: 0, debe: 0 });
    setDonde({ k: 'platillos' });
  }

  // Half charged and left: what is owed stays on the order, and the dishes say so.
  const dejarCobro = useCallback(() => {
    if (donde.k !== 'cobrar') return;
    if (donde.pedido !== null) setHecha({ id: donde.pedido, cobrado: donde.cobrado, cambio: 0, debe: enPartes?.debe ?? donde.debe });
    setDonde({ k: donde.pedido === null && donde.deLaCuenta === true ? 'cuenta' : 'platillos' });
  }, [donde, enPartes?.debe]);
  // In a wide window the dishes never leave, so its back leaves the room unless a step is open.
  useAtras(donde.k === 'platillos' || hora ? null : donde.k === 'cobrar' ? dejarCobro : alosPlatillos);

  if ((servicios !== undefined && !usa) || !vende) return <Redirect href="/" />;

  if (sentada !== null && mesa === null && seSento === undefined && sala.data !== undefined) return <Redirect href="/mesas" />;

  const menu = platillos.data;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  // More for an order already taken: what comes off it is that order's.
  const cuentas = cuentasDe(carro, como, para === null ? (promos.data?.promos ?? []) : [], ahora, tarifa);
  const { total } = cuentas;
  const titulo = para !== null ? ES.vender.masPara(para.folio) : sentada !== null ? (mesa?.dicha ?? ES.sala.titulo) : ES.vender.titulo;
  const van = cuantosVan(carro);

  function poner(r: RenglonNuevo) {
    setHecha(null);
    ponCarro(agregar(carro, r));
    setDonde({ k: 'platillos' });
  }

  function tocar(m: Platillos, p: Platillo) {
    if (!seVendeDeUnToque(m, p)) return setDonde({ k: 'elegir', platillo: p, renglon: null });
    poner(renglonDe(m, p, eleccionNueva(p, m.hoy), newId()));
  }

  function limpiar() {
    // ⚠️ At once, not when it is drawn again: closed in between, she would find it to sell twice.
    guardarEnCurso(cual, { carro: [], como: COMO_VA });
    setCuenta({ carro: [], como: COMO_VA });
    setBusca('');
  }

  function tomar(v: NonNullable<typeof vender>, { cuentas: c, en }: Vista): string {
    usado();
    return v.tomar(carro, como, c.promo === null ? null : { promo: c.promo.promo, en, descuento: c.descuento }, mesa?.suya ?? null, c.envio);
  }

  function anotar() {
    if (vender === null || carro.length === 0) return;
    const id = tomar(vender, { cuentas, en: ahora });
    if (mesa !== null) {
      guardarEnCurso(cual, { carro: [], como: COMO_VA });
      salir();
      return avisar(ES.vender.anotadoEn(mesa.dicha));
    }
    // ⚠️ By an app it is paid already, and it is written down as the app's: it never counts as cash.
    const porApp = como.tipo === 'app';
    if (porApp && total > 0) vender.cobrar(id, { id: newId(), metodo: PLATAFORMA, monto: total, propina: 0, recibido: null });
    setHecha({ id, cobrado: 0, cambio: 0, debe: porApp ? 0 : total });
    limpiar();
    setDonde({ k: 'platillos' });
  }

  function cobrar(pago: PagoNuevo, cambio: number) {
    if (vender === null || donde.k !== 'cobrar') return;
    const id = donde.pedido ?? tomar(vender, donde.vista ?? { cuentas, en: ahora });
    vender.cobrar(id, pago);
    if (donde.pedido === null) limpiar();
    const debe = porCobrar - pago.monto;
    const cobrado = donde.cobrado + pago.monto + pago.propina;
    if (debe > 0) {
      // ⚠️ In parts, her change of this one is said too: the next one opens at once.
      avisar(cobradoTexto(pago, cambio));
      return setDonde({ k: 'cobrar', vista: null, pedido: id, debe, cobrado, seEntrega: donde.seEntrega });
    }
    if (donde.seEntrega) mover(id, 'entregado');
    setHecha({ id, cobrado, cambio, debe: 0 });
    setDonde({ k: 'platillos' });
  }

  /** The order being charged: taken already, or the account as she saw it, not taken until she charges. */
  function elCobrado({ pedido, vista }: Extract<Donde, { k: 'cobrar' }>): readonly Pedido[] {
    if (pedido !== null) return (pedidos.data?.pedidos ?? []).filter((p) => p.id === pedido);
    const { cuentas: c, en } = vista ?? { cuentas, en: ahora };
    const nuevo = pedidoTomado(pedidoDe(carro, como, { id: '', folio: null, en, promo: c.promo?.promo ?? null }));
    return [c.descuento === 0 ? nuevo : conDescuento(nuevo, { id: '', monto: c.descuento, porque: '', quita: false, visto: 0 })];
  }

  function vaciar() {
    const antes = { carro, como };
    limpiar();
    setDonde({ k: 'platillos' });
    avisar(ES.vender.vaciada, () => setCuenta(antes), { hecho: ES.vender.regreso, fallo: (porque) => porque });
  }

  // The promotion on the order they are for: with one, what these add is not what they cost.
  const suya = para === null ? undefined : promos.data?.promos.find((p) => p.id === pedidos.data?.pedidos.find((x) => x.id === para.id)?.promo?.id);
  const alPedidoTexto = ES.vender.agregarAlPedido(suya === undefined ? formatMXN(total) : null);

  /** Added to the order they are for, and back to it. */
  function alPedido() {
    if (vender === null || para === null || carro.length === 0) return;
    vender.cambiar(para.id, { agrega: suya === undefined ? carro : enPromo(carro, suya, new Date()), quita: [] });
    guardarEnCurso(cual, { carro: [], como: COMO_VA });
    salir();
  }

  const aCobrar = () => setDonde({ k: 'cobrar', vista: { cuentas, en: ahora }, pedido: null, debe: total, cobrado: 0, seEntrega: sentada === null && seEntregaAlCobrar(como, usaComandas(servicios)), ...(donde.k === 'cuenta' ? { deLaCuenta: true } : null) });

  const paso = (marco: Marco) => {
    if (donde.k === 'elegir' && menu !== undefined) {
      return (
        <ElegirPlatillo
          key={donde.renglon?.id ?? donde.platillo.id}
          menu={menu}
          platillo={donde.platillo}
          renglon={donde.renglon}
          ahora={ahora}
          onAtras={() => setDonde({ k: donde.renglon === null ? 'platillos' : 'cuenta' })}
          onListo={(r) => {
            if (donde.renglon === null) return poner(r);
            ponCarro(cambiar(carro, r));
            setDonde({ k: 'cuenta' });
          }}
          marco={marco}
        />
      );
    }
    if (donde.k === 'suelto') return <AlgoSuelto onListo={poner} onAtras={alosPlatillos} marco={marco} />;
    if (donde.k === 'cobrar') return <Cobro kitchenId={kitchenId ?? ''} debe={porCobrar} pedidos={elCobrado(donde)} onCobrar={cobrar} onAtras={dejarCobro} marco={marco} />;
    if (carro.length === 0) return null;
    if (donde.k === 'descuento') {
      return (
        <PonerDescuento
          subtotal={cuentas.platillos + cuentas.descuento}
          onAtras={() => setDonde({ k: 'cuenta' })}
          onListo={(descuento) => {
            ponComo({ ...como, descuento });
            setDonde({ k: 'cuenta' });
          }}
          marco={marco}
        />
      );
    }
    return (
      <Cuenta
        carro={carro}
        como={como}
        cuentas={cuentas}
        ahora={ahora}
        onSumar={(id, n) => {
          const queda = sumar(carro, id, n);
          ponCarro(queda);
          if (queda.length === 0) setDonde({ k: 'platillos' });
        }}
        onCambiar={(id) => {
          const renglon = carro.find((r) => r.id === id);
          const platillo = menu?.platillos.find((p) => p.id === renglon?.platillo);
          if (renglon !== undefined && platillo !== undefined) setDonde({ k: 'elegir', platillo, renglon });
        }}
        onComo={ponComo}
        onHora={() => setHora(true)}
        onVaciar={vaciar}
        onCobrar={aCobrar}
        onAnotar={anotar}
        onDescuento={(quita) => (quita ? ponComo({ ...como, descuento: null }) : setDonde({ k: 'descuento' }))}
        alPedido={para === null ? null : { texto: alPedidoTexto, onPress: alPedido }}
        enMesa={sentada !== null}
        lleva={lleva ? { tarifa } : null}
        onAtras={ancha ? null : alosPlatillos}
        marco={marco}
      />
    );
  };

  const hoja = hora && (
    <HojaHora
      paraLas={como.paraLas}
      ahora={ahora}
      onCerrar={() => setHora(false)}
      onListo={(paraLas) => {
        ponComo({ ...como, paraLas });
        setHora(false);
      }}
    />
  );

  const suPedido = hecha === null ? undefined : pedidos.data?.pedidos.find((p) => p.id === hecha.id);
  const entregada = hecha !== null && hecha.debe === 0 && suPedido?.estado === 'entregado';
  // What the database would not take is said by its notice (`NoEntro`), and never here as sold.
  const laHecha = hecha !== null && noEntroDe(cola.envios, hecha.id) === null && (
    <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: hecha.debe > 0 ? PALETTE.marcaSuave : PALETTE.accionSuave }}>
      <View accessible accessibilityLiveRegion="polite" style={{ gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
          {[ES.pedidos.pedido(suPedido?.folio ?? ''), hecha.debe > 0 ? ES.vender.quedoPorCobrar(formatMXN(hecha.debe)) : hecha.cobrado === 0 ? ES.vender.quedoAnotado : ES.vender.quedoCobrado(formatMXN(hecha.cobrado)), ...(entregada ? [ES.vender.quedoEntregado] : [])].join(' · ')}
        </Text>
        {sigueAqui(cola.envios, hecha.id, senal, ahora) && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta }}>{ES.vender.sigueAqui}</Text>}
        {hecha.cambio > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SIZE.rowGap }}>
            <Text style={texto}>{ES.cobrar.cambio}</Text>
            <Cifra texto={formatMXN(hecha.cambio)} color={PALETTE.accion} />
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
        {/* Handed over at once, as at a stall: it never waits in *Pedidos*. */}
        {hecha.debe === 0 && suPedido !== undefined && suPedido.estado !== 'entregado' && (
          <Enlace
            texto={ES.vender.yaLoEntregue}
            onPress={() => {
              mover(hecha.id, 'entregado');
              setHecha(null);
              avisar(ES.pedidos.movido.entregado(suPedido.folio), () => mover(hecha.id, 'tomado'), { hecho: ES.pedidos.deshecho, fallo: (porque) => porque });
            }}
          />
        )}
        {entregada && <Enlace texto={ES.vender.aunNoLoEntrego} onPress={() => mover(hecha.id, 'tomado')} />}
        {suPedido !== undefined && <CompartirTicket pedido={suPedido} />}
        {suPedido !== undefined && <Enlace texto={ES.vender.verPedido} onPress={() => router.push({ pathname: '/pedido', params: { id: hecha.id } })} />}
      </View>
    </View>
  );

  const suelto = <Enlace texto={ES.vender.suelto} onPress={() => setDonde({ k: 'suelto' })} />;
  const seVenden = menu === undefined || !menu.seOfrecen ? [] : menu.platillos.filter((p) => p.activo);
  const noEntro = kitchenId !== null && <NoEntro kitchenId={kitchenId} suyos={pedidos.data?.pedidos} />;
  const lista = (
    <>
      {senal === false && (
        <SinSenal sinSenal leidoEn={menu === undefined ? null : new Date(platillos.dataUpdatedAt)} porEnviar={pedidosEnCola(deLaCocina(cola, userId, kitchenId))} ahora={ahora} />
      )}
      {!ancha && noEntro}
      {kitchenId !== null && <PorAutorizar kitchenId={kitchenId} que="pedidos" suyos={pedidos.data?.pedidos} pide />}
      {/* Not while she charges: the bill asks which till itself. */}
      {para === null && kitchenId !== null && donde.k !== 'cobrar' && <AvisoDeCaja kitchenId={kitchenId} ahora={ahora} />}
      {!ancha && laHecha}
      {menu === undefined ? (
        platillos.isError || platillos.fetchStatus === 'paused' ? (
          <>
            <Text style={texto}>{ES.vender.sinLeer}</Text>
            <BotonLleno label={ES.cocina.otraVez} busy={platillos.isFetching} onPress={() => void platillos.refetch()} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
            <ActivityIndicator color={PALETTE.accion} />
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.vender.leyendo}</Text>
          </View>
        )
      ) : seVenden.length === 0 ? (
        <>
          <Text style={texto}>{ES.vender.vacio}</Text>
          {menu.seOfrecen && <BotonLleno label={ES.vender.escribirMenu} onPress={() => router.push('/platillos')} />}
        </>
      ) : (
        <Platos
          menu={menu}
          cuantos={seVenden.length}
          carro={carro}
          ahora={ahora}
          parte={parte}
          busca={busca}
          onParte={setParte}
          onBusca={setBusca}
          onTocar={(p) => tocar(menu, p)}
        />
      )}
      {suelto}
    </>
  );

  const banda = <Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.vender.volver, onPress: salir }} />;
  const enPantalla: Marco = ({ titulo, cuerpo, pie, atras }: UnPaso) => (
    <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={<Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.vender.volver, onPress: atras ?? alosPlatillos }} />} pie={pie} gap={SIZE.space * 1.5}>
      {cuerpo}
    </PantallaConPie>
  );

  const soloSeAnota = esDeLejos(como.tipo) || como.tipo === 'app';
  const verla = (total_: boolean) => (
    <BotonLleno
      variante={soloSeAnota || grande ? 'principal' : 'suave'}
      label={total_ ? ES.vender.verCuentaTotal(van, formatMXN(total)) : ES.vender.verCuenta(van)}
      onPress={() => setDonde({ k: 'cuenta' })}
    />
  );
  const deMesa = sentada !== null && total > 0 && !grande;
  const angosto = (
    <PantallaConPie
      banda={banda}
      // ⚠️ With very large letters the foot is one button and stays in sight: two would leave no room for a dish.
      pieFijo
      pie={
        van === 0 ? null : para !== null ? (
          <>
            <BotonLleno variante="principal" label={alPedidoTexto} onPress={alPedido} />
            {!grande && <BotonLleno label={ES.vender.verNuevo(van)} onPress={() => setDonde({ k: 'cuenta' })} />}
          </>
        ) : deMesa ? (
          <>
            <BotonLleno variante="principal" label={ES.vender.anotarTotal(formatMXN(total))} onPress={anotar} />
            {verla(false)}
          </>
        ) : soloSeAnota || total === 0 || grande ? (
          verla(true)
        ) : (
          <>
            <BotonLleno variante="principal" label={ES.vender.cobrar(formatMXN(total))} onPress={aCobrar} />
            {verla(false)}
          </>
        )
      }
      gap={SIZE.space * 1.5}
    >
      {lista}
    </PantallaConPie>
  );
  return (
    <Cuarto
      banda={banda}
      lista={lista}
      // Beside the list the bill is always in sight; on a phone it is a step of its own.
      paso={ancha ? paso(EnCaja) : donde.k === 'platillos' ? null : paso(enPantalla)}
      // ⚠️ The change she owes, and an order or a charge that never went in, are said where she charged: over the list, scrolled down, they would be out of sight.
      sobre={noEntro}
      sinPaso={laHecha === false ? <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.vender.eligeUno}</Text> : laHecha}
      angosto={angosto}
    >
      {hoja}
    </Cuarto>
  );
}

/** Her dishes to touch: a search and the parts of her menu once there are many. */
function Platos({
  menu,
  cuantos,
  carro,
  ahora,
  parte,
  busca,
  onParte,
  onBusca,
  onTocar,
}: {
  menu: Platillos;
  cuantos: number;
  carro: Carro;
  ahora: Date;
  parte: string | null;
  busca: string;
  onParte: (parte: string | null) => void;
  onBusca: (busca: string) => void;
  onTocar: (p: Platillo) => void;
}) {
  const grande = useLetraGrande();
  const [ancho, setAncho] = useState(0);
  const [todos, setTodos] = useState(false);
  const partes = partesDe(menu).filter((p) => p.platillos.some((x) => x.activo));
  const conPartes = SIN_BUSCADOR < cuantos && partes.length > 1;
  // A part she no longer has shows everything, never nothing.
  const elegida = conPartes && partes.some((p) => (p.id ?? '') === parte) ? parte : null;
  const salen = losQueVende(menu, elegida, busca);
  const hueco = SIZE.rowGap;
  const columnas = grande ? 1 : Math.max(2, columnasDe(ancho, 170, hueco, 5));
  const filas: Platillo[][] = [];
  const vistos = todos ? salen : salen.slice(0, DE_GOLPE);
  for (let i = 0; i < vistos.length; i += columnas) filas.push(vistos.slice(i, i + columnas));
  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ gap: SIZE.space }}>
      {SIN_BUSCADOR < cuantos && (
        <CajaDeBusqueda texto={busca} onTexto={onBusca} onFoco={() => undefined} onBorrar={() => onBusca('')} onBuscar={() => undefined} hint={ES.vender.buscar} etiqueta={ES.vender.buscar} />
      )}
      {conPartes && busca.trim() === '' && (
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.vender.partes} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          <Ficha texto={ES.vender.todo} on={elegida === null} disabled={false} onPress={() => onParte(null)} />
          {partes.map((p) => (
            <Ficha key={p.id ?? ''} texto={p.nombre ?? ES.platillos.sinParte} on={elegida === (p.id ?? '')} disabled={false} onPress={() => onParte(p.id ?? '')} />
          ))}
        </View>
      )}
      {salen.length === 0 && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.vender.ninguno}</Text>}
      <View style={{ gap: hueco }}>
        {filas.map((fila) => (
          <View key={fila[0]?.id} style={{ flexDirection: 'row', gap: hueco }}>
            {fila.map((p) => (
              <Plato key={p.id} menu={menu} platillo={p} van={cuantosDe(carro, p.id)} ahora={ahora} onPress={() => onTocar(p)} />
            ))}
            {/* The last row's empty places, so its dishes are as wide as the rest. */}
            {Array.from({ length: columnas - fila.length }, (_, i) => (
              <View key={i} style={{ flex: 1, padding: SIZE.space, borderWidth: 1.5, borderColor: 'transparent' }} />
            ))}
          </View>
        ))}
      </View>
      {vistos.length < salen.length && <BotonLleno label={ES.vender.verMas} onPress={() => setTodos(true)} />}
    </View>
  );
}

function Plato({ menu, platillo: p, van, ahora, onPress }: { menu: Platillos; platillo: Platillo; van: number; ahora: Date; onPress: () => void }) {
  const porque = porqueNoSeVende(menu, p, ahora);
  const precio = p.tamanos.length > 1 ? ES.vender.desde(formatMXN(Math.min(...p.tamanos.map((t) => t.precio)))) : precioTexto(p);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[p.nombre, precio, porque === null ? null : ES.vender.noHay[porque], van > 0 ? ES.vender.van(van) : null].filter((x) => x !== null).join('. ')}
      accessibilityState={{ disabled: porque !== null }}
      disabled={porque !== null}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: SIZE.tapTarget * 1.75,
        justifyContent: 'space-between',
        gap: SIZE.rowGap,
        padding: SIZE.space,
        borderRadius: ESQUINA.hoja,
        borderWidth: 1.5,
        borderColor: van > 0 ? PALETTE.accion : PALETTE.superficie,
        backgroundColor: porque !== null ? PALETTE.fondo : pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: porque === null ? PALETTE.tinta : PALETTE.tintaApagada }}>{p.nombre}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: porque === null ? '700' : '600', color: porque === null ? PALETTE.tinta : PALETTE.marca }}>{porque === null ? precio : ES.vender.noHay[porque]}</Text>
        {van > 0 && (
          <View style={{ minWidth: 28, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: ESQUINA.chip, backgroundColor: PALETTE.accion }}>
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '800', color: PALETTE.superficie }}>{van}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
