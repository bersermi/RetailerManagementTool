// ============================================================================
// EVERY ROUND TRIP THIS APP MAKES TO THE DATABASE. Plan tasks `10.5-iii-b` (her
// way out: what goes with her account, the deletion, Apple), `10.5-iv-a-i` (the
// door, and the kitchens' photos), `10.5-iv-a-ii` (the trades' names) and
// `10.5b-iii-a` (her reservations: reserving, cancelling, *Ya lo tengo*, her yes and
// her standing), `10.5b-iii-b` (her stars about the kitchen), `10.9d-ii` (the kitchens
// she follows, and *Seguir* with its bell — `0084`, claimed by `10.9d-i`) and `10.9e-iii`
// (her loyalty cards: her phone's key, her cards, a scan, a claim — `0085`, claimed by `10.9e-i`) and `10.5c-iii`
// (her phone's messages: its token, the kinds and her switches, a tap, her answer to offers — `0092`, `0093`).
//
// ⚠️ THE IMPURE HALF OF `src/api/` (ADR-035 §2.11), as Wera's and Wera Cocina's
// (`app/src/api/calls.ts`, `cocina/src/api/calls.ts`): the only module here that
// imports the live client besides the provider, so no node suite can load it;
// every name it sends is a constant from the pure modules beside it
// (`@/api/account`, `@/api/cocinas`, `@/api/fotos`), which the suite and the
// contract checks read. Screens reach these through `@/api/hooks`.
// ============================================================================

import type { FunctionRegion } from '@supabase/supabase-js';

import {
  APPLE_REVOKE,
  APPLE_REVOKE_REGION,
  APPLE_REVOKE_TIMEOUT_MS,
  DELETE_MY_ACCOUNT,
  OWNERS_TABLE,
  OWNER_ACTIVE_COLUMN,
  OWNER_COLUMNS,
  OWNER_ROLE,
  OWNER_ROLE_COLUMN,
  PENDING_COLUMNS,
  PENDING_NULL_COLUMNS,
  PENDING_OWNER_COLUMN,
  PENDING_TABLE,
  PENDING_UNTIL_COLUMN,
  deletedFrom,
  revokeBody,
  type DeleteArgs,
  type Deleted,
  type OwnerRow,
} from '@/api/account';
import {
  CANCEL_MY_RESERVATION,
  CONFIRM_MY_PICKUP,
  GIVE_MY_YES,
  MY_RESERVATIONS,
  MY_STANDING,
  RATE_KITCHEN,
  RESERVE_PLATE,
  calificadoFrom,
  posicionFrom,
  rateArgs,
  reservadoFrom,
  reservationIdArgs,
  reserveArgs,
  type Calificacion,
  type ConfirmArgs,
  type Eleccion,
  type Posicion,
  type ReserveArgs,
} from '@/api/apartados';
import { MY_CHOICES, OFFER_CHOICES, RESERVE_CHOOSING, conLoElegido, offerChoicesArgs, seEligeFrom, type ChoiceArgs, type SeElige } from '@/api/guisados';
import {
  COUNT_CAMPAIGN_TAP,
  COUNT_NOTIFICATION_TAP,
  MY_CONSENT,
  MY_NOTIFICATION_KINDS,
  REGISTER_PUSH_TOKEN,
  RETIRE_PUSH_TOKEN,
  SET_MY_CONSENT,
  SET_NOTIFICATION_SWITCH,
  answerArgs,
  campaignTapArgs,
  consentArgs,
  consentFrom,
  kindsArgs,
  kindsFrom,
  retireArgs,
  switchArgs,
  tapArgs,
  type Aviso,
  type Consentimiento,
  type RegisterArgs,
} from '@/api/push';
import { KITCHEN_GIROS, ON_OFFER_NOW, girosFrom, kitchensFrom, type Giro, type Kitchen } from '@/api/cocinas';
import { photoHeaders, photoUrl, type PhotoSize } from '@/api/fotos';
import {
  MY_FOLLOWS,
  SET_MY_FOLLOW,
  followArgs,
  siguiendoFrom,
  switchesFrom,
  type Cambio,
  type Siguiendo,
  type Switches,
} from '@/api/siguiendo';
import { MENU_OF, menuFrom, menuOfArgs, type Menu } from '@/api/menu';
import { DISHES_OF, dishesFrom, dishesOfArgs, type MenuDePlatillos } from '@/api/platillos';
import {
  CLAIM_WITH_CODE,
  MY_CARDS,
  REGISTER_MY_KEY,
  STAMP_WITH_CODE,
  claimWithCodeArgs,
  keyFrom,
  myCardsFrom,
  scanFrom,
  stampWithCodeArgs,
  type KeyRow,
  type MyCardRow,
  type ScanRow,
} from '@/api/tarjeta';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from '@/lib/supabase';

