import {
  AL_DIA_MAX,
  CONDICION_MAX,
  DEMASIADOS_INTENTOS,
  DIAS_MAX,
  DIAS_MIN,
  FUERA_DE_RANGO,
  NO_ES_DUENA,
  NO_ES_SU_PREMIO,
  NO_SE_OFRECE,
  PREMIO_MAX,
  SELLOS_MAX,
  SELLOS_MIN,
  SELLOS_POR_VEZ_MAX,
  SIN_LIMITE,
  diasValidos,
  type CardRow,
  type DiasSinVenir,
  type KitchenCardRow,
  type RewardRow,
  type TermsRow,
  type TodayRow,
} from '@/api/tarjeta';
import { apiErrorMessage } from '@/api/errors';
import type { LoQueUsa } from '@/api/servicios';
import { digitosDe, leerQR, segundosQueQuedan } from '@/lib/codigo';
import { readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// THE LOYALTY CARD IN WERA COCINA — WHAT EACH SCREEN SAYS, PURE. Plan task `10.9e-ii`, on `0085`'s
// answers (`@/api/tarjeta`) and the phone's own code (`@/lib/codigo`). The owner's rulings G4–G19, G23,
// G34 and G35 of 2026-11-16 and 17, as the family-shell page draws stage 3:
//   - THE SETUP ON ONE SCREEN (G34): the reward (up to 60 characters), 4 to 12 stamps, and when her
//     stamps are erased — on a wheel or typed, 14 to 365 days (`PLAZOS`, `diasDeTexto`, `empujarDias`,
//     `ejemploDeDias`) — NOTHING PRE-CHOSEN (`borradorDe`, `revisarBorrador`); and, since `10.9o`, how many a day
//     and from which stamp her days count, which start where every card before it was: one, from the last — with the card as her neighbours will see it and its
//     conditions naming her kitchen (`condicionesDe`, G12);
//   - *HOY*'S TILE (`enVivoDe`): *6 sellos hoy*, *1 premio por entregar* with its dot; ⚠️ CLOSED, IT
//     STAYS while those who started it may finish it (`tarjetaGuardada`) — *Cerrar la tarjeta* turns
//     her choice off, and without the tile there would be no *Sellar* for their last stamps;
//   - *SELLAR*'S LINES (`lineaDe`): *Ana R. · sello 3 de 8*, *completó su tarjeta*, *cobra su premio:
//     … · entrégaselo* — today's, as the database names them (never who gave each, G19);
//   - A SCAN (`escaneoDe`) AND WHAT IT GAVE (`resultadoDe`) — each of `0085`'s answers in words;
//   - ⚠️ `10.9m` (the owner's approval of 2026-11-27): HER CONDITION, DISCREET AND FULLY OPTIONAL — none unless she
//     writes one (`Borrador.condicion`, `null` while the box is closed), one sentence in the conditions when she does
//     (`enOracion`) — and *EDITAR TU TARJETA*'s line above *Guardar cambios* (`lineaDelCambio`): a change that only
//     makes it easier (`soloMasFacil`, `0099`'s rule as the screen can tell it) reaches those who already collect
//     today; anything else waits for their next card. Its toast (`avisoAlGuardar`) and the poster's
//     *imprímelo otra vez* (`cambiaElCartel`, kept on this phone).
// Nothing here talks; `test/tarjetaCocina.test.ts` pins every rule in Mexico City's zone.
// ============================================================================

/** The stamps she may choose, in order (G7, round 3). */
export const SELLOS: readonly number[] = Array.from({ length: SELLOS_MAX - SELLOS_MIN + 1 }, (_, i) => SELLOS_MIN + i);

/** Where the stamps' wheel opens while she chose none, and what the preview draws — a hint, never a value (the page's `hint`). */
export const SELLOS_SUGERIDOS = 8;

/** How many a day, as the wheel shows them (`10.9o`): 1 to 12, then no limit. */
export const AL_DIA: readonly number[] = [...Array.from({ length: AL_DIA_MAX }, (_, i) => i + 1), SIN_LIMITE];

/** The days' wheel (`10.9o`, the approved page): *Nunca*, weeks, months and a year; any other number is typed. */
export const PLAZOS: readonly number[] = [0, 14, 21, 30, 60, 90, 120, 150, 180, 365];

/** Where the days' wheel opens while she chose none — a month, a hint. */
export const PLAZO_SUGERIDO = 30;

/** The setup as she fills it: nothing chosen until she chooses. */
export interface Borrador {
  readonly premio: string;
  readonly sellos: number | null;
  readonly dias: DiasSinVenir | null;
  /** `10.9o`: how many stamps a neighbour may be given in a day; 0 is no limit. One until she says otherwise. */
  readonly alDia: number;
  /** `10.9o`: her days counted from a card's first stamp, not its last. */
  readonly desdePrimero: boolean;
  /**
   * ⚠️ `10.9m`: her condition — `null` while the box is closed (*+ Agregar una condición*), else what she typed, empty
   * included. Nothing asks for it: a closed box, *Quitar* or an empty one are all none.
   */
  readonly condicion: string | null;
}

/**
 * A first setup is empty (G34: nothing pre-chosen) — but for the two choices of `10.9o`, which start at what every card
 * was before them: one a day, from the last stamp. A change starts from the terms the card has, her days whatever they are.
 */
export function borradorDe(terms: TermsRow | null): Borrador {
  if (terms === null) return { premio: '', sellos: null, dias: null, alDia: 1, desdePrimero: false, condicion: null };
  const dias = terms.expiry_days ?? 0;
  // A kitchen that has one sees the box open, with her words (`10.9m`).
  return {
    premio: terms.reward,
    sellos: terms.stamps,
    dias: diasValidos(dias) ? dias : null,
    alDia: terms.per_day ?? SIN_LIMITE,
    desdePrimero: terms.from_first && dias !== 0,
    condicion: terms.conditions,
  };
}

/** Her condition as it is saved: her words trimmed, else `null` — none (`10.9m`). */
export function condicionDe(b: Pick<Borrador, 'condicion'>): string | null {
  const texto = (b.condicion ?? '').trim();
  return texto.length > 0 ? texto.slice(0, CONDICION_MAX) : null;
}

/** What is missing, in the order the screen asks it — `null` when it may go. The database checks the same (`22023`). */
export function revisarBorrador(b: Borrador): string | null {
  const premio = b.premio.trim();
  if (premio.length === 0 || premio.length > PREMIO_MAX) return ES.prepararTarjeta.faltaPremio;
  if (b.sellos === null || b.sellos < SELLOS_MIN || b.sellos > SELLOS_MAX) return ES.prepararTarjeta.faltanSellos;
  if (b.dias === null || !diasValidos(b.dias)) return ES.prepararTarjeta.faltanDias;
  return null;
}

// ---- when her stamps are erased (`10.9k`, the owner's rulings of 2026-11-19) ---------------

/** The wheel's days, with hers among them when she typed others: in order, each once (`10.9o`). */
export function plazosCon(dias: number | null): readonly number[] {
  if (dias === null || PLAZOS.includes(dias)) return PLAZOS;
  return [...PLAZOS, dias].sort((a, b) => a - b);
}

/** Her days as the row and the wheel say them: *Nunca*, *2 semanas*, *1 mes*, *1 año* — *20 días* when no week or month fits. */
export function textoDeDias(dias: number): string {
  return ES.prepararTarjeta.plazo(dias);
}

/** How many days it takes at least to complete a card of `sellos`, at her limit a day — one with no limit (`10.9o`). */
export function diasParaCompletar(sellos: number, alDia: number): number {
  return alDia === SIN_LIMITE ? 1 : Math.ceil(sellos / alDia);
}

/** The days' box as she types: digits only, three at most — no decimals, no sign (the ruling). */
export function soloDigitos(texto: string): string {
  return texto.replace(/[^0-9]/g, '').slice(0, 3);
}

/** The box's days — `null` while it is empty. */
export function diasDeTexto(texto: string): number | null {
  const digitos = soloDigitos(texto);
  return digitos === '' ? null : Number.parseInt(digitos, 10);
}

/** Whether the box's days may be chosen: 14 to 365 (`Listo` waits until they fit). */
export function diasQueCaben(dias: number | null): dias is number {
  return dias !== null && dias >= DIAS_MIN && dias <= DIAS_MAX;
}

/** − / + beside the box: a day less or more, held to 14…365; from an empty box, the shortest. */
export function empujarDias(dias: number | null, paso: 1 | -1): number {
  if (dias === null) return DIAS_MIN;
  return Math.min(DIAS_MAX, Math.max(DIAS_MIN, dias + paso));
}

/**
 * *Si su último sello fuera hoy, se borrarían el 10 de diciembre.* — or, counted from the first (`10.9o`), *Si empezara
 * hoy, tendría hasta el 10 de diciembre.* — her days after today, in the phone's zone (the kitchen's, in the pilot), as
 * the database's `expires_on` counts them.
 */
export function ejemploDeDias(dias: number, desdePrimero: boolean, hoy: Date): string {
  return ES.prepararTarjeta.hojaDias.ejemplo(diaConAnio(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias), hoy), desdePrimero);
}

