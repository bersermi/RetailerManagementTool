import { deQuePedido, type DeUnPedido, type Envio } from '@/api/cola';
import {
  APPS_DE_REPARTO,
  METODOS,
  PLATAFORMA,
  totalDeRenglon,
  type CambioDePedido,
  type DescuentoNuevo,
  type DevolucionNueva,
  type EnvioDePedido,
  type EstadoDePedido,
  type Metodo,
  type PagoDePedido,
  type PagoNuevo,
  type Pedido,
  type PedidoNuevo,
  type Pedidos,
  type RenglonDePedido,
  type RenglonNuevo,
} from '@/api/pedidos';
import { enUso, type LoQueUsa } from '@/api/servicios';
import { diaConMes } from '@/format/dia';
import { formatMXN } from '@/format/mxn';
import { POR_ENTREGAR, coloresDe, horaTexto, marcaDe, marcaTexto, type Orden } from '@/lib/apartados';
import { construidos, type Elegible, type EnVivo } from '@/lib/loQueUsas';
import { quitaDe } from '@/lib/promos';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *PEDIDOS*, PURE: which orders are drawn, in what order, and what each says. Card 137 of the
// board, on `0114` (`@/api/pedidos`). `test/pedidos.test.ts` pins it.
//
// ⚠️ WHAT IS STILL TO HAND OVER COMES FIRST, the one waiting longest on top; what was handed over
// goes under it, the latest first. An order never given out stays in *Hoy* on the days after.
// ⚠️ THE DAY AND THE CHANNELS ARE ASKED ONLY WHEN THERE IS SOMETHING TO SORT (`SIN_FILTROS`):
// a kitchen of three orders a day sees three orders.
//
// ⚠️ AN *APARTADO* IS DRAWN IN THE SAME LIST AND STAYS ONE (card 138): it is the row *Apartados* already read
// (`useApartados`), never a second read nor a copy, so the two screens cannot disagree. It is handed over
// from its own screen, with its code; no button of this list moves it, and *Hoy* counts it where it did.
// ============================================================================

/** Up to this many orders are read at a glance, with nothing to choose above them. */
export const SIN_FILTROS = 5;

const dos = (n: number): string => String(n).padStart(2, '0');
export const fecha = (at: Date): string => `${at.getFullYear()}-${dos(at.getMonth() + 1)}-${dos(at.getDate())}`;

/** Her kitchen's day now: what the read said, or this phone's once it is past it. */
export function hoyDePedidos(leidos: Pedidos, ahora: Date): string {
  const aqui = fecha(ahora);
  return aqui > leidos.hoy ? aqui : leidos.hoy;
}