/**
 * ⚠️ `10.5-iv-a-i`: THE ONE DOOR (`0078`) — every kitchen a neighbour may see, with
 * what it offers and the point to draw. No arguments: for the pilot it takes no
 * area, so nothing of where she is is sent (the owner's ruling of 2026-11-04,
 * night). A kitchen it cannot read is dropped by `kitchensFrom`, never the list.
 */
export async function onOfferNow(): Promise<Kitchen[]> {
  const { data, error } = await supabase.rpc(ON_OFFER_NOW);
  if (error) throw error;
  return kitchensFrom(data);
}

/** Card 75: one kitchen's menu (`0111`), asked as its page opens — `null` when it has none. */
export async function menuOf(kitchenId: string): Promise<Menu | null> {
  const { data, error } = await supabase.rpc(MENU_OF, menuOfArgs(kitchenId));
  if (error) throw error;
  const menu = menuFrom(data);
  if (menu === undefined) throw new TypeError(`${MENU_OF}: an answer this build cannot read`);
  return menu;
}

/** Card 132: one kitchen's dishes (`0113`), asked as its page opens — empty when it has none. */
export async function dishesOf(kitchenId: string): Promise<MenuDePlatillos> {
  const { data, error } = await supabase.rpc(DISHES_OF, dishesOfArgs(kitchenId));
  if (error) throw error;
  const menu = dishesFrom(data);
  if (menu === undefined) throw new TypeError(`${DISHES_OF}: an answer this build cannot read`);
  return menu;
}

/**
 * ⚠️ `10.5-iv-a-ii`: the kitchens' trades, in their order (`kitchen_giros()`, `0072`)
 * — Wera Cocina's `kitchenGiros`. Only their names, for her page's line under her
 * name: the catalogue, read by anyone signed in, never a business's rows.
 */
export async function kitchenGiros(): Promise<Giro[]> {
  const { data, error } = await supabase.rpc(KITCHEN_GIROS);
  if (error) throw error;
  return girosFrom(data);
}

/**
 * Where one of a kitchen's pictures is, and the headers that open it — HER OWN
 * token, so the bucket's walls decide (`0076`: anyone signed in, while the kitchen
 * exists) — Wera Cocina's `photoRequest`. ⚠️ The token is handed in, from
 * `useAuth()`'s session: `supabase.auth` has exactly one caller
 * (`test/data-layer.test.ts`).
 */
export function photoRequest(
  path: string,
  size: PhotoSize,
  token: string,
): { readonly uri: string; readonly headers: Record<string, string> } {
  return { uri: photoUrl(SUPABASE_URL, path, size), headers: photoHeaders(token, SUPABASE_PUBLISHABLE_KEY) };
}

/**
 * Every active owner of every business she belongs to — what `businessesThatGo`
 * reads to say which businesses go with her account. A neighbour belongs to
 * none: `[]`, an answer and not a failure. ⚠️ Not filtered by kind: her shop in
 * Wera goes too, as her kitchen in Wera Cocina does.
 */
export async function accountOwners(): Promise<OwnerRow[]> {
  const { data, error } = await supabase
    .from(OWNERS_TABLE)
    .select(OWNER_COLUMNS)
    .eq(OWNER_ROLE_COLUMN, OWNER_ROLE)
    .eq(OWNER_ACTIVE_COLUMN, true);
  if (error) throw error;
  return (data ?? []) as unknown as OwnerRow[];
}

