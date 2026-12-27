import type { Caja, Venta } from '@/api/caja';
import { formatMXN } from '@/format/mxn';
import { cierreDe } from '@/lib/caja';
import { fecha, canalTexto } from '@/lib/pedidos';
import type { Renglon } from '@/lib/ticket';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *VENTAS Y CORTES*, PURE: what was charged added up one way and another, and a closed till as a sheet to send. Card
// wera-mx/pendientes E3-11, on `0125` (`@/api/caja`). `test/ventas.test.ts` pins it.
//
// ⚠️ EVERY WAY OF ADDING IT UP COMES TO THE SAME: what was given back is off all of them, and a tip is in none.
// ============================================================================

export interface Parte {
  readonly nombre: string;
  /** Centavos, what was given back taken off; its tips apart. */
  readonly monto: number;
  readonly propina: number;
  readonly cobros: number;
}

const montoDe = (v: Venta): number => v.cobrado - v.devuelto;
const propinaDe = (v: Venta): number => v.propinas - v.propinasDevueltas;
const suma = (ventas: readonly Venta[], de: (v: Venta) => number): number => ventas.reduce((n, v) => n + de(v), 0);

export function totalDeVentas(ventas: readonly Venta[]): { readonly monto: number; readonly propina: number; readonly devuelto: number } {
  return { monto: suma(ventas, montoDe), propina: suma(ventas, propinaDe), devuelto: suma(ventas, (v) => v.devuelto) };
}

/** Added up by one thing they have, the most first. */
function por(ventas: readonly Venta[], nombre: (v: Venta) => string): readonly Parte[] {
  const partes = new Map<string, Venta[]>();
  for (const v of ventas) partes.set(nombre(v), [...(partes.get(nombre(v)) ?? []), v]);
  return [...partes].map(([n, suyas]) => ({ nombre: n, monto: suma(suyas, montoDe), propina: suma(suyas, propinaDe), cobros: suma(suyas, (v) => v.cobros) })).sort((a, b) => b.monto - a.monto);
}

/** ⚠️ What a delivery's app charged is a line of its own, never in *Efectivo*. */
export const porMetodo = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => (ES.cobrar.metodo as Readonly<Record<string, string>>)[v.metodo] ?? ES.cobrar.otroMetodo);
export const porCanal = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => canalTexto(v.canal));
export const porPersona = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => v.quien ?? ES.historial.sinNombre);

/**
 * A closed till as a sheet, or `null` when the database did not say what should have been there. ⚠️ THE CASH CHARGED, its tips with it, IS WHAT IS LEFT once the
 * float and what was moved are taken off what should have been there, so the sheet always adds up, and a refund is already off it.
 */
export function corteDe(cocina: string, caja: Caja): readonly Renglon[] | null {
  const cierre = cierreDe(caja);
  if (cierre === null || cierre.debia === null || cierre.diferencia === null || caja.fondo === null) return null;
  const t = ES.ventas;
  const movidos = caja.movimientos.filter((m) => m.en.getTime() <= cierre.en.getTime());
  const signo = (monto: number): string => (monto < 0 ? `−${formatMXN(-monto)}` : formatMXN(monto));
  const vendido = cierre.debia - caja.fondo - movidos.reduce((n, m) => n + (m.que === 'entrada' ? m.monto : -m.monto), 0);
  const dia = (d: Date): string => ES.fechas.delAnio(ES.fechas.delMes(d.getDate(), ES.fechas.meses[d.getMonth()] ?? ''), d.getFullYear());
  const [abrio, cerro] = [caja.abiertaEn, cierre.en];
  return [
    { k: 'titulo', texto: cocina },
    { k: 'centro', texto: caja.nombre === ES.caja.titulo ? t.corte : `${t.corte} · ${caja.nombre}` },
    { k: 'centro', texto: fecha(abrio) === fecha(cerro) ? `${dia(cerro)}, ${clockOf(abrio)} a ${clockOf(cerro)}` : `${dia(abrio)}, ${clockOf(abrio)} a ${dia(cerro)}, ${clockOf(cerro)}` },
    ...(cierre.quien === null ? [] : [{ k: 'centro' as const, texto: t.cerro(cierre.quien) }]),
    { k: 'raya' },
    { k: 'chica', texto: t.empezo, monto: formatMXN(caja.fondo) },
    { k: 'chica', texto: t.enEfectivo, monto: signo(vendido) },
    ...movidos.map((m): Renglon => ({ k: 'chica', texto: `${m.que === 'entrada' ? ES.caja.entro : ES.caja.salio} · ${m.porque}`, monto: signo(m.que === 'entrada' ? m.monto : -m.monto) })),
    { k: 'raya' },
    { k: 'fila', texto: t.debia, monto: signo(cierre.debia) },
    { k: 'fila', texto: t.contado, monto: formatMXN(cierre.contado) },
    { k: 'total', texto: cierre.diferencia === 0 ? t.diferencia.cuadra : cierre.diferencia < 0 ? t.diferencia.faltan : t.diferencia.sobran, monto: formatMXN(Math.abs(cierre.diferencia)) },
    ...(cierre.nota === null ? [] : [{ k: 'debajo' as const, texto: `“${cierre.nota}”` }]),
  ];
}
