import type { NombreIcono } from '@/marca/glifos';
import type { Href } from 'expo-router';

import { apiErrorMessage } from '@/api/errors';
import { seOfrece } from '@/api/menu';
import { NECESITA, NO_SE_OFRECE, SERVICIOS, enUso, type Estado, type LoQueUsa, type Servicio } from '@/api/servicios';
import { ES } from '@/strings';

// ============================================================================
// HER CHOICES — WHAT SHE IS OFFERED, WHAT EACH TAP SENDS, WHAT EACH ROW SAYS, PURE.
// Plan task `10.9a-ii`, on `10.9a-i`'s functions (`@/api/servicios`, `0081`). The owner's
// rulings of 2026-11-16 and 17 (the family-shell page, round 7; G32, G33, G44, G45):
//   - THE FIRST RUN'S THIRD STEP, *¿Qué más quieres usar?* — her need first and the feature
//     under it, nothing pre-checked; *Seguir* sends `on` for what she picked and `off` for the
//     rest she was shown, in ONE call (`eleccionesDe`); *Decidir después* sends nothing;
//   - *MI COCINA › LO QUE USAS* — each feature offered with its state (`filasDe`); off, a tap
//     opens what it is and *Activar*; *Tu menú · Próximamente* with *Me interesa* (`menuDe`);
//   - *CUÉNTANOS CÓMO NECESITAS TU MENÚ* at the foot of *Hoy* (`cuentanosEnHoy`).
//
// ⚠️⚠️ TWO GATES DECIDE WHAT SHE IS OFFERED, AND THIS FILE HOLDS THE SECOND. The first is
// Wera's switch for everyone (`available`, the database's). The second is THIS BUILD:
// `PANTALLA_DE` names the screen of each feature built into it, and a feature with none is
// offered nowhere (`elegibles`), even with its switch on — so a phone still on an older
// update never offers a feature whose screens it does not carry (each feature ships over
// the air, and a phone takes an update a launch late). ⚠️ THE CARD SINCE `10.9e-ii` (`/tarjeta`,
// its setup `/preparar-tarjeta`); HER NUMBERS SINCE `10.9f` (`/numeros`, no setup); PROMOTIONS SINCE
// `10.9g-ii` (`/promociones`, no setup: her first is made from its own screen).
//
// ⚠️ THE FIRST RUN'S STEP COUNT IS THE BUILD'S (`pasos`): *Paso 1 de N* is drawn before her
// kitchen exists, and the database answers what is offered only to a kitchen's member. So
// the count is 3 when this build carries a feature to pick, else 2 — ⚠️ 3 SINCE `10.9e-ii` (the
// card). While Wera's switch is still off for everyone, the count says 3 and the third step goes
// straight on (`elegibles` empty) — the card's switch goes on with Itacate's half (`10.9e-iii`),
// and until then only his test builds carry this one.
//
// ⚠️ PER KITCHEN, NEVER PER PHONE — her choices, *Me interesa* and whether she told us about
// the menu are the database's; only *Cuéntanos* closed with its ✕ is this phone's
// (`@/lib/puerta`), as *Tu página* closed is. `test/loQueUsas.test.ts` pins every rule.
// ============================================================================

/**
 * ⚠️ THE FEATURES BUILT INTO THIS BUILD, AND THE ONE SCREEN EACH OPENS — its tile on *Hoy* and
 * its row in *Lo que usas* (the shell's rule: a service never lives in two places). The card's
 * since `10.9e-ii`; her numbers' since `10.9f`; promotions' since `10.9g-ii`. Never the menu, which
 * is *Próximamente* until its own session.
 */
export const PANTALLA_DE: Pantallas = { tarjeta: '/tarjeta', promociones: '/promociones', numeros: '/numeros', pedidos: '/pedidos', caja: '/caja', insumos: '/insumos', mesas: '/mesas', comandas: '/comandas', domicilio: '/domicilio' };

/** A feature's setup, opened by *Activar* before *Listo*: the card's (`10.9e-ii`), and what she charges to deliver (card 213). */
export const PREPARAR: Pantallas = { tarjeta: '/preparar-tarjeta', domicilio: '/domicilio' };

/**
 * ⚠️ A FEATURE WITH NO DAY OF ITS OWN: said once in *Mi cocina* and used inside her orders. It has no tile on *Hoy*, no
 * row in the wide window's menu and no *Así funciona*.
 */
export type SinMosaico = 'domicilio';
export type ConMosaico = Exclude<Elegible, SinMosaico>;
export const conMosaico = (s: Servicio): s is ConMosaico => s !== 'menu' && s !== 'domicilio';

/**
 * Each feature's picture — its row in *Lo que usas*, its *Activar*, *Cuéntanos*' line, its tile on *Hoy*
 * and its line there (`10.9a-iii`). `test/loQueUsas.test.ts` holds each to the icon set's glyph map: a name not in
 * it is a blank square.
 */