/** *10 de diciembre* — with its year when it is not this one: *11 de enero de 2027*. */
function diaConAnio(at: Date, hoy: Date): string {
  return at.getFullYear() === hoy.getFullYear() ? diaDe(at) : ES.fechas.delAnio(diaDe(at), at.getFullYear());
}

/** What the preview draws while she fills it: her choices, else the hint and *Tu premio*. */
export function previaDe(b: Borrador): {
  readonly premio: string;
  readonly sellos: number;
  readonly dias: number;
  readonly alDia: number;
  readonly desdePrimero: boolean;
  readonly condicion: string | null;
} {
  const premio = b.premio.trim();
  return {
    premio: premio.length > 0 ? premio : ES.prepararTarjeta.premioDeMuestra,
    sellos: b.sellos ?? SELLOS_SUGERIDOS,
    dias: b.dias ?? 0,
    alDia: b.alDia,
    desdePrimero: b.desdePrimero,
    condicion: condicionDe(b),
  };
}

/** *Una comida corrida* → *una comida corrida*, inside a sentence (the page's `lc1`). */
export function enFrase(texto: string): string {
  return texto.charAt(0).toLowerCase() + texto.slice(1);
}

/** *compra mínima de $80* → *Compra mínima de $80.* — her words as a sentence: a first capital, and a full stop unless she ended it. */
export function enOracion(texto: string): string {
  const t = texto.trim();
  if (t.length === 0) return '';
  const conMayuscula = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?…]$/.test(conMayuscula) ? conMayuscula : `${conMayuscula}.`;
}

