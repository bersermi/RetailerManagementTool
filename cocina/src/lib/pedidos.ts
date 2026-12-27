import type { PedidoEnCola } from '@/api/cola';
import type { EstadoDePedido, Pedido, Pedidos, RenglonDePedido } from '@/api/pedidos';
import { enUso, type LoQueUsa } from '@/api/servicios';
import { formatMXN } from '@/format/mxn';
import { construidos, type Elegible, type EnVivo } from '@/lib/loQueUsas';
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
// ============================================================================

/** Up to this many orders are read at a glance, with nothing to choose above them. */
export const SIN_FILTROS = 5;

const dos = (n: number): string => String(n).padStart(2, '0');
const fecha = (at: Date): string => `${at.getFullYear()}-${dos(at.getMonth() + 1)}-${dos(at.getDate())}`;

/** Her kitchen's day now: what the read said, or this phone's once it is past it. */
export function hoyDePedidos(leidos: Pedidos, ahora: Date): string {
  const aqui = fecha(ahora);
  return aqui > leidos.hoy ? aqui : leidos.hoy;
}

/** The day before, both `YYYY-MM-DD`. */
export function ayerDe(hoy: string): string {
  return new Date(Date.parse(`${hoy}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/** Her kitchen uses them AND this build carries them — unread, no. */
export function usaPedidos(loQueUsa: LoQueUsa | undefined, hechos: readonly Elegible[] = construidos()): boolean {
  return loQueUsa !== undefined && hechos.includes('pedidos') && enUso(loQueUsa).includes('pedidos');
}

/** An order moved, as `0114` moves it: a moment already kept stays, going back clears what came after. */
export function conEstado(p: Pedido, estado: EstadoDePedido, en: Date): Pedido {
  const cuando = en.getTime() < p.tomadoEn.getTime() ? p.tomadoEn : en;
  return {
    ...p,
    estado,
    listoEn: estado === 'listo' ? (p.listoEn ?? cuando) : estado === 'entregado' ? p.listoEn : null,
    entregadoEn: estado === 'entregado' ? (p.entregadoEn ?? cuando) : null,
  };
}

/** Her orders with every tap still on the phone laid over them, the latest last. */
export function pedidosConCola(leidos: Pedidos, envios: readonly PedidoEnCola[]): Pedidos {
  if (envios.length === 0) return leidos;
  const enOrden = [...envios].sort((a, b) => Date.parse(a.en) - Date.parse(b.en));
  return {
    ...leidos,
    pedidos: leidos.pedidos.map((p) => enOrden.filter((e) => e.pedido === p.id).reduce((x, e) => conEstado(x, e.estado, new Date(e.en)), p)),
  };
}

/** Her orders with one as the database kept it. */
export function conPedido(leidos: Pedidos, pedido: Pedido): Pedidos {
  return { ...leidos, pedidos: leidos.pedidos.map((p) => (p.id === pedido.id ? pedido : p)) };
}

/** Today's: a list kept from yesterday loses what was handed over yesterday. */
export function losDeHoy(leidos: Pedidos, hoy: string): readonly Pedido[] {
  return leidos.pedidos.filter((p) => p.dia === hoy || pendiente(p));
}

/** Still to hand over. ⚠️ `otro` is not: a state this build does not know asks nothing of her. A cancelled one neither. */
export function pendiente(p: Pedido): boolean {
  return sigueDe(p) !== null;
}

/** The two halves of the list. */
export function partesDePedidos(pedidos: readonly Pedido[]): { readonly pendientes: readonly Pedido[]; readonly yaEstan: readonly Pedido[] } {
  const llego = (p: Pedido) => p.tomadoEn.getTime();
  return {
    pendientes: pedidos.filter(pendiente).sort((a, b) => llego(a) - llego(b)),
    yaEstan: pedidos.filter((p) => !pendiente(p)).sort((a, b) => (b.entregadoEn?.getTime() ?? llego(b)) - (a.entregadoEn?.getTime() ?? llego(a))),
  };
}

// ----------------------------------------------------------------------------
// Where they came from
// ----------------------------------------------------------------------------

/** One filter: the delivery apps go together. */
export type Canal = 'todos' | 'apps' | (string & {});
const APPS: readonly string[] = ['uber_eats', 'rappi', 'didi'];
const ORDEN_DE_CANALES: readonly string[] = ['mostrador', 'telefono', 'mesa', 'web', 'apps'];
const canalDe = (p: Pedido): string => (APPS.includes(p.canal) ? 'apps' : p.canal);

/** The channels to choose from: only those the day has, and none while there is nothing to sort. */
export function canalesDe(pedidos: readonly Pedido[]): readonly Canal[] {
  const hay = [...new Set(pedidos.map(canalDe))];
  if (pedidos.length <= SIN_FILTROS || hay.length < 2) return [];
  const lugar = (c: string) => (ORDEN_DE_CANALES.includes(c) ? ORDEN_DE_CANALES.indexOf(c) : ORDEN_DE_CANALES.length);
  return ['todos', ...hay.sort((a, b) => lugar(a) - lugar(b))];
}

export function delCanal(pedidos: readonly Pedido[], canal: Canal): readonly Pedido[] {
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

/** *38 · Ana*, or *38 · Mostrador* when it has no name. */
export function tituloDe(p: Pedido): string {
  return `${p.folio} · ${p.nombre ?? canalTexto(p.canal)}`;
}

/** *13:05 · Teléfono · para llevar · para las 14:30*; `hoy` names the day of one from before. */
export function cuandoTexto(p: Pedido, hoy: string): string {
  const hora = clockOf(p.tomadoEn);
  const comer = (ES.pedidos.comer as Readonly<Record<string, string>>)[p.comer];
  return [
    p.dia === hoy ? hora : ES.fechas.momento(diaCorto(p.dia, hoy), hora),
    p.nombre === null ? null : canalTexto(p.canal),
    comer ?? null,
    p.paraLas === null ? null : ES.pedidos.paraLas(clockOf(p.paraLas)),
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
export function pideTexto(r: RenglonDePedido): string | null {
  const partes = [r.tamano, ...r.elecciones.map((e) => (e.extra === 0 ? e.nombre : `${e.nombre} + ${formatMXN(e.extra)}`))].filter((x) => x !== null);
  return partes.length === 0 ? null : partes.join(' · ');
}

/** The one step an order takes next, or `null` when there is none. */
export function sigueDe(p: Pedido): EstadoDePedido | null {
  return p.estado === 'tomado' ? 'preparando' : p.estado === 'preparando' ? 'listo' : p.estado === 'listo' ? 'entregado' : null;
}

/** What became of it: *Lo tomó Mari*, *Listo a las 13:20*, *Entregado a las 13:40*. */
export function historiaDe(p: Pedido): readonly string[] {
  return [
    p.tomadoPor === null ? null : ES.pedidos.loTomo(p.tomadoPor),
    p.listoEn === null ? null : ES.pedidos.listoA(clockOf(p.listoEn)),
    p.entregadoEn === null ? null : ES.pedidos.entregadoA(clockOf(p.entregadoEn)),
  ].filter((x) => x !== null);
}

/** Its tile on *Hoy*: how many wait, and how many there were. */
export function pedidosEnVivo(leidos: Pedidos, ahora: Date): EnVivo {
  const hoy = hoyDePedidos(leidos, ahora);
  const deHoy = losDeHoy(leidos, hoy);
  const esperan = deHoy.filter(pendiente).length;
  return {
    valor: esperan === 0 ? ES.pedidos.ningunoEspera : ES.pedidos.porEntregar(esperan),
    detalle: ES.pedidos.cuantosHoy(deHoy.filter((p) => p.dia === hoy && p.estado !== 'cancelado').length),
    porHacer: false,
  };
}