export const ICONO_DE: Readonly<Record<Servicio, NombreIcono>> = {
  tarjeta: 'stamper',
  promociones: 'creation',
  numeros: 'chart-bar',
  menu: 'book-open-variant',
  pedidos: 'view-list',
  caja: 'cash-multiple',
  insumos: 'shopping-outline',
  mesas: 'view-grid-outline',
  comandas: 'fire',
  domicilio: 'truck-delivery-outline',
};

/** ⚠️ They came after her dishes (cards 137, 156, 203, 197 and 210), so they stand under them, in the menu and on *Hoy*: what was there keeps its place. */
export const TRAS_SUS_PLATILLOS: readonly Servicio[] = ['pedidos', 'caja', 'insumos', 'mesas', 'comandas'];

/**
 * ⚠️ `10.9a-iii`: *ASÍ FUNCIONA*'S THREE PICTURES PER FEATURE (the family-shell page's `STRIP`) — the
 * strip each feature's own screen draws the first time she opens it (`@/ui/AsiFunciona`). Its words
 * are `ES.asiFunciona.pasos`, in the same order. Held to the glyph map with `ICONO_DE`.
 */
export const PASOS_DE: Readonly<Record<ConAsiFunciona, readonly [IconoDeServicio, IconoDeServicio, IconoDeServicio]>> = {
  tarjeta: ['gift-outline', 'qrcode', 'stamper'],
  promociones: ['creation', 'storefront-outline', 'tag-outline'],
  numeros: ['ticket-outline', 'chart-bar', 'account-group-outline'],
  pedidos: ['silverware-fork-knife', 'view-list', 'check-circle-outline'],
  caja: ['door-open', 'cash', 'check-circle-outline'],
  insumos: ['view-list', 'check-circle-outline', 'share-variant-outline'],
  mesas: ['account-group-outline', 'silverware-fork-knife', 'cash'],
  comandas: ['view-list', 'fire', 'check-circle-outline'],
  menu: ['pencil-outline', 'silverware-fork-knife', 'check-circle-outline'],
  equipo: ['account-plus-outline', 'account-group-outline', 'lock-outline'],
  compras: ['cash', 'view-list', 'chart-bar'],
  ventas: ['cash', 'chart-bar', 'calendar-blank-outline'],
};

type IconoDeServicio = NombreIcono;

/** A feature she can pick: every one but the menu, which is *Próximamente* until its own session. */
export type Elegible = Exclude<Servicio, 'menu'>;

/** What has an *Así funciona*: every feature, and four rooms that start empty and are no feature of *Lo que usas*. */
export type ConAsiFunciona = Exclude<Servicio, 'domicilio'> | 'equipo' | 'ventas' | 'compras';

/** A screen per feature built here. */
export type Pantallas = Readonly<Partial<Record<Elegible, Href>>>;

const esElegible = (s: Servicio): s is Elegible => s !== 'menu';

/** The features this build carries, in the fixed order. */
export function construidos(pantallas: Pantallas = PANTALLA_DE): Elegible[] {
  return SERVICIOS.filter(esElegible).filter((s) => pantallas[s] !== undefined);
}

/** What she may pick or turn on: offered by Wera now AND built here, in the fixed order. */
export function elegibles(loQueUsa: LoQueUsa, hechos: readonly Elegible[] = construidos()): Elegible[] {
  const usa = enUso(loQueUsa);
  return loQueUsa.ofrecidos.filter(esElegible).filter((s) => hechos.includes(s) && (NECESITA[s] === undefined || usa.includes(NECESITA[s])));
}

/** How many steps the first run has — known before her kitchen exists, so from the build alone. */
export function pasos(hechos: readonly Elegible[] = construidos()): 2 | 3 {
  return hechos.length > 0 ? 3 : 2;
}

/** The first run's *Paso n de N*. */
export function pasoDe(n: number, hechos: readonly Elegible[] = construidos()): string {
  return ES.registro.paso(n, pasos(hechos));
}

/**
 * *Seguir*: `on` for each she picked, `off` for the rest she was shown — one call, so the
 * database never holds half her answer. A pick of something no longer shown is dropped.
 */
export function eleccionesDe(mostrados: readonly Elegible[], elegidos: ReadonlySet<Elegible>): Partial<Record<Servicio, Estado>> {
  const elecciones: Partial<Record<Servicio, Estado>> = {};
  for (const s of mostrados) elecciones[s] = elegidos.has(s) ? 'on' : 'off';
  return elecciones;
}

/** Whether the third step shows *Tu menú a la mano · Próximamente* — greyed, never picked. */
export function menuEnLaEleccion(loQueUsa: LoQueUsa): boolean {
  return loQueUsa.proximamente && !seOfrece(loQueUsa);
}

/** One row of *Lo que usas*: a feature offered, and whether she uses it. */
export interface FilaDeServicio {
  readonly servicio: Elegible;
  readonly usa: boolean;
  /** Its screen while she uses it; `null` opens *Activar*. */
  readonly abre: Href | null;
}

