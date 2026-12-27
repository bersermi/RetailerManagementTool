import { RECHAZO_SIN_VER_MS, seDiceEnHoy, type EstadoDeCola, type Rechazo } from '@/api/cola';
import type { Insumos } from '@/api/insumos';
import type { Pedido } from '@/api/pedidos';
import { conSuDia, hoyDe } from '@/lib/promociones';
import { ES } from '@/strings';
import { formatMXN } from '@/format/mxn';

// ============================================================================
// WHAT A PHONE DID WITH NO SIGNAL AND WAS NOT KEPT WHEN IT ARRIVED. Card 226 of the board.
//
// ⚠️⚠️ NOTHING IS LOST WITHOUT A WORD. A refusal is drawn on its order, its till or its supply, for a day; but after days
// with no signal, or with this phone at another place by then, that order is on no screen. *Hoy* says those, and keeps
// saying them until she has read them.
// ============================================================================

const DE_UN_PEDIDO: readonly Rechazo['tipo'][] = ['pedido', 'cancela', 'cambia', 'descuenta', 'devuelve'];
/** Refused, these are on no screen at all: said at once, however late or not. */
const EN_NINGUNA_PARTE: readonly Rechazo['tipo'][] = ['toma', 'cobro', 'compra', 'merma', 'quita'];
const UN_DIA_MS = 24 * 60 * 60_000;

/** The oldest first. ⚠️ `pedidos` not read yet: only what is late for certain, or one drawn on its order would be said twice. */
export function loQueNoQuedo(estado: EstadoDeCola, usuario: string | null, cocina: string, pedidos: readonly Pick<Pedido, 'id'>[] | undefined, ahora: Date): readonly Rechazo[] {
  return estado.rechazos
    .filter((r) => {
      if (r.usuario !== usuario || r.cocina !== cocina || !seDiceEnHoy(r) || r.hecho === undefined || r.visto === true || ahora.getTime() - Date.parse(r.en) >= RECHAZO_SIN_VER_MS) return false;
      if (EN_NINGUNA_PARTE.includes(r.tipo)) return true;
      const deUnPedido = DE_UN_PEDIDO.includes(r.tipo);
      if (deUnPedido && pedidos?.some((p) => r.reserva.startsWith(`${p.id}:`)) === true) return false;
      if (Date.parse(r.en) - Date.parse(r.hecho) >= UN_DIA_MS) return true;
      return deUnPedido && pedidos !== undefined && new Date(r.en).toDateString() === ahora.toDateString();
    })
    .sort((a, b) => Date.parse(a.hecho as string) - Date.parse(b.hecho as string));
}

/** `veCompras`: what a purchase came to is not everybody's to read on a device of several. What the card says, a line for each, the same thing done several times said once. */
export function lineasDeNoQuedo(lista: readonly Rechazo[], insumos: Insumos | undefined, veCompras = true): readonly string[] {
  const veces = new Map<string, number>();
  for (const r of lista) {
    const linea = textoDe(r, insumos, veCompras);
    veces.set(linea, (veces.get(linea) ?? 0) + 1);
  }
  return [...veces].map(([linea, n]) => (n === 1 ? linea : ES.noQuedo.veces(linea, n)));
}

/** *miércoles 16 de diciembre: cancelar un pedido*. */
function textoDe(r: Rechazo, insumos: Insumos | undefined, veCompras: boolean): string {
  const t = ES.noQuedo;
  const nombre = r.tipo === 'insumo' ? insumos?.insumos.find((i) => r.reserva.startsWith(`${i.id}:`))?.nombre : undefined;
  const que = r.cosa !== undefined ? t.seTiro(r.cosa) : nombre !== undefined ? t.insumo(nombre) : (t.que as Readonly<Record<string, string>>)[r.tipo];
  return t.linea(conSuDia(hoyDe(new Date(r.hecho as string))), r.monto === undefined || (r.tipo === 'compra' && !veCompras) ? que : t.con(que, formatMXN(r.monto)));
}