/**
 * ⚠️ THE CARD'S CONDITIONS (G12, G41; the page's `termsTxt`) — what she starts on, the kitchen as the one
 * who promises, with its address. The same words Itacate shows before her first stamp (`10.9e-iii`) — and, since
 * `10.9m`, at the first stamp of every new card. ⚠️ HER CONDITION, when she has one, is one sentence after *Un sello
 * por visita, uno al día.*; with none, no sentence of hers.
 * ⚠️ `10.5b-vi-a`: and the 30 days after the kitchen closes its card (G12), before who promises.
 */
export function condicionesDe(
  cocina: string,
  direccion: string | null,
  sellos: number,
  premio: string,
  dias: number,
  condicion: string | null = null,
  alDia = 1,
  desdePrimero = false,
): string {
  const suya = condicion === null ? '' : enOracion(condicion);
  return [
    ES.condiciones.junta(sellos, cocina, enFrase(premio)),
    ES.condiciones.alDia(alDia),
    ...(suya === '' ? [] : [suya]),
    dias === 0 ? ES.condiciones.noSeBorran : desdePrimero ? ES.condiciones.desdeElPrimero(dias) : ES.condiciones.seBorran(dias),
    ES.condiciones.cierre,
    ES.condiciones.promesa(cocina, direccion),
  ].join(' ');
}

// ---- Editar tu tarjeta (`10.9m`, the owner's approval of 2026-11-27) ----------------------

/** Her terms as the screen compares them: the reward trimmed, the days (0 is *Nunca*), how many a day (0 is no limit), the condition or none. */
interface Terminos {
  readonly premio: string;
  readonly sellos: number;
  readonly dias: number;
  readonly alDia: number;
  readonly desdePrimero: boolean;
  readonly condicion: string | null;
}

function terminosDe(terms: TermsRow): Terminos {
  const dias = terms.expiry_days ?? 0;
  return {
    premio: terms.reward.trim(),
    sellos: terms.stamps,
    dias,
    alDia: terms.per_day ?? SIN_LIMITE,
    desdePrimero: terms.from_first && dias !== 0,
    condicion: terms.conditions,
  };
}

