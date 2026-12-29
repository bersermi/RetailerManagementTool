import { PLATAFORMA, type Pedido } from '@/api/pedidos';
import { formatMXN } from '@/format/mxn';
import { TINTA, anchoDe, enLineas, escribe, lienzo, pngDe, raya, seEscribe, type Corte, type Lienzo } from '@/lib/dibujo';
import { pideTexto, subtotalDe } from '@/lib/pedidos';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';

// ============================================================================
// THE TICKET SHE SENDS: her kitchen's name, the dishes, the total, and that it is no invoice. Card
// wera-mx/pendientes E2-10. `@/lib/dibujo` draws it; `compartirImagen` sends it. `test/ticket.test.ts` pins it.
//
// ⚠️ IT GOES TO SOMEBODY ELSE'S PHONE: no name of who ordered, no note, no name of who charged, and a discount
// says nothing of why; a promotion says its name. What was taken off is not in it.
// ============================================================================

export type Renglon =
  | { readonly k: 'titulo' | 'centro' | 'debajo'; readonly texto: string }
  | { readonly k: 'fila' | 'total' | 'chica'; readonly texto: string; readonly monto: string }
  | { readonly k: 'raya' };

/** Something was charged and it was not cancelled: there is a ticket to send. By an app, the app sends its own. */
export function tieneTicket(p: Pedido): boolean {
  return p.estado !== 'cancelado' && p.pagos.some((y) => y.devuelve === null && y.metodo !== PLATAFORMA) && p.renglones.some((r) => !r.cancelado);
}

/** What it says, from top to bottom. `sucursal`: with several places, the order's own (card 226). */
export function ticketDe(cocina: string, p: Pedido, sucursal: string | null = null): readonly Renglon[] {
  const t = ES.ticket;
  const metodo = (m: string) => (ES.cobrar.metodo as Readonly<Record<string, string>>)[m] ?? ES.cobrar.otroMetodo;
  const pagos = p.pagos.filter((y) => y.devuelve === null);
  const devueltos = p.pagos.filter((y) => y.devuelve !== null);
  const propina = [...pagos.map((y) => y.propina), ...devueltos.map((y) => -y.propina)].reduce((a, b) => a + b, 0);
  const promo = p.promo != null && p.promo.quita > 0 ? p.promo : null;
  const descuento = p.descuentos.filter((d) => !d.quitado).reduce((suma, d) => suma + d.monto, 0);
  // ⚠️ How much, never to where: the area is for her team alone.
  const envio = p.envio ?? null;
  const cuando = p.tomadoEn;
  return [
    { k: 'titulo', texto: cocina },
    ...(sucursal === null || sucursal === cocina ? [] : [{ k: 'centro' as const, texto: sucursal }]),
    { k: 'centro', texto: ES.pedidos.pedido(p.folio) },
    { k: 'centro', texto: t.cuando(ES.fechas.delAnio(ES.fechas.delMes(cuando.getDate(), ES.fechas.meses[cuando.getMonth()] ?? ''), cuando.getFullYear()), clockOf(cuando)) },
    { k: 'raya' },
    ...p.renglones
      .filter((r) => !r.cancelado)
      .flatMap((r): Renglon[] => {
        const pide = pideTexto(r);
        return [{ k: 'fila', texto: `${r.cantidad} × ${r.nombre}`, monto: formatMXN(r.total) }, ...(pide === null ? [] : [{ k: 'debajo' as const, texto: pide }])];
      }),
    { k: 'raya' },
    ...(descuento === 0 && promo === null && envio === null
      ? []
      : [
          { k: 'chica' as const, texto: ES.pedidos.subtotal, monto: formatMXN(subtotalDe(p)) },
          ...(promo === null ? [] : [{ k: 'chica' as const, texto: promo.nombre, monto: `−${formatMXN(promo.quita)}` }]),
          ...(descuento === 0 ? [] : [{ k: 'chica' as const, texto: t.descuento, monto: `−${formatMXN(descuento)}` }]),
          ...(envio === null ? [] : [{ k: 'chica' as const, texto: t.envio, monto: envio.costo === null ? t.porVer : formatMXN(envio.costo) }]),
        ]),
    { k: 'total', texto: ES.pedidos.total, monto: formatMXN(p.total) },
    ...(propina > 0 ? [{ k: 'chica' as const, texto: t.propina, monto: formatMXN(propina) }] : []),
    ...pagos.map((y): Renglon => ({ k: 'chica', texto: metodo(y.metodo), monto: formatMXN(y.monto + y.propina) })),
    ...devueltos.map((y): Renglon => ({ k: 'chica', texto: ES.cobrar.devuelto(metodo(y.metodo)), monto: `−${formatMXN(y.monto + y.propina)}` })),
    ...((p.debe ?? 0) > 0 ? [{ k: 'chica' as const, texto: t.falta, monto: formatMXN(p.debe ?? 0) }] : []),
    { k: 'raya' },
    { k: 'centro', texto: t.noEsFactura },
  ];
}