/** *Lo que usas*' features, in the fixed order. `interesada` reads as not used. */
export function filasDe(loQueUsa: LoQueUsa, pantallas: Pantallas = PANTALLA_DE): FilaDeServicio[] {
  return elegibles(loQueUsa, construidos(pantallas)).map((servicio) => {
    const usa = loQueUsa.elecciones[servicio]?.estado === 'on';
    return { servicio, usa, abre: usa ? (pantallas[servicio] ?? null) : null };
  });
}

// ----------------------------------------------------------------------------
// `10.9a-iii`: *Hoy*'s tiles — one per feature she uses
// ----------------------------------------------------------------------------

/**
 * What a feature's own row says on its tile once it is set up — *6 sellos hoy*, *2 premios por
 * entregar* — and whether something waits for her (the dot: urgency is a dot, never a tile moving).
 */
export interface EnVivo {
  readonly valor: string;
  readonly detalle: string;
  readonly porHacer: boolean;
  /** ⚠️ `10.9e-ii`: a button of its own on the tile — the card's *Sellar* (the page's `tsell`). */
  readonly accion?: { readonly etiqueta: string; readonly abre: Href; readonly icono?: NombreIcono };
}

/** One tile on *Hoy*: its feature, the one screen it opens, and its live words — `null` while not set up. */
export interface Mosaico<S extends Servicio = ConMosaico> {
  readonly servicio: S;
  readonly abre: Href;
  readonly vivo: EnVivo | null;
}

/**
 * ⚠️ *HOY*'S TILES (his arrangement A, ruled 2026-11-16): one per feature she uses (`enUso`) that this
 * build carries (`PANTALLA_DE`), in the fixed order — card, promotions, numbers — each opening the
 * feature's one screen. A feature she picked and has not set up is drawn in its first-time state
 * (*Prepara tu tarjeta*, dashed) until its row hands `vivos` its words. Unread, none: a tile is never
 * drawn and then taken away. ⚠️ `10.9e-ii`: `ademas` — a feature she turned off that still has work on
 * this phone: the card closed, while those who started it may finish it for 30 days (G12) — its tile and
 * *Sellar* stay, in their place in the order.
 */
export function mosaicosDe(
  loQueUsa: LoQueUsa | undefined,
  vivos: Readonly<Partial<Record<Elegible, EnVivo>>> = {},
  pantallas: Pantallas = PANTALLA_DE,
  ademas: readonly Elegible[] = [],
): Mosaico[] {
  if (loQueUsa === undefined) return [];
  const usados = enUso(loQueUsa);
  return SERVICIOS.filter(conMosaico)
    .filter((servicio) => usados.includes(servicio) || ademas.includes(servicio))
    .flatMap((servicio) => {
      const abre = pantallas[servicio];
      return abre === undefined ? [] : [{ servicio, abre, vivo: vivos[servicio] ?? null }];
    });
}

/** *Tu menú · Próximamente* in *Lo que usas*: drawn while every *Próximamente* may show; *Anotado* once she said *Me interesa*. */
export function menuDe(loQueUsa: LoQueUsa): { readonly anotado: boolean } | null {
  // ⚠️ Card 75: offered now, it is no longer *Próximamente* — it lives in *Tu página* (`/menu`).
  if (!loQueUsa.proximamente || seOfrece(loQueUsa)) return null;
  return { anotado: loQueUsa.elecciones.menu?.estado === 'interesada' };
}

/** Whether *Lo que usas* has anything to draw. */
export function hayLoQueUsas(loQueUsa: LoQueUsa, pantallas: Pantallas = PANTALLA_DE): boolean {
  return filasDe(loQueUsa, pantallas).length > 0 || menuDe(loQueUsa) !== null;
}

/** What a row says under the feature's name: *En tu Hoy*, or *No la usas* in its gender. */
export function detalleDe(fila: FilaDeServicio): string {
  if (!fila.usa) return ES.loQueUsas.noUsas[fila.servicio];
  return conMosaico(fila.servicio) ? ES.loQueUsas.enTuHoy : ES.loQueUsas.sinMosaico[fila.servicio as SinMosaico];
}

/**
 * *Cuéntanos cómo necesitas tu menú* at the foot of *Hoy*: while every *Próximamente* may show,
 * until her kitchen told us once (the database counts it) or she closed it on this phone.
 * Unread, it waits — never drawn and then taken away.
 */
export function cuentanosEnHoy(loQueUsa: LoQueUsa | undefined, cerrado: boolean): boolean {
  return loQueUsa !== undefined && loQueUsa.proximamente && !seOfrece(loQueUsa) && loQueUsa.pedidosDeMenu === 0 && !cerrado;
}

/** What she typed under *Cuéntanos*, checked as the database checks it — `null` when it may go. */
export function revisarMenu(texto: string): string | null {
  return texto.trim().length === 0 ? ES.cuentanos.vacio : null;
}

/** A refused or failed choice, in words: `TD024`, the feature switched off meanwhile, said so. */
export function servicioErrorMessage(thrown: unknown): string {
  const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
  return code === NO_SE_OFRECE ? ES.loQueUsas.noDisponible : apiErrorMessage(thrown);
}