function terminosDelBorrador(b: Borrador): Terminos | null {
  if (revisarBorrador(b) !== null || b.sellos === null || b.dias === null) return null;
  // With *Nunca* there is nothing to count from: the database stores it as from the last.
  return { premio: b.premio.trim(), sellos: b.sellos, dias: b.dias, alDia: b.alDia, desdePrimero: b.desdePrimero && b.dias !== 0, condicion: condicionDe(b) };
}

/** Whether the draft is not what her card already has — a save that writes a new version (`0099`). */
export function cambiaAlgo(terms: TermsRow, b: Borrador): boolean {
  const nuevo = terminosDelBorrador(b);
  if (nuevo === null) return false;
  const actual = terminosDe(terms);
  return (
    nuevo.premio !== actual.premio ||
    nuevo.sellos !== actual.sellos ||
    nuevo.dias !== actual.dias ||
    nuevo.alDia !== actual.alDia ||
    nuevo.desdePrimero !== actual.desdePrimero ||
    nuevo.condicion !== actual.condicion
  );
}

/** 0 is the most: *Nunca*, of the days; no limit, of the stamps a day. */
function ceroEsElMayor(n: number): number {
  return n === 0 ? Number.POSITIVE_INFINITY : n;
}

/**
 * ⚠️ THE RULE ADDED TO G12, AS THE SCREEN CAN TELL IT (`0099`'s `servicio.card_terms_easier`): the draft only makes her
 * card easier — the same reward (capitals and end spaces do not count), no more stamps, no fewer days and never from the
 * first stamp when they counted from the last, no fewer stamps a day (`0107`, `10.9o`), and the same condition or none. Compared with the CURRENT terms, as the page draws it; the database compares each card with its own.
 */
export function soloMasFacil(terms: TermsRow, b: Borrador): boolean {
  const nuevo = terminosDelBorrador(b);
  if (nuevo === null) return false;
  const actual = terminosDe(terms);
  return (
    nuevo.premio.toLowerCase() === actual.premio.toLowerCase() &&
    nuevo.sellos <= actual.sellos &&
    ceroEsElMayor(nuevo.dias) >= ceroEsElMayor(actual.dias) &&
    (nuevo.dias === 0 || actual.desdePrimero || !nuevo.desdePrimero) &&
    ceroEsElMayor(nuevo.alDia) >= ceroEsElMayor(actual.alDia) &&
    (nuevo.condicion === null || (actual.condicion !== null && nuevo.condicion.toLowerCase() === actual.condicion.toLowerCase()))
  );
}

/** The line above *Guardar cambios*: its first words drawn bold, the rest plain, and on the soft green when it is easier. */
export interface LineaDelCambio {
  readonly fuerte: string;
  readonly resto: string | null;
  readonly masFacil: boolean;
}

/**
 * ⚠️ ONLY WHILE SOMEONE HOLDS HER CARD (`kitchen_card.cards` > 0) AND THE DRAFT CHANGES SOMETHING: what her change does
 * to those who already collect — *Los 12 vecinos que ya juntan sellos la tienen así desde hoy.* (with *Quien ya tenga 6
 * sellos o más gana su premio hoy.* when the stamps fall), else *… siguen con lo que empezaron hasta completarla: 8
 * sellos y una comida corrida. Lo nuevo es para las tarjetas nuevas.* With nobody holding it there is nothing to say.
 */
export function lineaDelCambio(card: KitchenCardRow | null | undefined, b: Borrador): LineaDelCambio | null {
  if (card === null || card === undefined || card.terms === null || card.cards <= 0) return null;
  if (!cambiaAlgo(card.terms, b)) return null;
  const L = ES.prepararTarjeta.cambio;
  if (soloMasFacil(card.terms, b)) {
    const ganan = (b.sellos as number) < card.terms.stamps ? L.ganan(b.sellos as number) : null;
    return { fuerte: L.desdeHoy(card.cards), resto: ganan, masFacil: true };
  }
  return { fuerte: L.siguen(card.cards), resto: L.hastaCompletarla(card.terms.stamps, enFrase(card.terms.reward)), masFacil: false };
}