/** Deletes her account (`0073`). ⚠️ The arguments arrive built by `deleteArgs`: a name for each business. */
export async function deleteMyAccount(args: DeleteArgs): Promise<Deleted> {
  const { data, error } = await supabase.rpc(DELETE_MY_ACCOUNT, args);
  if (error) throw error;
  return deletedFrom(data);
}

/**
 * ⚠️ `10.5b-iv-c`: IS A PLATE STILL TO HAND OVER AT ANY OF THESE BUSINESSES — asked before
 * Apple is told about her deletion; Wera Cocina's `plateStillPending`, copied.
 */
export async function plateStillPending(businessIds: readonly string[], now: Date): Promise<boolean> {
  if (businessIds.length === 0) return false;
  let query = supabase.from(PENDING_TABLE).select(PENDING_COLUMNS).in(PENDING_OWNER_COLUMN, [...businessIds]);
  for (const column of PENDING_NULL_COLUMNS.split(',')) query = query.is(column, null);
  const { data, error } = await query.gt(PENDING_UNTIL_COLUMN, now.toISOString()).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

/**
 * Tells Apple she is leaving (Wera's `5R-k`). ⚠️ THE ONLY CALL HERE THAT IS NOT
 * TO POSTGRES: the Edge Function `@/api/account` names, with her own session,
 * told the code is Itacate's (`revokeBody`). It throws like every wrapper here,
 * and its one caller catches: a deletion is never refused because Apple, or the
 * function, could not be reached.
 */
export async function revokeApple(code: string): Promise<void> {
  const { error } = await supabase.functions.invoke(APPLE_REVOKE, {
    body: revokeBody(code),
    region: APPLE_REVOKE_REGION as FunctionRegion,
    timeout: APPLE_REVOKE_TIMEOUT_MS,
  });
  if (error) throw error;
}

/**
 * ⚠️ `10.5b-iii-a`: ONE PLATE, AT HER HOUR, BY HER METHOD (`0079`'s `reserve_plate`,
 * `0080`'s refusals). The id is the phone's: a retry of the same choice answers the
 * reservation already made, never a second one.
 */
export async function reservePlate(eleccion: Eleccion): Promise<{ readonly id: string; readonly codigo: string }> {
  const { guisado = null } = eleccion;
  if (guisado !== null) {
    const args: ReserveArgs & ChoiceArgs = { ...reserveArgs(eleccion), p_choice_id: guisado };
    const { data, error } = await supabase.rpc(RESERVE_CHOOSING, args);
    if (error) throw error;
    return reservadoFrom(data);
  }
  const { data, error } = await supabase.rpc(RESERVE_PLATE, reserveArgs(eleccion));
  if (error) throw error;
  return reservadoFrom(data);
}

/**
 * Hers: every reservation still to collect and her last 30 days (`0079`, `0080`) — the answer AS
 * IT CAME, since `10.9j-ii-a`: what is still to collect is kept on her phone as the database sent
 * it (`@/lib/boletos`), and read by `apartadosFrom` like a live answer. `@/api/hooks`' `useApartados`
 * does both.
 */
export async function myReservationRows(): Promise<unknown> {
  const { data, error } = await supabase.rpc(MY_RESERVATIONS);
  if (error) throw error;
  if (!Array.isArray(data) || data.length === 0) return data;
  // Card 133: ⚠️ after them, so one just made is never said to choose at pickup. Refused by the database — one without the
  // function yet — her tickets are as always; with no signal the whole read fails and the phone keeps the one it had.
  const elegidos = await supabase.rpc(MY_CHOICES);
  if (elegidos.error && !elegidos.error.code) throw elegidos.error;
  return conLoElegido(data, elegidos.data);
}

/** Card 133: what one offer asks her to choose, and how many are left of each (`0115`). */
export async function offerChoices(ofertaId: string): Promise<SeElige[]> {
  const { data, error } = await supabase.rpc(OFFER_CHOICES, offerChoicesArgs(ofertaId));
  if (error) throw error;
  return seEligeFrom(data);
}

/** Gives her plate back — the state it left, `cancelado` or `no_va` (`0079`). */
export async function cancelMyReservation(id: string): Promise<string> {
  const { data, error } = await supabase.rpc(CANCEL_MY_RESERVATION, reservationIdArgs(id));
  if (error) throw error;
  return typeof data === 'string' ? data : '';
}

/** *Ya lo tengo* (`0079`) — since `0088` with her minute, sent from her queue (`@/lib/cola`). */
export async function confirmMyPickup(args: ConfirmArgs): Promise<string> {
  const { data, error } = await supabase.rpc(CONFIRM_MY_PICKUP, args);
  if (error) throw error;
  return typeof data === 'string' ? data : '';
}

/** Her express yes, once (`0080`); a second call answers the first moment. */
export async function giveMyYes(): Promise<void> {
  const { error } = await supabase.rpc(GIVE_MY_YES);
  if (error) throw error;
}

/** Her own standing (`0080`): her yes, her score, each label's count, how many she may hold. */
export async function myStanding(): Promise<Posicion> {
  const { data, error } = await supabase.rpc(MY_STANDING);
  if (error) throw error;
  return posicionFrom(data);
}

/**
 * Her stars about the kitchen of a plate she collected (`0080`), with the tags of their
 * band and a note only Wera reads. Each call sets all three.
 */
export async function rateKitchen(id: string, calificacion: Calificacion): Promise<{ readonly estrellas: number }> {
  const { data, error } = await supabase.rpc(RATE_KITCHEN, rateArgs(id, calificacion));
  if (error) throw error;
  return calificadoFrom(data);
}

/**
 * ⚠️ `10.9d-ii`: THE KITCHENS SHE FOLLOWS OR RINGS (`my_follows`, `0084`) — every one, not only those
 * the door sends today — and those that left in 30 days. Hers alone, keyed on her login in the database.
 * ⚠️ An answer it cannot read at all is an error, never *none followed*: *Mis cocinas* must not say
 * she follows nothing when it could not read.
 */
export async function myFollows(): Promise<Siguiendo> {
  const { data, error } = await supabase.rpc(MY_FOLLOWS);
  if (error) throw error;
  const siguiendo = siguiendoFrom(data);
  if (siguiendo === null) throw new TypeError(`${MY_FOLLOWS}: an answer this build cannot read`);
  return siguiendo;
}

/**
 * ⚠️ `10.9d-ii`: *Seguir* and the bell on one kitchen (`set_my_follow`, `0084`) — either switch, or both;
 * it answers both as the database now holds them. `TD026`: not a kitchen in Itacate.
 */
export async function setMyFollow(kitchenId: string, cambio: Cambio): Promise<Switches> {
  const { data, error } = await supabase.rpc(SET_MY_FOLLOW, followArgs(kitchenId, cambio));
  if (error) throw error;
  const switches = switchesFrom(data);
  if (switches === null) throw new TypeError(`${SET_MY_FOLLOW}: an answer this build cannot read`);
  return switches;
}

/**
 * ⚠️ `10.9e-iii`: *MI CÓDIGO* ON THIS PHONE (`register_my_key`, `0085`) — a new secret, handed once; her
 * phone works her six digits out of it every minute from then on. Asked once per login (`@/lib/llave`):
 * her fourth phone drops her oldest.
 */
export async function registerMyKey(): Promise<KeyRow> {
  const { data, error } = await supabase.rpc(REGISTER_MY_KEY);
  if (error) throw error;
  const row = keyFrom(data);
  if (row === null) throw new TypeError(`${REGISTER_MY_KEY}: an answer this build cannot read`);
  return row;
}

/**
 * ⚠️ `10.9e-iii`: HER LOYALTY CARDS (`my_cards`, `0085`) — every kitchen where she has stamps going or a
 * reward to claim. An answer it cannot read is an error, never *no cards*.
 */
export async function myCards(): Promise<MyCardRow[]> {
  const { data, error } = await supabase.rpc(MY_CARDS);
  if (error) throw error;
  const cards = myCardsFrom(data);
  if (cards === null) throw new TypeError(`${MY_CARDS}: an answer this build cannot read`);
  return cards;
}

/**
 * ⚠️ `10.9e-iii`: *ESCANEAR* — the kitchen's code, scanned or typed (`stamp_with_code`, `0085`). ⚠️ A POST,
 * never a GET: a code is never checked in a read-only call (`25006`). ANSWERED, not refused: a code that
 * fits nothing is `no_valido`, and the database keeps the miss.
 */
export async function stampWithCode(code: string, kitchenId: string | null, key: string | null): Promise<ScanRow> {
  const { data, error } = await supabase.rpc(STAMP_WITH_CODE, stampWithCodeArgs(code, kitchenId, key));
  if (error) throw error;
  const scan = scanFrom(data);
  if (scan === null) throw new TypeError(`${STAMP_WITH_CODE}: an answer this build cannot read`);
  return scan;
}

/** ⚠️ `10.9e-iii`: one of her rewards — the one she chose — claimed with the kitchen's code (`claim_with_code`, `0085`). */
export async function claimWithCode(rewardId: string, code: string, key: string | null): Promise<ScanRow> {
  const { data, error } = await supabase.rpc(CLAIM_WITH_CODE, claimWithCodeArgs(rewardId, code, key));
  if (error) throw error;
  const scan = scanFrom(data);
  if (scan === null) throw new TypeError(`${CLAIM_WITH_CODE}: an answer this build cannot read`);
  return scan;
}

// ----------------------------------------------------------------------------
// `10.5c-iii` — her phone's messages from the server (`0092`, `0093`)
// ----------------------------------------------------------------------------

function avisos(name: string, data: unknown): readonly Aviso[] {
  const read = kindsFrom(data);
  if (read === null) throw new TypeError(`${name}: an answer this build cannot read`);
  return read;
}

/** The kinds of message of this app, with her switch for each (`my_notification_kinds`). */
export async function myNotificationKinds(): Promise<readonly Aviso[]> {
  const { data, error } = await supabase.rpc(MY_NOTIFICATION_KINDS, kindsArgs());
  if (error) throw error;
  return avisos(MY_NOTIFICATION_KINDS, data);
}

/** Her switch for one service or on-request kind (`set_notification_switch`) — answered with her kinds again. */
export async function setNotificationSwitch(kind: string, on: boolean): Promise<readonly Aviso[]> {
  const { data, error } = await supabase.rpc(SET_NOTIFICATION_SWITCH, switchArgs(kind, on));
  if (error) throw error;
  return avisos(SET_NOTIFICATION_SWITCH, data);
}

/** This phone's token for her (`register_push_token`), on each open and when it changes. */
export async function registerPushToken(args: RegisterArgs): Promise<void> {
  const { error } = await supabase.rpc(REGISTER_PUSH_TOKEN, args);
  if (error) throw error;
}

/** *Cerrar sesión*: this phone stops getting her messages (`retire_push_token`). */
export async function retirePushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc(RETIRE_PUSH_TOKEN, retireArgs(token));
  if (error) throw error;
}

