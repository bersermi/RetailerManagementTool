// ============================================================================
// *APARTADOS* — WHAT HER TICKET AND THE TAB SAY, PURE. Plan task `10.5b-iii-a`, as the
// family-shell page draws stage 2's ticket (the owner's rulings of 2026-11-05: calls 11,
// 12, 15) and `10.5b-ii`'s final design (*La cocina canceló tu apartado*, read though
// nothing sends it yet). `test/apartados.test.ts` pins every case in Mexico City's zone.
//
// ⚠️ THE MOMENTS ARE THE DATABASE'S: `my_reservations` sends her hour, until when it is
// held and `cancel_until` (an hour before her hour, `0079`) — so *Cancelar* turns into *No
// voy a poder ir* at the database's minute, never one counted again here. The state is
// `reservation_state`'s (`0079`, `0080`); a window that ends while she looks moves her
// ticket to *Anteriores* when the list is read again (the hook reads it every minute while
// one is pending).
// ============================================================================

import type { Apartado } from '@/api/apartados';
import type { Address, Kitchen } from '@/api/cocinas';
import { EMPTY_PAGE } from '@/api/pagina';
import { formatMXN } from '@/format/mxn';
import { preguntaDeSuDireccion } from '@/lib/google';
import { DIRECCIONES_URL, cocinaEn, comoLlegarUrl, consulta } from '@/lib/paginas';
import { clockOf, dayOf, daysFrom } from '@/lib/ventana';
import { ES } from '@/strings';

/**
 * ⚠️ HOW LONG AFTER ITS WINDOW SHE MAY STILL SAY *YA LO TENGO*: a day — `confirm_my_pickup`
 * refuses `TD018` after `held_until + interval '24 hours'` (`0079`, its ruling (e)), and
 * `test/apartados.test.ts` reads that out of the migration. It is also the day after which
 * an unrated plate that *se liberó* counts as *No se presentó* (`0080`'s `neighbour_score`),
 * so her swipe in that day is what keeps a kitchen's forgotten *Entregar* off her score.
 */
export const YA_LO_TENGO_DESPUES_MS = 24 * 3_600_000;

/**
 * ⚠️ `10.9j-ii-a` (J2): how wide her ticket's QR is drawn, in points (`@/ui/BoletoApartado`). A seal is
 * about 150 to 300 characters (`0088`: a dish's name of up to 80, percent-encoded, is in it) — a QR of
 * about 53 to 73 squares at level M plus its quiet zone — so each square is 2.7 to 3.6 points, which a
 * phone's camera reads at a counter's distance; `test/qrApartado.test.ts` holds the longest to 2.5.
 */
export const QR_LADO = 220;

/** The tab, in four parts: her tickets, a cancel by the kitchen while its window is open, a plate to confirm, and the rest. */
export interface Secciones {
  /** Still to collect, the soonest first — each a whole ticket. */
  readonly pendientes: readonly Apartado[];
  /** Cancelled by the kitchen while its window is still open: she must not walk over for nothing. */
  readonly avisos: readonly Apartado[];
  /**
   * Its window ended with no handover (*se liberó*) less than a day ago: she may still swipe
   * *Ya lo tengo* — the kitchen may have handed it over and not typed her code. The newest first.
   */
  readonly porConfirmar: readonly Apartado[];
  /** Everything else of her last 30 days, the newest first. */
  readonly anteriores: readonly Apartado[];
}

export function seccionesDe(apartados: readonly Apartado[], ahora: Date): Secciones {
  const t = ahora.getTime();
  const pendientes = apartados.filter((a) => a.estado === 'apartado').sort((a, b) => a.hora.getTime() - b.hora.getTime());
  const avisos = apartados.filter((a) => a.estado === 'cancelado_cocina' && a.guardadaHasta.getTime() > t);
  const porConfirmar = apartados
    .filter((a) => a.estado === 'liberado' && t < a.guardadaHasta.getTime() + YA_LO_TENGO_DESPUES_MS)
    .sort((a, b) => b.hora.getTime() - a.hora.getTime());
  const anteriores = apartados
    .filter((a) => a.estado !== 'apartado' && !avisos.includes(a) && !porConfirmar.includes(a))
    .sort((a, b) => b.hora.getTime() - a.hora.getTime());
  return { pendientes, avisos, porConfirmar, anteriores };
}

/**
 * ⚠️ `11.8-ii`: HER TICKETS WITH THE ONE SHE JUST SWIPED KEPT IN ITS PLACE — her queue drops a swiped ticket from the
 * list at once (C10.3), and its stub tears off it there (`@/ui/Mostrador`'s `arranca`): the ticket stays where she
 * swiped it, at its place `i` (or last, if fewer are left), until the stub has gone. One the list still holds is
 * not drawn twice.
 */