/** The toast after *Guardar cambios*: *Guardado. Ya vale para quienes juntan sellos.* when it reached them, else today's. */
export function avisoAlGuardar(card: KitchenCardRow | null | undefined, b: Borrador): string {
  if (card !== null && card !== undefined && !card.open) return ES.prepararTarjeta.abierta;
  const linea = lineaDelCambio(card, b);
  return linea !== null && linea.masFacil ? ES.prepararTarjeta.guardadoYaVale : ES.prepararTarjeta.guardado;
}

/** Whether a save changes what her poster prints — the reward, the stamps or the condition (never the days, which it does not print). */
export function cambiaElCartel(terms: TermsRow | null, b: Borrador): boolean {
  if (terms === null) return false;
  const nuevo = terminosDelBorrador(b);
  if (nuevo === null) return false;
  const actual = terminosDe(terms);
  return nuevo.premio !== actual.premio || nuevo.sellos !== actual.sellos || nuevo.condicion !== actual.condicion;
}

/** The phone's key for *Cambiaste tu tarjeta: imprímelo otra vez* — per kitchen, kept until she opens her poster. */
export function claveDelCartel(kitchenId: string): string {
  return `cocina.cartel-otra-vez.${kitchenId}`;
}

/** Whether her poster's row asks her to print it again. */
export function cartelPorImprimir(store: DeviceStore | undefined, kitchenId: string): boolean {
  return readKey(store, claveDelCartel(kitchenId)) === '1';
}

/** After a save that changed what the poster prints: ask her to print it again. */
export function marcarCartel(store: DeviceStore | undefined, kitchenId: string): void {
  writeKey(store, claveDelCartel(kitchenId), '1');
}

/** She opened her poster: nothing more to ask. */
export function cartelVisto(store: DeviceStore | undefined, kitchenId: string): void {
  removeKey(store, claveDelCartel(kitchenId));
}

/** Her street and colonia, as the conditions name them — `null` when they are not whole. */
export function direccionCorta(address: { readonly street: string; readonly number: string; readonly colonia: string } | null): string | null {
  if (address === null) return null;
  const calle = `${address.street.trim()} ${address.number.trim()}`.trim();
  const colonia = address.colonia.trim();
  if (calle === '' || colonia === '') return null;
  return `${calle}, ${colonia}`;
}

// ---- dates, in the phone's zone (the kitchen's, in the pilot) ------------------------------

/** *18 de diciembre*. */
export function diaDe(at: Date): string {
  return ES.fechas.delMes(at.getDate(), ES.fechas.meses[at.getMonth()]);
}

/** `kept_until` (an instant) or `expires_on` (`YYYY-MM-DD`, the kitchen's day) as a day she reads. */
export function diaDeTexto(texto: string | null): string | null {
  if (texto === null) return null;
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  const at = soloDia === null ? new Date(texto) : new Date(Number(soloDia[1]), Number(soloDia[2]) - 1, Number(soloDia[3]));
  return Number.isNaN(at.getTime()) ? null : diaDe(at);
}

// ---- the card's state --------------------------------------------------------------------

/**
 * Whether her card is read at all: while Wera offers it (`0081`'s switch), or before what Wera offers is
 * read — a kept copy may be drawn meanwhile. With the switch off, nothing is asked.
 */
export function seLee(loQueUsa: LoQueUsa | undefined): boolean {
  return loQueUsa === undefined || loQueUsa.ofrecidos.includes('tarjeta');
}

/**
 * ⚠️ A COPY READ ON ANOTHER DAY (the review of `10.9e-ii`): her card's counts are kept on the phone, so *Hoy* opened
 * after midnight with no signal would say yesterday's *6 sellos hoy* and *Sellar* yesterday's names. Read on
 * another day — the phone's, the kitchen's in the pilot — today's stamps and lines are none until the next read.
 */
export function deHoy(card: KitchenCardRow | undefined, leidoEn: number | null, ahora: Date): KitchenCardRow | undefined {
  if (card === undefined || leidoEn === null) return card;
  const leido = new Date(leidoEn);
  const mismoDia = leido.getFullYear() === ahora.getFullYear() && leido.getMonth() === ahora.getMonth() && leido.getDate() === ahora.getDate();
  return mismoDia ? card : { ...card, stamps_today: 0, today: [] };
}

/** How recent a line must be for *Sellar* to say it in a toast — a line already there when it opened is not news. */
export const LINEA_NUEVA_MS = 2 * 60_000;

