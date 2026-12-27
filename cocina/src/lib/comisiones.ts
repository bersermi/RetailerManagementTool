import type { Comisiones, PedidoDeApp } from '@/api/promos';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

// WHAT EACH DELIVERY'S APP KEEPS, ADDED UP. Card wera-mx/pendientes E2-12, on `0127`. ⚠️ An order nobody knows the fee of is
// not counted as nothing: with none known there is no amount at all. `test/promos.test.ts` pins it.

export interface ComisionDeApp {
  readonly app: string;
  readonly porciento: number | null;
  readonly pedidos: readonly PedidoDeApp[];
}

/** Each app with an order in those days, the one that sold the most first. */
export function porApp(c: Comisiones): readonly ComisionDeApp[] {
  const vendio = (app: string): number => c.pedidos.filter((p) => p.app === app).reduce((suma, p) => suma + p.total, 0);
  return [...new Set(c.pedidos.map((p) => p.app))]
    .sort((a, b) => vendio(b) - vendio(a))
    .map((app) => ({ app, porciento: c.porcientos[app] ?? null, pedidos: c.pedidos.filter((p) => p.app === app) }));
}

/** *aprox. $120*; to the peso only when she corrected every one of them. */
export function comisionDe({ pedidos }: Pick<ComisionDeApp, 'pedidos'>): string {
  const sabidas = pedidos.filter((p) => p.comision !== null);
  if (sabidas.length === 0) return ES.comisiones.sinSaber;
  const suma = formatMXN(sabidas.reduce((n, p) => n + (p.comision ?? 0), 0));
  return pedidos.every((p) => p.corregida) ? suma : ES.comisiones.aprox(suma);
}