export function conElQueSeArranca(
  pendientes: readonly Apartado[],
  arrancando: { readonly apartado: Apartado; readonly i: number } | null,
): readonly Apartado[] {
  if (arrancando === null || pendientes.some((a) => a.id === arrancando.apartado.id)) return pendientes;
  const i = Math.min(Math.max(0, arrancando.i), pendientes.length);
  return [...pendientes.slice(0, i), arrancando.apartado, ...pendientes.slice(i)];
}

/**
 * ⚠️ `10.9j-ii-a` (J1): WHETHER *APARTADOS* OPENS BY ITSELF — the app's first signal reading was
 * none, her phone keeps a ticket still to collect (one the database sealed — `0088` — and she has
 * not swiped), and it has not opened by itself this run already. `primera` is `undefined` until the
 * signal has been read at all, and `null` is not *no signal*.
 */
export function abreSuBoleto(primera: boolean | null | undefined, apartados: readonly Apartado[] | undefined, yaAbierto: boolean): boolean {
  return !yaAbierto && primera === false && (apartados ?? []).some((a) => a.sello !== null);
}

/** What is still to collect, as one key — her standing is read again when it changes (`useApartados`). */
export function pendientesDe(apartados: readonly Apartado[]): string {
  return apartados
    .filter((a) => a.estado === 'apartado')
    .map((a) => a.id)
    .sort()
    .join(',');
}

/** Whether any reservation is still to collect — the tab then reads the list again every minute. */
export function hayPendientes(apartados: readonly Apartado[] | undefined): boolean {
  return (apartados ?? []).some((a) => a.estado === 'apartado');
}

/**
 * ⚠️ `10.9j-ii-a`: *Sin señal. Lo que ves se leyó a las 13:40.* — *ayer a las 21:40*, *lun 27 a las 9:00*
 * on another day. Wera Cocina's rule (`cocina/src/lib/apartados.ts`' `sinSenalTexto`).
 */
export function sinSenalTexto(leidoEn: Date, ahora: Date): string {
  return ES.senal.sinSenal(daysFrom(ahora, leidoEn) === 0 ? null : dayOf(leidoEn, ahora).toLowerCase(), clockOf(leidoEn));
}

/** *a las 17:45* — and *a la 1:00*. */
export function aLasDe(hora: Date): string {
  return ES.apartados.aLas(clockOf(hora));
}

/**
 * *Pasa a las 17:45*, *Pasa mañana a las 9:00*, *Pasa el Lun 27 a las 9:00*. An hour already
 * gone is said by its time alone — after midnight, a window that started yesterday still
 * holds her plate, and *ya está lista* stands beside it.
 */
export function pasaTexto(hora: Date, ahora: Date): string {
  const dias = daysFrom(ahora, hora);
  const aLas = aLasDe(hora);
  if (dias <= 0) return ES.apartados.pasa(aLas);
  if (dias === 1) return ES.apartados.pasa(ES.apartados.manana(aLas));
  return ES.apartados.pasa(ES.apartados.elDia(dayOf(hora, ahora), aLas));
}

/** Card 145: whether her kitchen said it is ready, and it is still hers to collect. */
export function estaListo(apartado: Apartado): boolean {
  return apartado.estado === 'apartado' && apartado.listoDesde !== null;
}

/** Beside her hour: how long until it, or *ya está lista* once it has come. */
export function faltaTexto(hora: Date, ahora: Date): string {
  const minutos = Math.ceil((hora.getTime() - ahora.getTime()) / 60_000);
  if (minutos <= 0) return ES.apartados.yaEstaLista;
  if (minutos < 60) return ES.apartados.faltanMin(minutos);
  return ES.apartados.faltanHoras(Math.floor(minutos / 60), minutos % 60);
}

/** Under her hour: how it is handed over, and until when the kitchen keeps it. */
export function notaTexto(apartado: Apartado): string {
  const hasta = ES.apartados.hasta(clockOf(apartado.guardadaHasta));
  if (apartado.listoDesde !== null) return ES.apartados.listo(aLasDe(apartado.listoDesde), hasta);
  return apartado.comer === 'aqui' ? ES.apartados.notaAqui(hasta) : ES.apartados.notaLlevar(hasta);
}

/** A plate that *se liberó* less than a day ago: until when it was kept, and that she may still confirm it. */
export function porConfirmarTexto(apartado: Apartado): string {
  return ES.apartados.porConfirmar.texto(ES.apartados.hasta(clockOf(apartado.guardadaHasta)));
}