/** Closed, while those who started it may still finish it and claim (G12) — its tile and *Sellar* stay. */
export function tarjetaGuardada(card: KitchenCardRow | null | undefined, now: Date): boolean {
  if (card === null || card === undefined || card.terms === null || card.open || card.kept_until === null) return false;
  return new Date(card.kept_until).getTime() > now.getTime();
}

/** Whether the card's screen and *Sellar* have anything to stamp on: open, or closed within its 30 days. */
export function tarjetaViva(card: KitchenCardRow | null | undefined, now: Date): boolean {
  return card !== null && card !== undefined && card.terms !== null && (card.open || tarjetaGuardada(card, now));
}

/**
 * *Hoy*'s tile, once set up (the page's `cardTile`): *6 sellos hoy*, then the rewards to give with the
 * dot, else the cards going — or, closed, until when. `null` — the first-time state — until she set it up,
 * and for an answer not read yet.
 */
export function enVivoDe(card: KitchenCardRow | null | undefined, now: Date): { valor: string; detalle: string; porHacer: boolean } | null {
  if (!tarjetaViva(card, now) || card === null || card === undefined) return null;
  const valor = ES.tarjeta.mosaico.sellosHoy(card.stamps_today);
  if (card.rewards_to_give > 0) return { valor, detalle: ES.tarjeta.mosaico.premios(card.rewards_to_give), porHacer: true };
  if (!card.open) return { valor, detalle: ES.tarjeta.mosaico.cerrada(diaDeTexto(card.kept_until) ?? ''), porHacer: false };
  return { valor, detalle: ES.tarjeta.mosaico.activas(card.cards), porHacer: false };
}

/** The card's three counts (the page's `kpis`), each with its word in its number. */
export function cuentasDe(card: KitchenCardRow): readonly { readonly n: number; readonly que: string }[] {
  return [
    { n: card.cards, que: ES.tarjeta.kpi.tarjetas(card.cards) },
    { n: card.stamps_today, que: ES.tarjeta.kpi.sellos(card.stamps_today) },
    { n: card.rewards_to_give, que: ES.tarjeta.kpi.premios(card.rewards_to_give) },
  ];
}

/** ⚠️ G23: before *Eliminar esta cocina*, who holds her card — warned, never blocked; `null` with nobody. */
export function avisoAlEliminar(card: KitchenCardRow | null | undefined): string | null {
  if (card === null || card === undefined || (card.cards === 0 && card.rewards_to_give === 0)) return null;
  return ES.kitchenDeletion.tarjeta(card.cards, card.rewards_to_give);
}

// ---- Sellar's lines ----------------------------------------------------------------------

export interface LineaDeHoy {
  readonly clave: string;
  readonly quien: string;
  readonly que: string;
  readonly detalle: string;
  /** A reward claimed: the kitchen hands it over now (*entrégaselo*). */
  readonly entregar: boolean;
}

/** One of today's lines, as the page draws them: *Ana R. · sello 3 de 8*, *17:12*. */
export function lineaDe(row: TodayRow): LineaDeHoy {
  const at = new Date(row.at);
  const hora = Number.isNaN(at.getTime()) ? '' : clockOf(at);
  const quien = row.name ?? ES.sellar.alguien;
  let que: string;
  if (row.kind === 'cobro') que = ES.sellar.cobro(enFrase(row.reward ?? ''));
  else if (row.kind === 'gano') que = ES.sellar.gano;
  else if (row.given !== null && row.given > 1) que = ES.sellar.sellos(row.given, row.stamps ?? 0, row.of ?? 0);
  else que = ES.sellar.sello(row.stamps ?? 0, row.of ?? 0);
  const extra = row.kind === 'cobro' ? ES.sellar.entregaselo : row.via === 'entrega' ? ES.sellar.alEntregar : null;
  return {
    clave: `${row.kind}:${row.at}:${quien}`,
    quien,
    que,
    detalle: extra === null ? hora : `${hora} · ${extra}`,
    entregar: row.kind === 'cobro',
  };
}

/** *Cambia en 0:42* — `1:00` at the minute's first second. */
export function cambiaEn(ms: number): string {
  const s = segundosQueQuedan(ms);
  return s === 60 ? '1:00' : `0:${String(s).padStart(2, '0')}`;
}

// ---- a scan ------------------------------------------------------------------------------

