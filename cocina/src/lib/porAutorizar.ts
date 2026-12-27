import { permisoDe, temaDe, type Envio } from '@/api/cola';
import type { MovimientoNuevo } from '@/api/caja';
import { METODOS, PLATAFORMA, type Metodo, type Pedido } from '@/api/pedidos';
import type { Permiso } from '@/api/poderes';
import { formatMXN } from '@/format/mxn';
import { yaDescontado } from '@/lib/pedidos';
import { ES } from '@/strings';

// ============================================================================
// WHAT WAITS FOR THE PIN OF WHOEVER RUNS THE KITCHEN, PURE. Card 153 of the board, on `0121`; the queue keeps it
// (`@/api/cola`) and `@/ui/PorAutorizar` asks. `test/porAutorizar.test.ts` pins it.
//
// ⚠️ ONE PIN FOR WHAT GOES TOGETHER: an order cancelled and its money given back, or a refund of two payments, are asked at
// once, with every id and the whole amount. Never what is of two orders, nor of two kinds, nor two movements of a till: both
// may be real, and each is asked for with its own amount. ⚠️ The database refuses them one by one: with the first, those still
// on their way are asked for too, or she would put her PIN for half and be asked again.
// ============================================================================

/** Up to this long after her tap, the PIN is asked for on its own: whoever is to put it is there. Later, she asks for it. */
export const PIDE_SOLO_MS = 60_000;

export interface PorPedir {
  readonly clave: string;
  /** The order or the till it is about. */
  readonly de: string;
  readonly envios: readonly Envio[];
  readonly permiso: Permiso;
  /** When she last tapped. */
  readonly en: Date;
}

export function porPedir(envios: readonly Envio[]): readonly PorPedir[] {
  const juntos = new Map<string, PorPedir>();
  for (const e of envios) {
    const permiso = permisoDe(e);
    if (permiso === null) continue;
    const de = temaDe(e);
    const cual = `${de}:${permiso.que}${e.tipo === 'mueve' ? `:${e.movimiento.id}` : ''}`;
    const antes = juntos.get(cual);
    const monto = (antes?.permiso.monto ?? 0) + (permiso.monto ?? 0);
    juntos.set(cual, {
      clave: `${antes?.clave ?? ''}/${e.tipo}:${e.reserva}:${e.version}`,
      de,
      envios: [...(antes?.envios ?? []), e],
      permiso: { que: permiso.que, de: [...(antes?.permiso.de ?? []), ...permiso.de], ...(monto === 0 ? null : { monto }) },
      en: new Date(e.en),
    });
  }
  return [...juntos.values()].filter((p) => p.envios.some((e) => e.pidePin === true));
}

/** The one sheet of the whole app: whether it is open, and what has been asked for since the app opened. */
export interface HojaDePin {
  readonly abierta: boolean;
  readonly pedidas: ReadonlySet<string>;
}

/**
 * What the sheet opens for on its own. ⚠️ ONE AT A TIME IN THE WHOLE APP: a phone keeps the screen under this one alive, and it
 * would ask again, behind, for what is being allowed here (the walk of 2026-12-27: money already given back, asked for once more).
 */
export function laQuePide(lista: readonly PorPedir[], hoja: HojaDePin, ahora: Date): PorPedir | undefined {
  return hoja.abierta ? undefined : lista.find((p) => !hoja.pedidas.has(p.clave) && ahora.getTime() - p.en.getTime() < PIDE_SOLO_MS);
}

/** *Falta el PIN de quien lleva la cocina para descontar $10 del pedido 12.* `folio`: `null` on the order's own screen. */
export function faltaPinTexto(p: PorPedir, folio: string | null): string {
  const t = ES.permiso;
  const total = formatMXN(p.permiso.monto ?? 0);
  const que = new Set(
    p.envios.map((e) => {
      if (e.tipo === 'cancela') return t.paraCancelar(t.elPedido(folio));
      if (e.tipo === 'cambia') return t.paraQuitar(t.delPedido(folio));
      if (e.tipo === 'devuelve') return t.paraDevolver(total, t.delPedido(folio));
      if (e.tipo === 'mueve') return paraMover(e.movimiento);
      return t.paraDescontar(total, t.delPedido(folio));
    }),
  );
  return t.falta([...que].join(t.y));
}

const paraMover = (m: MovimientoNuevo): string => (m.que === 'entrada' ? ES.permiso.paraMeter : ES.permiso.paraSacar)(formatMXN(m.monto), m.porque);

/** What the sheet says over the PIN, so whoever puts it knows which one it is. */
export function avisoDeLaHoja(p: PorPedir, suyos: readonly Pedido[]): string | null {
  const mueve = p.envios.find((e) => e.tipo === 'mueve');
  return mueve !== undefined ? ES.permiso.esPara(paraMover(mueve.movimiento)) : (comoVuelveTexto(p) ?? otroDescuentoTexto(p, suyos));
}

/** How much that order has off beside the one asked for; `undefined`, it is not a discount or the order is not here. */
export function otroDescuento(p: PorPedir, suyos: readonly Pedido[]): number | undefined {
  const suyo = p.permiso.que === 'descuento' ? suyos.find((x) => x.id === p.de) : undefined;
  return suyo === undefined ? undefined : yaDescontado(suyo, p.permiso.de);
}

/** A discount asked for on an order that already has another: from another phone, since here it would not be offered. */
export function otroDescuentoTexto(p: PorPedir, suyos: readonly Pedido[]): string | null {
  const ya = otroDescuento(p, suyos) ?? 0;
  return ya === 0 ? null : ES.permiso.yaTiene(formatMXN(ya));
}

/** How what waits is being given back, *Efectivo $65 · Tarjeta $29*, or `null` when it is not money of an order. */
export function comoVuelveTexto(p: PorPedir): string | null {
  const porMetodo = new Map<Metodo, number>();
  for (const e of p.envios) if (e.tipo === 'devuelve') porMetodo.set(e.devolucion.metodo, (porMetodo.get(e.devolucion.metodo) ?? 0) + e.devolucion.monto + e.devolucion.propina);
  return porMetodo.size === 0 ? null : ([...METODOS, PLATAFORMA] as const).flatMap((m) => (porMetodo.has(m) ? [`${ES.cobrar.metodo[m]} ${formatMXN(porMetodo.get(m) ?? 0)}`] : [])).join(' · ');
}