/** The day before, both `YYYY-MM-DD`. */
export function ayerDe(hoy: string): string {
  return new Date(Date.parse(`${hoy}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/** Card 213: she charges for delivering, and this build can. */
export function usaDomicilio(loQueUsa: LoQueUsa | undefined, hechos: readonly Elegible[] = construidos()): boolean {
  return loQueUsa !== undefined && hechos.includes('domicilio') && enUso(loQueUsa).includes('domicilio');
}

/** Her kitchen uses them AND this build carries them — unread, no. */
export function usaPedidos(loQueUsa: LoQueUsa | undefined, hechos: readonly Elegible[] = construidos()): boolean {
  return loQueUsa !== undefined && hechos.includes('pedidos') && enUso(loQueUsa).includes('pedidos');
}

/** Whether how the kitchen goes is said: *Comandas* on. ⚠️ Unread, yes: nothing is skipped on a guess. */
export const usaComandas = (loQueUsa: LoQueUsa | undefined): boolean => loQueUsa === undefined || enUso(loQueUsa).includes('comandas');

/** An order moved, as `0114` moves it: a moment already kept stays, going back clears what came after. */
export function conEstado(p: Pedido, estado: EstadoDePedido, en: Date): Pedido {
  // Cancelled, no step moves it.
  if (p.estado === 'cancelado') return p;
  const cuando = en.getTime() < p.tomadoEn.getTime() ? p.tomadoEn : en;
  return {
    ...p,
    estado,
    listoEn: estado === 'listo' ? (p.listoEn ?? cuando) : estado === 'entregado' ? p.listoEn : null,
    entregadoEn: estado === 'entregado' ? (p.entregadoEn ?? cuando) : null,
  };
}

/** Her orders with every tap still on the phone laid over them, the latest last. */
export function pedidosConCola(leidos: Pedidos, envios: readonly DeUnPedido[], dia: string | null = null): Pedidos {
  if (envios.length === 0) return leidos;
  const enOrden = [...envios].sort((a, b) => Date.parse(a.en) - Date.parse(b.en));
  const estan = new Set(leidos.pedidos.map((p) => p.id));
  // ⚠️ Taken and not sent: it is in her list like any other. Read already, its reply was only on its way.
  const nuevos = enOrden.flatMap((e) => (e.tipo === 'toma' && !estan.has(e.nuevo.id) ? [pedidoTomado(e.nuevo)] : [])).filter((p) => dia === null || p.dia === dia);
  return { ...leidos, pedidos: [...leidos.pedidos, ...nuevos].map((p) => enOrden.filter((e) => deQuePedido(e) === p.id).reduce(conEnvio, p)) };
}

function conEnvio(p: Pedido, e: DeUnPedido): Pedido {
  const en = new Date(e.en);
  if (e.tipo === 'pedido') return conEstado(p, e.estado, en);
  if (e.tipo === 'cobro') return conPagos(p, e.pagos);
  if (e.tipo === 'cancela') return conCancelado(p, e.porque, en);
  if (e.tipo === 'cambia') return conCambio(p, e.cambio);
  if (e.tipo === 'descuenta') return conDescuento(p, e.descuento);
  if (e.tipo === 'devuelve') return conDevolucion(p, e.devolucion);
  if (e.tipo === 'domicilio') return conEnvioDicho(p, e.envio);
  return p;
}

/** An order as the database will answer it, until it does; its folio is empty while it has none. */
export function pedidoTomado(n: PedidoNuevo): Pedido {
  const total = n.renglones.reduce((suma, r) => suma + totalDeRenglon(r), 0);
  return recontado({
    id: n.id,
    dia: fecha(new Date(n.en)),
    folio: n.folio ?? '',
    canal: n.canal,
    comer: n.comer,
    sentada: n.mesa?.sentada ?? null,
    ...(n.lugar === undefined ? null : { lugar: n.lugar }),
    nombre: n.nombre,
    nota: n.nota,
    estado: 'tomado',
    paraLas: n.paraLas === null ? null : new Date(n.paraLas),
    tomadoEn: new Date(n.en),
    listoEn: null,
    entregadoEn: null,
    tomadoPor: null,
    canceladoEn: null,
    canceladoPor: null,
    porque: null,
    total,
    debe: total,
    pagos: [],
    descuentos: [],
    promo: n.promo === undefined ? null : { ...n.promo, quita: 0 },
    envio: n.envio === undefined ? null : { costo: n.envio.costo, zona: n.envio.zona },
    renglones: n.renglones.map(renglonTomado),
  });
}

const renglonTomado = (r: RenglonNuevo): RenglonDePedido => ({ ...r, total: totalDeRenglon(r), cancelado: false, cambiado: false, porque: null, cubiertos: 0 });

const suma = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** What it comes to now, as `order_total` counts it, and what is owed moved by as much. */
function recontado(p: Pedido): Pedido {
  if (p.estado === 'cancelado') return p;
  const promo = p.promo?.regla ? { ...p.promo, quita: quitaDe(p.promo.regla, p.renglones.filter((r) => r.enPromo === true && !r.cancelado)) } : (p.promo ?? null);
  // ⚠️ Its delivery is over that, never in it: no promotion and no discount touches it.
  const total = Math.max(0, subtotalDe(p) - (promo?.quita ?? 0) - suma(p.descuentos.filter((d) => !d.quitado).map((d) => d.monto))) + (p.envio?.costo ?? 0);
  return { ...p, promo, total, debe: p.debe === null ? null : p.debe + total - p.total };
}

/** Its lines alone, before any discount. */
export const subtotalDe = (p: Pedido): number => suma(p.renglones.filter((r) => !r.cancelado).map((r) => r.total));

/** What its dishes come to, with what is off them: its total without its delivery. */
export const platillosDe = (p: Pedido): number => (p.estado === 'cancelado' ? 0 : p.total - (p.envio?.costo ?? 0));

/** Whether what it costs to deliver is said here: the kitchen itself delivers it. An app says its own. */
export const seLleva = (p: Pick<Pedido, 'canal' | 'comer'>): boolean => p.comer === 'domicilio' && !APPS.includes(p.canal);

/** Said again, as `set_order_delivery` does: the latest counts. */
export function conEnvioDicho(p: Pedido, { costo, zona }: EnvioDePedido): Pedido {
  return p.estado === 'cancelado' ? p : recontado({ ...p, envio: { costo, zona } });
}

/** Lines added and taken off, as `change_order` does. ⚠️ What is added and takes no other's place was not cooked: one ready or handed over is being made again. */
export function conCambio(p: Pedido, c: CambioDePedido): Pedido {
  if (p.estado === 'cancelado') return p;
  const nuevos = c.agrega.filter((r) => !p.renglones.some((x) => x.id === r.id));
  const otraVez = (p.estado === 'listo' || p.estado === 'entregado') && nuevos.some((r) => !c.quita.some((q) => q.por === r.id));
  return recontado({
    ...p,
    ...(otraVez ? { estado: 'preparando', listoEn: null, entregadoEn: null } : null),
    renglones: [
      ...p.renglones.map((r) => {
        const q = c.quita.find((x) => x.id === r.id);
        return q === undefined || r.cancelado ? r : { ...r, cancelado: true, cambiado: q.por !== null, porque: q.porque };
      }),
      // What was paid of one stays paid of the one in its place, as `line_covered` counts it.
      ...nuevos.map((r) => {
        const antes = c.quita.filter((q) => q.por === r.id).flatMap((q) => p.renglones.filter((x) => x.id === q.id));
        return { ...renglonTomado(r), cubiertos: Math.min(r.cantidad, suma(antes.map((x) => x.cubiertos ?? 0))) };
      }),
    ],
  });
}

/** Some of a line, or all of it, taken off: what is left of it is a line in its place. */
export function quitarDe(r: RenglonDePedido, cuantos: number, porque: string, id: string): CambioDePedido {
  if (cuantos >= r.cantidad) return { agrega: [], quita: [{ id: r.id, porque, por: null }] };
  const { platillo, tamanoId, nombre, tamano, precio, nota, elecciones } = r;
  // What is left counts for the promotion as the whole did.
  const enPromo = r.enPromo === true ? { enPromo: true } : null;
  return { agrega: [{ id, platillo, tamanoId, nombre, tamano, precio, cantidad: r.cantidad - cuantos, nota, elecciones, ...enPromo }], quita: [{ id: r.id, porque, por: id }] };
}

/** What is off that order by hand, centavos: neither a promotion's nor those of `menos`. */
export const yaDescontado = (p: Pedido, menos: readonly string[] = []): number => p.descuentos.filter((d) => !d.quitado && !menos.includes(d.id)).reduce((n, d) => n + d.monto, 0);

/** An amount off, or that one taken back, as `discount_order` does. */
export function conDescuento(p: Pedido, d: DescuentoNuevo): Pedido {
  if (d.promo === true) return p.promo?.id === d.id ? recontado({ ...p, promo: null }) : p;
  if (d.quita) return recontado({ ...p, descuentos: p.descuentos.map((x) => (x.id === d.id ? { ...x, quitado: true } : x)) });
  if (p.estado === 'cancelado' || p.descuentos.some((x) => x.id === d.id)) return p;
  return recontado({ ...p, descuentos: [...p.descuentos, { id: d.id, monto: d.monto, porque: d.porque, quitado: false }] });
}

/** Money given back, as `refund_payment` does. */
export function conDevolucion(p: Pedido, d: DevolucionNueva): Pedido {
  if (p.pagos.some((x) => x.id === d.id)) return p;
  return { ...p, debe: p.debe === null ? null : p.debe + d.monto, pagos: [...p.pagos, { id: d.id, devuelve: d.pago, metodo: d.metodo, monto: d.monto, propina: d.propina, recibido: null }] };
}

/**
 * What she already asked of an order and its drawing does not say, since it waits for a PIN: it is not offered again, or the same money
 * would be asked for twice (the walk of 2026-12-27: $188 of $94). `conLoDevuelto`: the order as if what waits had gone back, so
 * that *Devolver* asks only for the rest. ⚠️ Read from the queue at the tap too: another screen, or a second tap, may have asked.
 */
export function loYaPedido(p: Pedido, envios: readonly Envio[]): { readonly cancelar: boolean; readonly quitar: boolean; readonly descuento: boolean; readonly conLoDevuelto: Pedido } {
  const suyos = envios.filter((e) => deQuePedido(e) === p.id);
  return {
    cancelar: p.estado !== 'cancelado' && suyos.some((e) => e.tipo === 'cancela'),
    quitar: suyos.some((e) => e.tipo === 'cambia' && e.cambio.quita.some((q) => p.renglones.some((r) => r.id === q.id && !r.cancelado))),
    descuento: suyos.some((e) => e.tipo === 'descuenta' && !e.descuento.quita && !p.descuentos.some((d) => d.id === e.descuento.id)),
    conLoDevuelto: suyos.reduce((x, e) => (e.tipo === 'devuelve' ? conDevolucion(x, e.devolucion) : x), p),
  };
}

/** What is left of each payment, the latest first. */
function quedaDe(p: Pedido): readonly { readonly id: string; readonly metodo: string; readonly monto: number; readonly propina: number }[] {
  return p.pagos
    .filter((y) => y.devuelve === null)
    .map((y) => {
      const suyas = p.pagos.filter((x) => x.devuelve === y.id);
      return { id: y.id, metodo: y.metodo, monto: y.monto - suma(suyas.map((x) => x.monto)), propina: y.propina - suma(suyas.map((x) => x.propina)) };
    })
    .filter((y) => y.monto > 0 || y.propina > 0)
    .reverse();
}

/** How it is paid or given back: an order of a delivery's app, by the app first. */
export function metodosDe(p: Pick<Pedido, 'canal'>): readonly Metodo[] {
  return APPS.includes(p.canal) ? [PLATAFORMA, ...METODOS] : METODOS;
}

/** What there is to give back: what was charged over what it comes to; the tips too, only of one cancelled. */
export function porDevolver(p: Pedido): { readonly monto: number; readonly propina: number } {
  return { monto: Math.max(0, -(p.debe ?? 0)), propina: p.estado === 'cancelado' ? suma(quedaDe(p).map((y) => y.propina)) : 0 };
}

/** How it goes back: all of it one way, or `null`, each payment the way it was paid. */
export type ComoSeDevuelve = Metodo | null;

/**
 * The refunds that give it back, from the latest payment to the first; one way chosen, those paid that way first.
 * ⚠️ Never for more than is left of each: that is refused.
 */
export function devolucionesDe(p: Pedido, como: ComoSeDevuelve, conPropina: boolean, nuevoId: () => string): readonly DevolucionNueva[] {
  let falta = porDevolver(p).monto;
  const porque = porqueSeDevuelve(p);
  const queda = quedaDe(p);
  return [...queda.filter((y) => y.metodo === como), ...queda.filter((y) => y.metodo !== como)].flatMap((y) => {
    const monto = Math.min(falta, y.monto);
    const propina = conPropina && p.estado === 'cancelado' ? y.propina : 0;
    falta -= monto;
    const metodo = como ?? metodosDe(p).find((m) => m === y.metodo) ?? 'efectivo';
    return monto + propina === 0 ? [] : [{ id: nuevoId(), pago: y.id, metodo, monto, propina, porque }];
  });
}

/**
 * The ways she may give it back. `cadaUno`: how much each way when it was paid in more than one, else `null` and `de` is the way it
 * was paid. ⚠️ A CARD OR AN APP GIVES BACK ONLY WHAT IT TOOK, or its sales come out short and the till long: it is offered for
 * all of it only when all of it was paid so.
 */
export function comoSeDevuelve(p: Pedido, conPropina: boolean): { readonly cadaUno: readonly { readonly metodo: Metodo; readonly monto: number }[] | null; readonly de: ComoSeDevuelve; readonly metodos: readonly Metodo[] } {
  const con = (como: ComoSeDevuelve) => devolucionesDe(p, como, conPropina, () => '');
  const porPago = con(null);
  const partes = metodosDe(p).flatMap((metodo) => {
    const suyas = porPago.filter((d) => d.metodo === metodo);
    return suyas.length === 0 ? [] : [{ metodo, monto: suma(suyas.map((d) => d.monto + d.propina)) }];
  });
  const loCobro = (m: Metodo) => con(m).every((d) => p.pagos.find((y) => y.id === d.pago)?.metodo === m);
  return {
    cadaUno: partes.length > 1 ? partes : null,
    de: partes.length > 1 ? null : (partes[0]?.metodo ?? 'efectivo'),
    metodos: metodosDe(p).filter((m) => m === 'efectivo' || m === 'transferencia' || loCobro(m)),
  };
}

/** She said it when she cancelled, took off or discounted: she is not asked twice. */
function porqueSeDevuelve(p: Pedido): string {
  return p.porque ?? p.descuentos.filter((d) => !d.quitado).at(-1)?.porque ?? p.renglones.filter((r) => r.cancelado && r.porque !== null).at(-1)?.porque ?? ES.pedidos.deMas;
}

/** Charged, as `pay_order` does: a payment it already has is counted once. */
export function conPagos(p: Pedido, pagos: readonly PagoNuevo[]): Pedido {
  const nuevos = pagos.filter((y) => !p.pagos.some((x) => x.id === y.id));
  const cubren = nuevos.flatMap((y) => y.lineas ?? []);
  return {
    ...p,
    debe: p.debe === null ? null : p.debe - nuevos.reduce((suma, y) => suma + y.monto, 0),
    pagos: [...p.pagos, ...nuevos.map(({ id, metodo, monto, propina, recibido }) => ({ id, metodo, monto, propina, recibido, devuelve: null }))],
    ...(cubren.length === 0
      ? null
      : { renglones: p.renglones.map((r) => ({ ...r, cubiertos: Math.min(r.cantidad, (r.cubiertos ?? 0) + suma(cubren.filter((l) => l.id === r.id).map((l) => l.cantidad))) })) }),
  };
}

/** Cancelled, as `cancel_order` does: the first cancel stands, it comes to nothing, and what was paid is to give back. */
export function conCancelado(p: Pedido, porque: string, en: Date): Pedido {
  if (p.estado === 'cancelado') return p;
  return { ...p, estado: 'cancelado', canceladoEn: en, porque, total: 0, debe: p.debe === null ? null : p.debe - p.total };
}

/** Her orders with one as the database kept it; `anadir`, one taken on this phone that the list did not have. */
export function conPedido(leidos: Pedidos, pedido: Pedido, anadir = false): Pedidos {
  if (anadir && !leidos.pedidos.some((p) => p.id === pedido.id)) return { ...leidos, pedidos: [...leidos.pedidos, pedido] };
  return { ...leidos, pedidos: leidos.pedidos.map((p) => (p.id === pedido.id ? pedido : p)) };
}

/** Everything still to charge, or to give back: the days before's (`owed`, or nothing while it is not read) and today's, each once, the oldest first. */
export function losPorCobrar(deHoy: Pedidos, deAntes: Pedidos | undefined): readonly Pedido[] {
  const suyos = new Set(deHoy.pedidos.map((p) => p.id));
  return [...(deAntes?.pedidos ?? []).filter((p) => !suyos.has(p.id)), ...deHoy.pedidos]
    .filter((p) => (p.debe ?? 0) !== 0)
    .sort((a, b) => a.tomadoEn.getTime() - b.tomadoEn.getTime());
}

/** Today's: a list kept from yesterday loses what was handed over yesterday. */
export function losDeHoy(leidos: Pedidos, hoy: string): readonly Pedido[] {
  return leidos.pedidos.filter((p) => p.dia === hoy || pendiente(p));
}

/** Still to hand over. ⚠️ `otro` is not: a state this build does not know asks nothing of her. A cancelled one neither. */
export function pendiente(p: Pedido): boolean {
  return sigueDe(p) !== null;
}

/** One row of the list: an order, or an *apartado*. */
export interface Fila {
  readonly id: string;
  readonly canal: string;
  readonly porEntregar: boolean;
  /** Whose turn it is: the hour it was asked for, or when it was taken. */
  readonly toca: Date;
  /** When it ended, handed over or not. */
  readonly acabo: Date;
  readonly de: { readonly pedido: Pedido } | { readonly apartado: Orden };
}

export function filaDePedido(p: Pedido): Fila {
  const toca = p.paraLas ?? p.tomadoEn;
  return { id: p.id, canal: p.canal, porEntregar: pendiente(p), toca, acabo: p.entregadoEn ?? p.canceladoEn ?? p.tomadoEn, de: { pedido: p } };
}

function filaDeApartado(o: Orden, ahora: Date): Fila {
  return {
    id: o.id,
    canal: 'wera',
    porEntregar: POR_ENTREGAR.includes(marcaDe(o, ahora)),
    toca: o.hora,
    acabo: o.entregaEn ?? o.canceladaEn ?? o.guardadaHasta,
    de: { apartado: o },
  };
}

/** A day's *apartados*, by the day each is collected; `deHoy` adds one still to hand over since before. Tomorrow's wait in *Apartados*. */
export function apartadosDelDia(ordenes: readonly Orden[], dia: string, ahora: Date, deHoy: boolean): readonly Fila[] {
  return ordenes.map((o) => ({ fila: filaDeApartado(o, ahora), dia: o.dia })).filter((x) => x.dia === dia || (deHoy && x.dia < dia && x.fila.porEntregar)).map((x) => x.fila);
}

/** The two halves of the list. */
export function partesDePedidos(filas: readonly Fila[]): { readonly pendientes: readonly Fila[]; readonly yaEstan: readonly Fila[] } {
  return {
    pendientes: filas.filter((f) => f.porEntregar).sort((a, b) => a.toca.getTime() - b.toca.getTime()),
    yaEstan: filas.filter((f) => !f.porEntregar).sort((a, b) => b.acabo.getTime() - a.acabo.getTime()),
  };
}

// ----------------------------------------------------------------------------
// Where they came from
// ----------------------------------------------------------------------------

/** One filter: the delivery apps go together. */
export type Canal = 'todos' | 'apps' | (string & {});
const APPS: readonly string[] = APPS_DE_REPARTO;
const ORDEN_DE_CANALES: readonly string[] = ['mostrador', 'telefono', 'mesa', 'wera', 'web', 'apps'];
const canalDe = (p: { readonly canal: string }): string => (APPS.includes(p.canal) ? 'apps' : p.canal);

/** The channels to choose from: only those the day has, and none while there is nothing to sort. */
export function canalesDe(pedidos: readonly { readonly canal: string }[]): readonly Canal[] {
  const hay = [...new Set(pedidos.map(canalDe))];
  if (pedidos.length <= SIN_FILTROS || hay.length < 2) return [];
  const lugar = (c: string) => (ORDEN_DE_CANALES.includes(c) ? ORDEN_DE_CANALES.indexOf(c) : ORDEN_DE_CANALES.length);
  return ['todos', ...hay.sort((a, b) => lugar(a) - lugar(b))];
}

export function delCanal<T extends { readonly canal: string }>(pedidos: readonly T[], canal: Canal): readonly T[] {
  return canal === 'todos' ? pedidos : pedidos.filter((p) => canalDe(p) === canal);
}

/** *Mostrador*, *Uber Eats*; a word this build does not know is *Otro*. */
export function canalTexto(canal: Canal): string {
  return (ES.pedidos.canal as Readonly<Record<string, string>>)[canal] ?? ES.pedidos.otroCanal;
}

/** Whether *Hoy · Ayer* is drawn: many orders, none yet today, or she is already on yesterday. */
export function conDias(deHoy: number, viendoAyer: boolean): boolean {
  return viendoAyer || deHoy === 0 || deHoy > SIN_FILTROS;
}

// ----------------------------------------------------------------------------
// What an order says
// ----------------------------------------------------------------------------

/** *38 · Ana*, or *38 · Mostrador* when it has no name; `mesa`, its table's, while its people are there. */
export function tituloDe(p: Pedido, mesa: string | null = null): string {
  return [p.folio, p.nombre ?? mesa ?? canalTexto(p.canal)].filter((x) => x !== '').join(' · ');
}

/** *13:05 · Teléfono · para llevar · para las 14:30*; `hoy` names the day of one from before. */
export function cuandoTexto(p: Pedido, hoy: string, mesa: string | null = null): string {
  const hora = clockOf(p.tomadoEn);
  const comer = (ES.pedidos.comer as Readonly<Record<string, string>>)[p.comer];
  return [
    p.dia === hoy ? hora : ES.fechas.momento(diaCorto(p.dia, hoy), hora),
    p.nombre === null ? null : (mesa ?? canalTexto(p.canal)),
    comer ?? null,
    // ⚠️ One for another day says which: *para las 09:00* alone was read as today's.
    p.paraLas === null ? null : fecha(p.paraLas) === hoy ? ES.pedidos.paraLas(clockOf(p.paraLas)) : ES.pedidos.paraElDia(diaConMes(p.paraLas), clockOf(p.paraLas)),
  ]
    .filter((x) => x !== null)
    .join(' · ');
}

/** *Ayer*, else *Lun 21*. */
function diaCorto(dia: string, hoy: string): string {
  if (dia === ayerDe(hoy)) return ES.fechas.ayer;
  const at = new Date(`${dia}T00:00:00Z`);
  return ES.fechas.dia(ES.fechas.dias[at.getUTCDay()], at.getUTCDate());
}

/** *2 Chilaquiles, 1 Agua*. */
export function resumenDePedido(p: Pedido): string {
  // A cancelled order still says what it was; one still alive, only what is left of it.
  const vivos = p.renglones.filter((r) => !r.cancelado);
  return (vivos.length === 0 ? p.renglones : vivos).map((r) => `${r.cantidad} ${r.nombre}`).join(', ');
}

/** What was asked of one line: its size and its choices, *Grande · Mole · Huevo + $12*. */
export function pideTexto(r: Pick<RenglonDePedido, 'tamano' | 'elecciones'>): string | null {
  const partes = [r.tamano, ...r.elecciones.map((e) => (e.extra === 0 ? e.nombre : `${e.nombre} + ${formatMXN(e.extra)}`))].filter((x) => x !== null);
  return partes.length === 0 ? null : partes.join(' · ');
}

/** The one step an order takes next, or `null` when there is none. ⚠️ With no kitchen screen, or a post that does not say how the kitchen goes (`comandas`), it is handed over at once. */
export function sigueDe(p: Pedido, comandas = true): EstadoDePedido | null {
  if (!comandas && (p.estado === 'tomado' || p.estado === 'preparando')) return 'entregado';
  return p.estado === 'tomado' ? 'preparando' : p.estado === 'preparando' ? 'listo' : p.estado === 'listo' ? 'entregado' : null;
}

/** What an *apartado*'s row says: its code and whose it is, its hour, what to prepare, how much, its mark. */
export function deApartado(o: Orden, ahora: Date) {
  const nombre = o.vecino?.nombre ?? null;
  // ⚠️ Rating is *Apartados*': here one handed over is only that.
  const marca = marcaDe(o, ahora) === 'porCalificar' ? 'entregado' : marcaDe(o, ahora);
  return {
    titulo: `${o.codigo} · ${nombre ?? canalTexto('wera')}`,
    cuando: [nombre === null ? null : canalTexto('wera'), ES.pedidos.comer[o.comer], ES.pedidos.paraLas(horaTexto(o.hora, ahora))].filter((x) => x !== null).join(' · '),
    que: o.platos.map((p) => `${p.cantidad} ${p.nombre}`).join(', '),
    total: formatMXN(o.cobroCentavos),
    marca: { texto: marca === 'entregado' ? ES.pedidos.estado.entregado : marcaTexto(o, ahora), ...coloresDe(marca) },
  };
}

/** *Efectivo $75 · propina $8*; one given back says so. */
export function pagoTexto(p: PagoDePedido): string {
  const metodo = (ES.cobrar.metodo as Readonly<Record<string, string>>)[p.metodo] ?? ES.cobrar.otroMetodo;
  const monto = `${metodo} ${formatMXN(p.monto)}${p.propina === 0 ? '' : ` · ${ES.cobrar.conPropina(formatMXN(p.propina))}`}`;
  return p.devuelve !== null ? ES.cobrar.devuelto(monto) : monto;
}

/** What a line taken off says under its name. */
export function quitadoTexto(r: RenglonDePedido): string | null {
  if (!r.cancelado) return null;
  const que = r.cambiado ? ES.pedidos.cambiado : ES.pedidos.estado.cancelado;
  return r.porque === null ? que : `${que} · ${r.porque}`;
}

/** What became of it: *Lo tomó Mari*, *Listo a las 13:20*, *Entregado a las 13:40*, *Cancelado a las 13:50 · Se fue*. */
export function historiaDe(p: Pedido): readonly string[] {
  return [
    p.tomadoPor === null ? null : ES.pedidos.loTomo(p.tomadoPor),
    p.listoEn === null ? null : ES.pedidos.listoA(clockOf(p.listoEn)),
    p.entregadoEn === null ? null : ES.pedidos.entregadoA(clockOf(p.entregadoEn)),
    p.canceladoEn === null ? null : [ES.pedidos.canceladoA(clockOf(p.canceladoEn), p.canceladoPor), p.porque].filter((x) => x !== null).join(' · '),
  ].filter((x) => x !== null);
}

/** Its tile on *Hoy*: how many wait, and how many there were. ⚠️ Orders alone: *Hoy* already counts her *apartados*. */
export function pedidosEnVivo(leidos: Pedidos, ahora: Date): EnVivo {
  const hoy = hoyDePedidos(leidos, ahora);
  const deHoy = losDeHoy(leidos, hoy);
  const esperan = deHoy.filter(pendiente).length;
  return {
    valor: esperan === 0 ? ES.pedidos.ningunoEspera : ES.pedidos.porEntregar(esperan),
    detalle: ES.pedidos.cuantosHoy(deHoy.filter((p) => p.dia === hoy && p.estado !== 'cancelado').length),
    porHacer: false,
    accion: { etiqueta: ES.vender.titulo, abre: '/vender', icono: 'cash-register' },
  };
}