/** What a scan or her typed digits gave: her code, the phone it names, and the reward she chose. */
export interface Escaneo {
  readonly code: string;
  readonly key: string | null;
  readonly premio: string | null;
  /** When it was read — the moment every call about it is checked at (`p_at`). */
  readonly en: Date;
}

/**
 * A QR the camera read: a neighbour's code (`WERA1:v:…`), with the reward her *Cobras: …* names. A
 * kitchen's own code, or anything not ours, is `null` — the camera says *Ese no es…* and reads on.
 */
export function escaneoDe(texto: string, en: Date): Escaneo | null {
  const leido = leerQR(texto);
  if (leido === null || leido.lado !== 'v') return null;
  return { code: leido.code, key: leido.key, premio: leido.premio ?? null, en };
}

/** Six digits she typed under the camera — no phone named, no reward: the kitchen picks. */
export function tecleadoDe(texto: string, en: Date): Escaneo | null {
  const code = digitosDe(texto);
  return code === null ? null : { code, key: null, premio: null, en };
}

/**
 * The scan's identity in the queue: the same code read twice — the camera fires on every frame, a
 * nervous double tap — is one send. ⚠️ A reward's names its reward: one stamp and one reward a minute.
 */
export function escaneoId(e: Escaneo): string {
  return `${e.key ?? 'tecleado'}:${e.code}:${e.premio ?? 'sello'}`;
}

/** How long after the scan the database's own clock still fits her code: a code lives its minute and the one before. */
export const RELOJ_DEL_SERVIDOR_MS = 60_000;

/**
 * ⚠️ `p_at` FOR A CALL WITH SIGNAL (the review of `10.9e-ii`): within a minute of the scan, NONE — the database's
 * clock checks her code, which then always fits (its minute or the one before), whatever this phone's clock
 * says; later, the scan's moment, by this phone's clock. From the queue it is always the scan's moment.
 */
export function momentoDeLaLlamada(e: Escaneo, ahora: Date): string | null {
  return ahora.getTime() - e.en.getTime() < RELOJ_DEL_SERVIDOR_MS ? null : e.en.toISOString();
}

/**
 * ⚠️ `10.9o`: HOW MANY STAMPS SHE MAY STILL BE GIVEN TODAY, in one give — her card's limit a day less what she has, 12 at
 * most, 12 with no limit, 0 when she has them all. The database checks the same and gives what fits (`0107`).
 */
export function sellosQueCaben(card: CardRow): number {
  const hoy = card.stamps_today ?? (card.stamped_today === true ? 1 : 0);
  const alDia = card.per_day === undefined ? 1 : card.per_day;
  return alDia === null ? SELLOS_POR_VEZ_MAX : Math.max(0, Math.min(SELLOS_POR_VEZ_MAX, alDia - hoy));
}

/** Whether her card takes several a day, so the counter asks how many (`10.9o`); with one a day it never does. */
export function variosAlDia(alDia: number | null | undefined): boolean {
  return alDia === null || (alDia !== undefined && alDia > 1);
}

/** How many a give with no signal may be: her kitchen's terms as this phone has them — the database gives what fits. */
export function sellosSinSenal(terms: TermsRow | null | undefined): number {
  if (terms === null || terms === undefined) return 1;
  return Math.min(SELLOS_POR_VEZ_MAX, terms.per_day ?? SELLOS_POR_VEZ_MAX);
}

/** The summary under her name: *5 de 8 · 2 premios*. */
export function resumenDe(card: CardRow): string | null {
  if (card.of === null || card.of === undefined || card.stamps === undefined) return null;
  return ES.escanearCliente.resumen(card.stamps, card.of, card.rewards?.length ?? 0);
}

/** The rewards to pick from, newest first as the database sends them: what, and *Ganado el 5 de noviembre*. */
export function premiosDe(card: CardRow): readonly { readonly id: string; readonly que: string; readonly cuando: string }[] {
  return (card.rewards ?? []).map((r: RewardRow) => ({ id: r.id, que: r.reward, cuando: ES.escanearCliente.ganadoEl(diaDeTexto(r.won_at) ?? '') }));
}

/** How an answer is drawn: green for what was given, plain for what changed nothing, red for what failed. */
export type Tono = 'bien' | 'nada' | 'mal';