/** A tap on a service or on-request message: plus one on today's count, nobody kept (`count_notification_tap`). */
export async function countNotificationTap(kind: string): Promise<void> {
  const { error } = await supabase.rpc(COUNT_NOTIFICATION_TAP, tapArgs(kind));
  if (error) throw error;
}

/** A tap on a campaign's message, with its send's number (`count_campaign_tap`) — kept only while she is counted. */
export async function countCampaignTap(send: number): Promise<void> {
  const { error } = await supabase.rpc(COUNT_CAMPAIGN_TAP, campaignTapArgs(send));
  if (error) throw error;
}

function consentimiento(name: string, data: unknown): Consentimiento {
  const read = consentFrom(data);
  if (read === null) throw new TypeError(`${name}: an answer this build cannot read`);
  return read;
}

/** Her answers to offers in Itacate (`my_consent`): each purpose's latest, or never asked. */
export async function myConsent(): Promise<Consentimiento> {
  const { data, error } = await supabase.rpc(MY_CONSENT, consentArgs());
  if (error) throw error;
  return consentimiento(MY_CONSENT, data);
}

/**
 * Her yes or no to offers on the sheet's words (`set_my_consent`) — answered with her answers again.
 * ⚠️ Refused (22023) while the analyst has not approved those words: nobody can say yes before she does.
 */
export async function setMyConsent(si: boolean): Promise<Consentimiento> {
  const { data, error } = await supabase.rpc(SET_MY_CONSENT, answerArgs(si));
  if (error) throw error;
  return consentimiento(SET_MY_CONSENT, data);
}
