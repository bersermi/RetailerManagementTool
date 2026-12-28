import type { Hecho } from '@/api/historial';
import type { Rol } from '@/api/equipo';
import { llevaSuLugar, type Poderes } from '@/api/poderes';
import type { LoQueUsa } from '@/api/servicios';
import { formatMXN } from '@/format/mxn';
import { diferenciaTexto, usaCaja } from '@/lib/caja';
import { fecha, usaPedidos } from '@/lib/pedidos';
import { clockOf, dayOf, momentOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *QUIÉN HIZO QUÉ*, PURE: who has a door to it, the days it asks for, and each thing in words. Card 154 of the board, on
// `0125` (`@/api/historial`). `test/historial.test.ts` pins it.
// ============================================================================

export const PLAZOS = ['hoy', 'ayer', 'semana', 'mes'] as const;
export type Plazo = (typeof PLAZOS)[number];

/** Its door: whoever runs the kitchen, once there is something it could tell her. ⚠️ The database refuses anybody else. */
export function tieneHistorial(rol: Rol | null | undefined, loQueUsa: LoQueUsa | undefined, poderes: Poderes | undefined): boolean {
  return llevaSuLugar(rol, poderes, 'historial') && (usaPedidos(loQueUsa) || usaCaja(loQueUsa));
}

/** From one day to another, both counted. */
export function diasDe(plazo: Plazo, ahora: Date): { readonly desde: string; readonly hasta: string } {
  const hace = (dias: number): string => fecha(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - dias));
  if (plazo === 'ayer') return { desde: hace(1), hasta: hace(1) };
  return { desde: hace(plazo === 'hoy' ? 0 : plazo === 'semana' ? 6 : 29), hasta: hace(0) };
}

/** By day, as they came: the latest first. */
export function porDia(hechos: readonly Hecho[], ahora: Date): readonly { readonly dia: string; readonly titulo: string; readonly hechos: readonly Hecho[] }[] {
  const dias: { dia: string; titulo: string; hechos: Hecho[] }[] = [];
  for (const h of hechos) {
    const dia = fecha(h.en);
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === dia) ultimo.hechos.push(h);
    else dias.push({ dia, titulo: dayOf(h.en, ahora), hechos: [h] });
  }
  return dias;
}

/** What was done, in one line. */
export function queTexto(h: Hecho): string {
  const de = h.deApartado ? ES.historial.unApartado : ES.historial.elPedido(h.pedido?.folio ?? '');
  const caja = h.detalle === null || h.detalle === ES.caja.titulo ? ES.historial.laCaja : ES.historial.laCajaDe(h.detalle);
  switch (h.que) {
    case 'cancelado':
      return ES.historial.cancelo(de);
    case 'quitado':
      return ES.historial.quito(h.detalle ?? ES.historial.algo, de);
    case 'devuelto':
      return ES.historial.devolvio(de);
    case 'descuento':
      return ES.historial.desconto(de);
    case 'envio':
      return h.detalle === 'quitado' ? ES.historial.quitoEnvio(de) : ES.historial.bajoEnvio(de);
    case 'entrada':
      return ES.historial.metio(caja);
    case 'retiro':
      return ES.historial.saco(caja);
    case 'corte':
      return ES.historial.conto(caja);
    case 'caja_junta':
      return ES.historial.junto(caja);
    case 'caja_separa':
      return ES.historial.separo(caja);
    case 'publico':
      return ES.historial.publico(h.detalle);
    case 'bajo_oferta':
      return ES.historial.bajo(h.detalle);
    case 'menu':
      return ES.historial.cambioMenu(h.detalle);
    case 'fuera_de_puesto':
      return h.detalle === 'pedido' ? ES.historial.tomoSinPuesto(de) : h.detalle === 'pago' ? ES.historial.cobroSinPuesto(de) : ES.historial.agregoSinPuesto(de);
  }
}

/** Its amount: a count says how far off it was. */
export function montoTexto(h: Hecho): string | null {
  if (h.monto === null) return null;
  if (h.que === 'caja_junta' || h.que === 'caja_separa') return null;
  return h.que === 'corte' ? diferenciaTexto({ diferencia: h.monto }) : formatMXN(h.monto);
}

/** When, who and why; then who let her, and on whose account when it is not her own. ⚠️ Nobody named is said when she is not alone.
 * `deUna`, now: under one person's name, where her name is not repeated and no heading says the day. */
export function detallesDe(h: Hecho, varias: boolean, deUna?: Date): readonly string[] {
  const que = [...(deUna === undefined ? [clockOf(h.en), h.quien ?? (varias ? ES.historial.sinNombre : null)] : [momentOf(h.en, deUna)]), h.porque].filter((x) => x !== null).join(' · ');
  return [
    que,
    ...(h.que === 'descuento' && h.detalle === 'retirado' ? [ES.historial.seQuito] : []),
    // ⚠️ What joining them took off what there should be: it is where money missing could be hidden.
    ...(h.que === 'caja_junta' && h.monto !== null && h.monto !== 0 ? [h.monto > 0 ? ES.historial.menosFondo(formatMXN(h.monto)) : ES.historial.masFondo(formatMXN(-h.monto))] : []),
    ...(h.permitio === null ? [] : [ES.historial.permitio(h.permitio)]),
    ...(h.cuenta === null || h.cuenta === h.quien ? [] : [ES.historial.conLaCuenta(h.cuenta)]),
    ...(h.sinRevisar ? [ES.historial.sinRevisar] : []),
  ];
}