/** What an answer of `give_stamp`, `give_reward` or `card_of_code` says — `null` for `suya`, which is the card itself. */
export function resultadoDe(card: CardRow): { readonly texto: string; readonly tono: Tono } | null {
  const nombre = card.name ?? ES.sellar.alguien;
  const R = ES.escanearCliente.resultado;
  switch (card.result) {
    case 'suya':
      return null;
    case 'primer':
      return { texto: R.primer(nombre, card.given ?? 1, card.stamps ?? 1, card.of ?? 0), tono: 'bien' };
    case 'sello':
      return { texto: R.sello(nombre, card.given ?? 1, card.stamps ?? 0, card.of ?? 0), tono: 'bien' };
    case 'gano': {
      // The reward just won is the newest; the card is back to zero (G17) — or, with several at once, on the next one.
      const texto = R.gano(nombre, enFrase(card.rewards?.[0]?.reward ?? card.reward ?? ''), card.won ?? 1);
      const sigue = (card.stamps ?? 0) > 0 ? R.enLaNueva(card.stamps ?? 0, card.of ?? 0) : '';
      return { texto: `${texto}${sigue}`, tono: 'bien' };
    }
    case 'ya_hoy':
      return { texto: R.yaHoy(nombre, Math.max(1, card.stamps_today ?? 1)), tono: 'nada' };
    case 'cobrado':
      return { texto: R.cobrado(nombre, enFrase(card.claimed ?? '')), tono: 'bien' };
    case 'ya_cobrado':
      return { texto: R.yaCobrado(nombre, enFrase(card.claimed ?? '')), tono: 'nada' };
    case 'ya_usado':
      return { texto: R.yaUsado, tono: 'nada' };
    case 'cerrada':
      return { texto: R.cerrada, tono: 'mal' };
    case 'propia':
      return { texto: R.propia, tono: 'mal' };
    case 'no_valido':
      return { texto: R.noValido, tono: 'mal' };
    case 'repite':
      return { texto: R.repite, tono: 'mal' };
  }
}

/**
 * ⚠️ `11.8-ii`: the place on her card of the stamp this answer GAVE — her first, her `stamps`th, or the last of a card
 * that won (its count back to zero, G17) — or `null` when it gave none. *El sello cae* lands it on *Escanear a tu
 * cliente*, turned as that place is on her card in Wera.
 */
export function selloDado(card: CardRow): number | null {
  if (card.result === 'primer' && (card.given ?? 1) === 1) return 0;
  if (card.result === 'sello' || card.result === 'primer') return Math.max(0, (card.stamps ?? 1) - 1);
  if (card.result === 'gano') return Math.max(0, (card.of ?? 1) - 1);
  return null;
}

/** Whether an answer gave what the scan was for — a stamp, or a reward. */
export function dio(card: CardRow): boolean {
  return card.result === 'primer' || card.result === 'sello' || card.result === 'gano' || card.result === 'cobrado' || card.result === 'ya_cobrado';
}

/** Whether, after this answer, she still has a card to show — her name, her count, her rewards. */
export function conTarjeta(card: CardRow): boolean {
  return card.result !== 'no_valido' && card.result !== 'repite' && card.result !== 'propia';
}

/** A refusal in words (`0085`'s codes). `22023` reads by what was sent: the terms, or a code. */
export function tarjetaErrorMessage(thrown: unknown, sobre: 'terminos' | 'codigo' = 'codigo'): string {
  const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
  const message = typeof thrown === 'object' && thrown !== null ? (thrown as { message?: unknown }).message : undefined;
  if (code === NO_SE_OFRECE) return ES.tarjetaErrores.noDisponible;
  if (code === DEMASIADOS_INTENTOS) return ES.tarjetaErrores.demasiados;
  if (code === NO_ES_SU_PREMIO) return ES.tarjetaErrores.noEsSuPremio;
  if (code === FUERA_DE_RANGO) {
    if (sobre === 'terminos') return ES.tarjetaErrores.terminos;
    return typeof message === 'string' && /7 days/.test(message) ? ES.tarjetaErrores.viejo : ES.tarjetaErrores.codigo;
  }
  if (code === NO_ES_DUENA && typeof message === 'string' && /only the kitchen's owner/.test(message)) return ES.tarjetaErrores.soloLaDuena;
  return apiErrorMessage(thrown);
}
