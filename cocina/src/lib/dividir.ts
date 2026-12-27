import type { LineaCubierta, Pedido, RenglonDePedido } from '@/api/pedidos';
import { platillosDe, subtotalDe } from '@/lib/pedidos';

// ============================================================================
// SPLITTING WHAT A TABLE OWES: in equal parts, or by who had what. Card 198 of the board, on `0134`.
// ⚠️ THE LINES A PAYMENT COVERS ARE A NOTE, never a check: what is owed is the order's `due`, whatever they say.
// ⚠️ TO THE CENTAVO: a dish is worth its part of what the order comes to, so a discount falls on each alike; whoever
// pays the last of an order pays what is owed on it.
// ============================================================================

/** How this one pays: one part of so many, the dishes she ticks, or an amount she types. */
export type Division = { readonly modo: 'iguales'; readonly entre: number } | { readonly modo: 'platillo' } | { readonly modo: 'cantidad' };

/** What is paid of one order. */
export interface DePedido {
  readonly pedido: string;
  readonly monto: number;
  readonly lineas: readonly LineaCubierta[];
}

/** A line with something left to pay. */
export interface PorPagar {
  readonly pedido: string;
  readonly renglon: RenglonDePedido;
  readonly quedan: number;
}

/** How many of each line she ticked, by its id. */
export type Elegidos = Readonly<Record<string, number>>;

/** ⚠️ In whole pesos, as nobody hands over cents; the last part is all that is owed. */
export function parteIgual(debe: number, entre: number): number {
  if (entre <= 1 || debe < entre * 100) return debe;
  return Math.round(debe / entre / 100) * 100;
}

/** How many parts are left: the people of the table, less the `pagaron` she charged here, or less what is paid when she charged none. */
export function entreCuantos(debe: number, total: number, personas: number | null, pagaron = 0): number {
  const todos = personas === null || personas < 2 ? 2 : personas;
  if (0 < pagaron) return Math.max(1, todos - pagaron);
  if (total <= 0 || total <= debe) return todos;
  return Math.max(1, Math.min(todos, Math.round((debe * todos) / total)));
}

/** What each line is worth once the order's discounts are spread. The parts are all its dishes; ⚠️ what it costs to deliver is no dish's, and whoever pays the last pays it. */
function valores(p: Pedido): ReadonlyMap<string, number> {
  const subtotal = subtotalDe(p);
  let van = 0;
  let antes = 0;
  return new Map(
    p.renglones
      .filter((r) => !r.cancelado)
      .map((r) => {
        van += r.total;
        const hasta = subtotal === 0 ? 0 : Math.round((van * platillosDe(p)) / subtotal);
        const suyo = hasta - antes;
        antes = hasta;
        return [r.id, suyo] as const;
      }),
  );
}

/** `n` more of a line, over those already paid. */
function deEstos(valor: number, r: RenglonDePedido, n: number): number {
  const ya = r.cubiertos ?? 0;
  return Math.round((valor * (ya + n)) / r.cantidad) - Math.round((valor * ya) / r.cantidad);
}

/** What is still to pay, the oldest order first; what costs nothing is not. ⚠️ None from an answer older than `0134`: it would refuse the note. */
export function porPagar(pedidos: readonly Pedido[]): readonly PorPagar[] {
  return pedidos.flatMap((p) => {
    if ((p.debe ?? 0) <= 0) return [];
    const valor = valores(p);
    return p.renglones.flatMap((renglon) => {
      if (renglon.cancelado || renglon.cubiertos === undefined || (valor.get(renglon.id) ?? 0) <= 0) return [];
      const quedan = renglon.cantidad - renglon.cubiertos;
      return quedan <= 0 ? [] : [{ pedido: p.id, renglon, quedan }];
    });
  });
}

/** What `n` more of a line come to. */
export function valorDe(p: Pedido, r: RenglonDePedido, n: number): number {
  return deEstos(valores(p).get(r.id) ?? 0, r, n);
}

/** What she ticked, order by order. */
export function loElegido(pedidos: readonly Pedido[], elegidos: Elegidos): readonly DePedido[] {
  const quedan = porPagar(pedidos);
  return pedidos.flatMap((p) => {
    const suyos = quedan.filter((x) => x.pedido === p.id);
    const lineas = suyos.flatMap(({ renglon, quedan: n }) => {
      const cantidad = Math.min(n, elegidos[renglon.id] ?? 0);
      return cantidad <= 0 ? [] : [{ id: renglon.id, cantidad }];
    });
    if (lineas.length === 0) return [];
    const debe = p.debe ?? 0;
    const todo = suyos.every((x) => (elegidos[x.renglon.id] ?? 0) >= x.quedan);
    const valor = valores(p);
    const suma = suyos.reduce((n, { renglon }) => n + deEstos(valor.get(renglon.id) ?? 0, renglon, lineas.find((l) => l.id === renglon.id)?.cantidad ?? 0), 0);
    const monto = todo ? debe : Math.min(debe, suma);
    return monto === 0 ? [] : [{ pedido: p.id, monto, lineas }];
  });
}