// ---- how it is laid out ----

type Tallas = Readonly<Record<Exclude<Renglon['k'], 'raya'>, { readonly corte: Corte; readonly talla: number; readonly alto: number; readonly fuerza: number }>>;

/** A sheet's measures, in points. */
export interface Hoja {
  readonly ancho: number;
  readonly margen: number;
  /** Between a dish and its amount. */
  readonly aire: number;
  readonly raya: { readonly alto: number; readonly grueso: number; readonly fuerza: number };
  readonly tallas: Tallas;
}

/** The picture she sends. WhatsApp keeps up to 1,600 on the long side of one, and the letters are large for that. */
const PARA_ENVIAR: Hoja = {
  ancho: 900,
  margen: 60,
  aire: 30,
  raya: { alto: 46, grueso: 3, fuerza: 6 },
  tallas: {
    titulo: { corte: 'titulo', talla: 64, alto: 74, fuerza: TINTA },
    centro: { corte: 'texto', talla: 40, alto: 52, fuerza: 11 },
    fila: { corte: 'texto', talla: 48, alto: 58, fuerza: TINTA },
    debajo: { corte: 'texto', talla: 38, alto: 46, fuerza: 11 },
    chica: { corte: 'texto', talla: 42, alto: 58, fuerza: TINTA },
    total: { corte: 'texto', talla: 76, alto: 96, fuerza: TINTA },
  },
};

/**
 * What a 58 mm printer puts on paper: 384 points, eight to the millimetre. ⚠️ A point is burnt or it is not, so
 * everything is full ink: a grey letter would lose its thin strokes.
 */
export const PAPEL_58: Hoja = {
  ancho: 384,
  margen: 4,
  aire: 12,
  raya: { alto: 22, grueso: 2, fuerza: TINTA },
  tallas: {
    titulo: { corte: 'titulo', talla: 34, alto: 40, fuerza: TINTA },
    centro: { corte: 'texto', talla: 23, alto: 30, fuerza: TINTA },
    fila: { corte: 'texto', talla: 26, alto: 32, fuerza: TINTA },
    debajo: { corte: 'texto', talla: 22, alto: 28, fuerza: TINTA },
    chica: { corte: 'texto', talla: 24, alto: 32, fuerza: TINTA },
    total: { corte: 'texto', talla: 42, alto: 54, fuerza: TINTA },
  },
};

export function dibujaTicket(renglones: readonly Renglon[], hoja: Hoja = PARA_ENVIAR): Lienzo {
  const { ancho, margen, aire, tallas } = hoja;
  const mide = ancho - margen * 2;
  const puestos = renglones.map((r) => {
    if (r.k === 'raya') return { r, lineas: [], monto: '', alto: hoja.raya.alto };
    const { corte, talla, alto } = tallas[r.k];
    const monto = 'monto' in r ? seEscribe(r.monto, corte) : '';
    const cabe = monto === '' ? mide : mide - aire - anchoDe(monto, corte, talla);
    const lineas = enLineas(seEscribe(r.texto, corte), corte, talla, cabe);
    // An amount keeps its line even when nothing of its name can be written.
    return { r, lineas, monto, alto: Math.max(monto === '' ? 0 : 1, lineas.length) * alto };
  });
  const l = lienzo(ancho, puestos.reduce((suma, x) => suma + x.alto, margen * 2));
  let y = margen;
  for (const { r, lineas, monto, alto } of puestos) {
    if (r.k === 'raya') raya(l, margen, y + alto / 2 - 1, mide, hoja.raya.grueso, hoja.raya.fuerza);
    else {
      const como = tallas[r.k];
      const base = (i: number) => y + como.alto * i + Math.round(como.alto * 0.5 + como.talla * 0.345);
      const alCentro = r.k === 'titulo' || r.k === 'centro';
      lineas.forEach((linea, i) => escribe(l, linea, como.corte, como.talla, alCentro ? (ancho - anchoDe(linea, como.corte, como.talla)) / 2 : margen, base(i), como.fuerza));
      if (monto !== '') escribe(l, monto, como.corte, como.talla, ancho - margen - anchoDe(monto, como.corte, como.talla), base(0), como.fuerza);
    }
    y += alto;
  }
  return l;
}

/** The picture itself. */
export function ticketPng(cocina: string, p: Pedido): Uint8Array {
  return pngDe(dibujaTicket(ticketDe(cocina, p)), PALETTE.tinta);
}