/** What to pay and how — the method she picked, never an account or an amount paid. */
export function pagoTexto(apartado: Apartado): string {
  const total = formatMXN(apartado.totalCentavos);
  if (apartado.pago === 'tarjeta') return ES.apartados.paga.tarjeta(total);
  if (apartado.pago === 'transferencia') return ES.apartados.paga.transferencia(total);
  return apartado.comer === 'aqui' ? ES.apartados.paga.efectivoAqui(total) : ES.apartados.paga.efectivoLlevar(total);
}

/** Card 133: *Comida corrida con Mole* — or that she chooses at pickup; a dish that asks nothing, by its name. */
function conElegido(platillo: string, elegido: string | null | undefined): string {
  if (elegido === undefined) return platillo;
  return elegido === null ? ES.guisado.alRecoger(platillo) : ES.guisado.con(platillo, elegido);
}

/** *Comida corrida · 1 · para llevar* — what she reserved, and how it is handed over. */
export function platoTexto(apartado: Apartado): string {
  const comer = ES.apartados.comer[apartado.comer];
  return apartado.platos.map((plato) => ES.apartados.plato(conElegido(plato.nombre, apartado.elegido), plato.cantidad, comer)).join(' · ');
}

/** *Cancelar* while it is before `cancel_until`; after it, *No voy a poder ir*. */
export function puedeCancelar(apartado: Apartado, ahora: Date): boolean {
  return ahora.getTime() < apartado.cancelarHasta.getTime();
}

export function cambioDePlanesTexto(apartado: Apartado, ahora: Date): string {
  return puedeCancelar(apartado, ahora) ? ES.apartados.cancelarHasta(ES.apartados.hasta(clockOf(apartado.cancelarHasta))) : ES.apartados.noVoy;
}

/** A past reservation's line: *Hoy 17:45 · Entregado*. */
export function anteriorTexto(apartado: Apartado, ahora: Date): string {
  return `${ES.fechas.momento(dayOf(apartado.hora, ahora), clockOf(apartado.hora))} · ${ES.apartados.estado[apartado.estado]}`;
}

/** Why the kitchen cancelled, when it said; `null` for *otro* or none. */
export function razonTexto(apartado: Apartado): string | null {
  if (apartado.razon === null) return null;
  const texto = ES.apartados.razon[apartado.razon];
  return texto === '' ? null : texto;
}

/**
 * *Cómo llegar* from her ticket: the kitchen as the door sends it while it does — her own
 * pin then wins (`comoLlegarUrl`) — else her address as she wrote it. ⚠️ `my_reservations`
 * never sends a point, and Google's copy is never a destination.
 */
export function comoLlegarDelApartado(apartado: Apartado, puerta: Kitchen | undefined): string | null {
  // Card 249: the door's point only for the address she reserved at — another of its places, or hers as she wrote it.
  const { direccion } = apartado.cocina;
  const misma = (otra: Address) => (Object.keys(direccion) as (keyof Address)[]).every((parte) => otra[parte] === direccion[parte]);
  const donde = puerta === undefined ? undefined : [puerta, ...puerta.offers.map((oferta) => cocinaEn(puerta, oferta))].find((c) => misma(c.address));
  if (donde !== undefined) return comoLlegarUrl(donde);
  const destino = preguntaDeSuDireccion(apartado.cocina.direccion);
  return destino === null ? null : `${DIRECCIONES_URL}?${consulta({ api: '1', destination: destino })}`;
}

/**
 * Her reservation's kitchen in the shape the circle draws (`@/ui/Circulo`): the door's own
 * while it sends her, else what `my_reservations` sent — her name, trade, address and page.
 */
export function cocinaDe(apartado: Apartado, puerta: Kitchen | undefined): Kitchen {
  if (puerta !== undefined) return puerta;
  const { cocina } = apartado;
  return {
    id: cocina.id,
    name: cocina.nombre,
    giro: cocina.giro,
    address: cocina.direccion,
    directions: cocina.indicaciones,
    point: null,
    page: { ...EMPTY_PAGE, color: cocina.pagina.color, logo: cocina.pagina.logo },
    offers: [],
    summary: { weekdays: [0, 0, 0, 0, 0, 0, 0], usualHour: null, lastDay: null, repeats: [] },
    pagos: ['efectivo'],
    comeres: ['llevar'],
    minScore: null,
    estrellas: null,
    servicios: [],
    tarjeta: null,
    promociones: [],
  };
}
