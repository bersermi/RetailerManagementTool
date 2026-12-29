// ============================================================================
// EVERY ROUND TRIP THIS APP MAKES TO THE DATABASE. Plan tasks `10.4b-iii-a` (her
// kitchens), `10.4b-iii-b` (making one: her trade, her address, her pin),
// `10.4b-iii-c` (her way out: what goes with her account, the deletion, Apple),
// `10.5-iii-c` (her kitchen deleted alone, her login kept),
// `10.4b-iv-a` (what she publishes: her list, publishing, withdrawing),
// `10.4h` (address first: her line with no pin, and her pin cleared), `10.5-ii`
// (her page in Itacate, and the pictures that go up before what points at them),
// `10.5-i-b-ii` (Google's point for her address, kept as a 30-day copy),
// `10.5b-iv-a` (her kitchen's reservations, the handover and the fonda's thumb),
// `10.5b-iv-c` (her settings, her stars, − and +, and the read before Apple is told),
// `10.9a-i` (what her kitchen uses, and what she tells Wera about the menu), `10.9b-ii`
// (her role, who works at her kitchen, *Quitar a …* and *Salir de esta cocina*) and `10.9b-iii`
// (a helper's code: *Invitar a alguien*, the kitchen's name before she joins, and joining) and `10.9e-ii`
// (the loyalty card: its terms, closing it, its counts, this phone's key, a neighbour's code scanned).
//
// ⚠️ THE IMPURE HALF OF `src/api/` (ADR-035 §2.11): the only module here that
// imports the live client, so no node suite can load it; every name it sends is
// a constant from a pure module beside it (`@/api/kitchen`, `@/api/place`,
// `@/api/account`, `@/api/listing`, `@/api/pagina`, `@/api/fotos`,
// `@/api/apartados`, `@/api/ajustes`, `@/api/calificaciones`, `@/api/servicios`, `@/api/equipo`,
// `@/api/invitar`, `@/api/tarjeta`), which the
// suite and the contract checks read. Screens reach these through `@/api/hooks`.
// ============================================================================

import type { FunctionRegion } from '@supabase/supabase-js';

import { CLOSE_TURN, OPEN_TURN, abrirTurnoArgs, cerrarTurnoArgs, entradaFrom, type Entrada, type Turno } from '@/api/turno';
import { KITCHEN_TICKETS, MARK_LINES, SAVE_STATIONS, comandaFrom, comandasFrom, estacionesFrom, estacionesPayload, type Comandas, type MarkLinesArgs } from '@/api/comandas';
import { KITCHEN_DELIVERY, SAVE_DELIVERY, domicilioGuardadoFrom, domicilioPayload, domiciliosFrom, type DomicilioGuardado, type Domicilios } from '@/api/domicilio';
import type { Comanda, Estacion } from '@/lib/comandas';
import type { Domicilio } from '@/lib/domicilio';
import {
  ASK_COUNTER_NUMBER,
  CLOSE_COUNTER,
  COUNTERS_OF,
  MY_COUNTER,
  OPEN_COUNTER,
  abrioFrom,
  abrirArgs,
  cerrarArgs,
  computadorasArgs,
  mostradorFrom,
  type ComputadoraRow,
  type EstadoMostrador,
} from '@/api/computadoras';
import {
  AJUSTES_COLUMNS,
  AJUSTES_OWNER_COLUMN,
  AJUSTES_TABLE,
  setAjustesArgs,
  toAjustes,
  type Ajustes,
  type AjustesFields,
  type AjustesPatch,
} from '@/api/ajustes';
import {
  APPLE_REVOKE,
  APPLE_REVOKE_REGION,
  APPLE_REVOKE_TIMEOUT_MS,
  DELETE_MY_ACCOUNT,
  DELETE_MY_BUSINESS,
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
  type DeleteBusinessArgs,
  type Deleted,
  type OwnerRow,
} from '@/api/account';
import {
  HAND_OVER_RESERVATION,
  MARK_RESERVATION_READY,
  NADA_LISTO,
  RATE_NEIGHBOUR,
  RESERVATIONS_READY,
  RESERVATION_COLUMNS,
  RESERVATION_DAY_COLUMN,
  RESERVATION_HISTORY_ORDER,
  RESERVATION_LINES_TABLE,
  RESERVATION_LINE_ORDER,
  RESERVATION_NEIGHBOURS,
  RESERVATION_ORDER,
  RESERVATION_OWNER_COLUMN,
  RESERVATION_TABLE,
  entregadoFrom,
  listoFrom,
  listosFrom,
  neighboursArgs,
  pulgarDadoFrom,
  reservasFrom,
  vecinosFrom,
  type HandOverArgs,
  type Listo,
  type Listos,
  type MarkReadyArgs,
  type Pulgar,
  type RateNeighbourArgs,
  type ReadyListArgs,
  type Reserva,
  type SobreElVecino,
} from '@/api/apartados';
import { MY_KITCHEN_RATINGS, calificacionesFrom, ratingsArgs, type Calificaciones } from '@/api/calificaciones';
import {
  MY_KITCHEN_FEATURES,
  SEND_MENU_REQUEST,
  SET_KITCHEN_FEATURES,
  featuresArgs,
  loQueUsaFrom,
  menuRequestArgs,
  setFeaturesArgs,
  type Estado,
  type LoQueUsa,
  type Servicio,
} from '@/api/servicios';
import { KITCHEN_MENU, SET_KITCHEN_MENU, menuArgs, menuFrom, setMenuArgs, type Menu } from '@/api/menu';
import {
  APP_FEES,
  CORRECT_APP_FEE,
  END_PROMO,
  KITCHEN_PROMOS,
  PROMO_ON_ORDER,
  SAVE_PROMO,
  SET_APP_COMMISSION,
  comisionesFrom,
  promosFrom,
  type AppFeesArgs,
  type Comisiones,
  type CorrectAppFeeArgs,
  type EndPromoArgs,
  type KitchenPromosArgs,
  type PromoOnOrderArgs,
  type Promos,
  type SavePromoArgs,
  type SetAppCommissionArgs,
} from '@/api/promos';
import {
  KITCHEN_ORDERS,
  KITCHEN_ORDERS_OWED,
  CANCEL_ORDER,
  CHANGE_ORDER,
  DISCOUNT_ORDER,
  PAY_ORDER,
  REFUND_PAYMENT,
  SET_ORDER_DELIVERY,
  SET_ORDER_STATE,
  TAKE_ORDER,
  kitchenOrdersArgs,
  pedidoFrom,
  pedidosFrom,
  porCobrarFrom,
  type Pedido,
  type Pedidos,
  type CancelOrderArgs,
  type ChangeOrderArgs,
  type DiscountOrderArgs,
  type PayOrderArgs,
  type RefundPaymentArgs,
  type SetOrderDeliveryArgs,
  type SetOrderStateArgs,
  type TakeOrderArgs,
} from '@/api/pedidos';
import {
  CANCEL_PURCHASE,
  KITCHEN_PURCHASES,
  SAVE_PURCHASE,
  SAVE_SUPPLIER,
  compraFrom,
  comprasFrom,
  proveedoresFrom,
  type CancelPurchaseArgs,
  type Compra,
  type KitchenPurchasesArgs,
  type PaginaDeCompras,
  type Proveedor,
  type SavePurchaseArgs,
  type SaveSupplierArgs,
} from '@/api/compras';
import {
  CANCEL_WASTE,
  KITCHEN_WASTE,
  SAVE_WASTE,
  mermaFrom,
  unaMermaFrom,
  type CancelWasteArgs,
  type KitchenWasteArgs,
  type Merma,
  type PaginaDeMerma,
  type SaveWasteArgs,
} from '@/api/merma';
import {
  KITCHEN_SUPPLIES,
  MARK_SUPPLY,
  SAVE_SUPPLIES,
  SUPPLY_MARKS,
  anotadoFrom,
  insumoFrom,
  insumosFrom,
  kitchenSuppliesArgs,
  type Insumo,
  type Insumos,
  type MarkSupplyArgs,
  type PaginaDeAnotado,
  type SaveSuppliesArgs,
  type SupplyMarksArgs,
} from '@/api/insumos';
import { KITCHEN_MARGIN, SUPPLY_PRICES, margenFrom, preciosFrom, supplyPricesArgs, type KitchenMarginArgs, type Margen, type Precios } from '@/api/costos';
import { KITCHEN_RECIPES, SAVE_RECIPES, kitchenRecipesArgs, recetasFrom, type Recetas, type SaveRecipesArgs } from '@/api/recetas';
import {
  JOIN_TILLS,
  SPLIT_TILLS,
  COUNT_TILL,
  MOVE_TILL,
  MY_TILLS,
  OPEN_TILL,
  juntadasFrom,
  separadasFrom,
  cajaGuardadaFrom,
  cajasFrom,
  myTillsArgs,
  type CajaGuardada,
  type Cajas,
  type JoinTillsArgs,
  type Juntadas,
  type Separadas,
  type SplitTillsArgs,
  type CountTillArgs,
  type MoveTillArgs,
  type OpenTillArgs,
  type HojaDeCaja,
  type SalesArgs,
  type SheetArgs,
  type Ventas,
  KITCHEN_SALES,
  KITCHEN_SALES_DETAIL,
  detalleDeVentasFrom,
  type DetalleDeVentas,
  TILL_SHEET,
  hojaDeCajaFrom,
  ventasFrom,
} from '@/api/caja';
import { KITCHEN_HISTORY, paginaFrom, type HistoryArgs, type Pagina } from '@/api/historial';
import {
  KITCHEN_DISHES,
  SAVE_DISHES,
  SAVE_PLACE_PRICES,
  SET_DISH_OUT,
  noHayFrom,
  platillosArgs,
  platillosFrom,
  saveDishesArgs,
  type Guardado,
  type NoHay,
  savePlacePricesArgs,
  type Platillos,
  type PrecioDeLugar,
  type SetDishOutArgs,
} from '@/api/platillos';
import {
  CHANGE_SITTING,
  KITCHEN_TABLES,
  OPEN_SITTING,
  SAVE_TABLES,
  mesaGuardadaFrom,
  mesasFrom,
  planoGuardadoFrom,
  planoPayload,
  type ChangeSittingArgs,
  type MesaGuardada,
  type Mesas,
  type OpenSittingArgs,
  type PlanoGuardado,
} from '@/api/mesas';
import type { Plano } from '@/lib/plano';
import {
  MY_POWERS,
  MY_TEAM,
  REMOVE_PERSON,
  SAVE_PERSON,
  SET_MANAGER_RULES,
  SET_PERSON_PIN,
  miembroFrom,
  reglasFrom,
  teamFrom,
  type Equipo,
  type Miembro,
  type Regla,
  type Reglas,
} from '@/api/personas';
import { KITCHEN_PLACES, SAVE_PLACE, UNA_SOLA, kitchenPlacesArgs, savePlaceArgs, sucursalGuardadaFrom, sucursalesFrom, type SucursalGuardada, type Sucursales } from '@/api/sucursales';
import { ALLOW_ONCE, permisoPayload, poderesFrom, respuestaFrom, type Permiso, type Poderes, type RespuestaDePermiso } from '@/api/poderes';
import { DISHES_OF, dishesFrom, dishesOfArgs, type MenuDePlatillos } from '@/vecinos/dishes';
import { KITCHEN_FOLLOWERS, followersArgs, teSiguenFrom } from '@/api/seguidores';
import { KITCHEN_NUMBERS, numbersArgs, numerosFrom, type Numeros } from '@/api/numeros';
import type { DireccionCalls } from '@/api/direccion';
import {
  LEAVE_KITCHEN,
  MEMBERS_TABLE,
  MEMBER_ACTIVE_COLUMN,
  MEMBER_COLUMNS,
  MEMBER_KITCHEN_COLUMN,
  MEMBER_ROLE_COLUMN,
  MEMBER_USER_COLUMN,
  MY_ROLE,
  DUENA,
  activoPatch,
  leaveArgs,
  roleArgs,
  rolFrom,
  type MemberRow,
  type Quitar,
  type Rol,
} from '@/api/equipo';
import {
  INVITE_HELPER,
  KITCHEN_OF_CODE,
  REDEEM_INVITE,
  codeArgs,
  invitacionFrom,
  inviteArgs,
  nombreDeCocinaFrom,
  unidaFrom,
  type Invitacion,
} from '@/api/invitar';
import {
  PHOTO_BUCKET,
  PHOTO_TYPE,
  alreadyStored,
  bytesOf,
  filesOf,
  photoHeaders,
  photoUrl,
  type FotoNueva,
  type PhotoSize,
} from '@/api/fotos';
import {
  COCINA_KIND,
  GIRO_COLUMN,
  KIND_COLUMN,
  KITCHEN_COLUMNS,
  KITCHEN_GIROS,
  KITCHEN_ORDER,
  ONBOARD_WORKSPACE,
  WORKSPACE_TABLE,
  girosFrom,
  toKitchen,
  type Giro,
  type Kitchen,
  type KitchenRow,
  type OnboardArgs,
} from '@/api/kitchen';
import {
  LINES_TABLE,
  LINE_ORDER,
  LISTING_COLUMNS,
  LISTING_LIMIT,
  LISTING_ORDER,
  LISTING_OWNER_COLUMN,
  LISTING_TABLE,
  PUBLISH_LISTING,
  SET_LISTING_QUANTITY,
  WITHDRAW_LISTING,
  cantidadFrom,
  listingsFrom,
  orderTerm,
  type Listing,
  type ConChoices,
  type PublishArgs,
  type SetQuantityArgs,
  type WithdrawArgs,
} from '@/api/listing';
import {
  CLEAR_STORE_PIN,
  PLACE_ACTIVE_COLUMN,
  PLACE_COLUMNS,
  PLACE_ORDER,
  PLACE_OWNER_COLUMN,
  PLACE_TABLE,
  PLACE_ZONE_COLUMN,
  SET_GOOGLE_POINT,
  SET_STORE_ADDRESS,
  SET_STORE_DIRECTIONS,
  SET_STORE_PIN,
  toPlace,
  type ClearStorePinArgs,
  type Place,
  type PlaceRow,
  type SetGooglePointArgs,
  type SetPlaceZoneArgs,
  type SetStoreAddressArgs,
  type SetStoreDirectionsArgs,
  type SetStorePinArgs,
} from '@/api/place';
import {
  PAGE_COLUMNS,
  PAGE_OWNER_COLUMN,
  PAGE_TABLE,
  SET_KITCHEN_PAGE,
  toPage,
  type Page,
  type PageFields,
  type SetPageArgs,
} from '@/api/pagina';
import type { KitchenCalls } from '@/api/registro';
import {
  CARD_OF_CODE,
  CLOSE_CARD,
  GIVE_REWARD,
  GIVE_STAMP,
  KITCHEN_CARD,
  REGISTER_KITCHEN_KEY,
  SET_CARD_TERMS,
  cardFrom,
  keyFrom,
  kitchenArgs,
  kitchenCardFrom,
  type CardRow,
  type CodeArgs,
  type KeyRow,
  type KitchenCardRow,
  type RewardArgs,
  type StampArgs,
  type TermsArgs,
} from '@/api/tarjeta';
import { KITCHEN_SEAL_KEYS, llavesFrom, sealKeysArgs, type LlaveDeSello } from '@/api/sello';
import {
  ALERT_PROMOTION,
  CREATE_PROMOTION,
  END_PROMOTION,
  KITCHEN_PROMOTIONS,
  PROMOTION_ALERT_OFFERED,
  UNDO_PROMOTION,
  alertaFrom,
  kitchenArgs as promotionsKitchenArgs,
  ofrecidoFrom,
  promocionesFrom,
  type AlertRow,
  type CreateArgs,
  type PromotionArgs,
  type PromotionsRow,
} from '@/api/promociones';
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
import { KITCHEN_CHOICES, NADA_QUE_ELEGIR, PUBLISH_CHOOSING, conLoElegido, eleccionesFrom, kitchenChoicesArgs, type Elecciones } from '@/api/guisados';
import { OFFER_DISHES, offerDishesArgs, platillosDeOfertasFrom, type PlatilloDeOferta } from '@/api/ofertaDelMenu';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from '@/lib/supabase';

/**
 * Her kitchens, the first-made first. An empty array is an answer — "no kitchen
 * yet" — not a failure: `workspace_select` (`0001`) returns exactly the
 * businesses she is an active member of, and the filter keeps the shops out.
 */
export async function myKitchens(): Promise<Kitchen[]> {
  let query = supabase.from(WORKSPACE_TABLE).select(KITCHEN_COLUMNS).eq(KIND_COLUMN, COCINA_KIND);
  for (const column of KITCHEN_ORDER.split(',')) query = query.order(column);
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as unknown as KitchenRow[]).map(toKitchen);
}

/** The kitchens' trades, in their order (`kitchen_giros()`, `0072`). */
export async function kitchenGiros(): Promise<Giro[]> {
  const { data, error } = await supabase.rpc(KITCHEN_GIROS);
  if (error) throw error;
  return girosFrom(data);
}

/** Makes her kitchen — the business, her owner membership and its first place — and returns its id. */
export async function onboardKitchen(args: OnboardArgs): Promise<string> {
  const { data, error } = await supabase.rpc(ONBOARD_WORKSPACE, args);
  if (error) throw error;
  if (typeof data !== 'string') throw new Error(`${ONBOARD_WORKSPACE} returned ${typeof data}, expected a kitchen id`);
  return data;
}

/**
 * Her trade, by the owner's plain update (Wera's `setMainGiro`). ⚠️
 * `.select().single()` AND NOT A BARE UPDATE: a refusal is a 200 with no row,
 * which would otherwise come back looking saved.
 */
export async function setKitchenGiro(kitchenId: string, giro: string): Promise<void> {
  const { error } = await supabase
    .from(WORKSPACE_TABLE)
    .update({ [GIRO_COLUMN]: giro })
    .eq('id', kitchenId)
    .select('id')
    .single();
  if (error) throw error;
}

/**
 * Her kitchen's place — the first active one of THIS kitchen, or `null`; `lugar`, that one of its places (card 226).
 * ⚠️ FILTERED ON THE KITCHEN: unfiltered, a shop's owner's first place is her
 * shop's store (`@/api/place`'s header).
 */
export async function firstPlace(kitchenId: string, lugar: string | null = null): Promise<Place | null> {
  let query = supabase
    .from(PLACE_TABLE)
    .select(PLACE_COLUMNS)
    .eq(PLACE_OWNER_COLUMN, kitchenId)
    .eq(PLACE_ACTIVE_COLUMN, true);
  if (lugar !== null) query = query.eq('id', lugar);
  for (const column of PLACE_ORDER.split(',')) query = query.order(column);
  const { data, error } = await query.limit(1);
  if (error) throw error;
  const rows = (data ?? []) as unknown as PlaceRow[];
  return rows.length === 0 ? null : toPlace(rows[0]);
}

/** Card 249: every place of hers in use, the first-made first — with several, where each offer is picked up. */
export async function allPlaces(kitchenId: string): Promise<Place[]> {
  let query = supabase.from(PLACE_TABLE).select(PLACE_COLUMNS).eq(PLACE_OWNER_COLUMN, kitchenId).eq(PLACE_ACTIVE_COLUMN, true);
  for (const column of PLACE_ORDER.split(',')) query = query.order(column);
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as unknown as PlaceRow[]).map(toPlace);
}

/** Her address, through `set_store_address` (`0069`). */
export async function setPlaceAddress(args: SetStoreAddressArgs): Promise<void> {
  const { error } = await supabase.rpc(SET_STORE_ADDRESS, args);
  if (error) throw error;
}

/**
 * Her place's time zone, by the owner's plain update (`10.5b-vi-h`). ⚠️
 * `.select().single()` AND NOT A BARE UPDATE, as her trade's: a helper's refusal is
 * a 200 with no row, which would otherwise come back looking saved.
 */
export async function setPlaceZone(args: SetPlaceZoneArgs): Promise<void> {
  const { error } = await supabase
    .from(PLACE_TABLE)
    .update({ [PLACE_ZONE_COLUMN]: args.zone })
    .eq('id', args.placeId)
    .select('id')
    .single();
  if (error) throw error;
}

/** Her pin and its line of directions, through `set_store_pin` (`0072`). ⚠️ It writes both, every call. */
export async function setPlacePin(args: SetStorePinArgs): Promise<void> {
  const { error } = await supabase.rpc(SET_STORE_PIN, args);
  if (error) throw error;
}

/** Her line of directions alone, through `set_store_directions` (`0075`); her pin untouched. */
export async function setPlaceDirections(args: SetStoreDirectionsArgs): Promise<void> {
  const { error } = await supabase.rpc(SET_STORE_DIRECTIONS, args);
  if (error) throw error;
}

/** Her own pin cleared, through `clear_store_pin` (`0075`); her line untouched. */
export async function clearPlacePin(args: ClearStorePinArgs): Promise<void> {
  const { error } = await supabase.rpc(CLEAR_STORE_PIN, args);
  if (error) throw error;
}

/**
 * Google's point for her address, through `set_google_point` (`0078`, `10.5-i-b-ii`):
 * a 30-day copy, stamped by the database. ⚠️ SENT AFTER HER ADDRESS: a new address
 * clears it (`0078`'s trigger).
 */
export async function setPlaceGooglePoint(args: SetGooglePointArgs): Promise<void> {
  const { error } = await supabase.rpc(SET_GOOGLE_POINT, args);
  if (error) throw error;
}

/**
 * Her last publications at this kitchen, the newest first, each with its lines
 * in her order. ⚠️ FILTERED ON THE KITCHEN (`@/api/listing`'s header): the walls
 * show a login every kitchen she belongs to. ⚠️ THE LINES' ORDER IS THE EMBED'S
 * OWN (`referencedTable`) — to-many, so it sorts the lines inside each one.
 */
export async function myListings(kitchenId: string): Promise<Listing[]> {
  let query = supabase.from(LISTING_TABLE).select(LISTING_COLUMNS).eq(LISTING_OWNER_COLUMN, kitchenId);
  for (const { column, ascending } of LISTING_ORDER.split(',').map(orderTerm)) query = query.order(column, { ascending });
  const { data, error } = await query.order(LINE_ORDER, { referencedTable: LINES_TABLE }).limit(LISTING_LIMIT);
  if (error) throw error;
  return listingsFrom(data);
}

/**
 * ⚠️ `10.5b-iv-a`: HER KITCHEN'S RESERVATIONS FROM `desde` ON (`YYYY-MM-DD`, the day she
 * collects) — and before `antes`, for the history — her hour first, each with its lines and their dishes. FILTERED ON THE KITCHEN,
 * as her list is: the walls show a login every kitchen she belongs to. ⚠️ THE LINES' ORDER
 * IS THE EMBED'S OWN (`referencedTable`), as `myListings`' is.
 */
export async function myReservations(kitchenId: string, desde: string, antes: string | null = null): Promise<Reserva[]> {
  let query = supabase
    .from(RESERVATION_TABLE)
    .select(RESERVATION_COLUMNS)
    .eq(RESERVATION_OWNER_COLUMN, kitchenId)
    .gte(RESERVATION_DAY_COLUMN, desde);
  if (antes !== null) query = query.lt(RESERVATION_DAY_COLUMN, antes);
  const order = antes === null ? RESERVATION_ORDER : RESERVATION_HISTORY_ORDER;
  for (const { column, ascending } of order.split(',').map(orderTerm)) query = query.order(column, { ascending });
  const { data, error } = await query.order(RESERVATION_LINE_ORDER, { referencedTable: RESERVATION_LINES_TABLE });
  if (error) throw error;
  const reservas = reservasFrom(data);
  // Card 133: ⚠️ AFTER the reservations, so one made in between is never said to choose at pickup.
  if (reservas.length === 0) return reservas;
  return conLoElegido(reservas, await kitchenChoices(kitchenId, new Date(Math.min(...reservas.map((r) => r.hora.getTime())))));
}

/** Card 208: which dish of her menu each of her offers is (`0148`). */
export async function offerDishes(kitchenId: string): Promise<readonly PlatilloDeOferta[]> {
  const { data, error } = await supabase.rpc(OFFER_DISHES, offerDishesArgs(kitchenId));
  if (error) throw error;
  const leidos = platillosDeOfertasFrom(data);
  if (leidos === undefined) throw new TypeError(`${OFFER_DISHES}: an answer this build cannot read`);
  return leidos;
}

/**
 * Card 133: what each offer asks, and what each reservation chose (`0123`). ⚠️ REFUSED BY THE DATABASE, NOTHING IS
 * CHOSEN, and her orders are read as they always were — one that does not have the function yet, the first. With no
 * signal the whole read fails, and the phone keeps the one it had.
 */
export async function kitchenChoices(kitchenId: string, desde: Date | null = null): Promise<Elecciones> {
  const { data, error } = await supabase.rpc(KITCHEN_CHOICES, kitchenChoicesArgs(kitchenId, desde));
  if (error) {
    if (error.code) return NADA_QUE_ELEGIR;
    throw error;
  }
  return eleccionesFrom(data) ?? NADA_QUE_ELEGIR;
}

/** `10.5b-iv-a`: who reserved each of the last 30 days' orders, while it waits, and its thumb (`0080`). */
export async function reservationNeighbours(kitchenId: string): Promise<Record<string, SobreElVecino>> {
  const { data, error } = await supabase.rpc(RESERVATION_NEIGHBOURS, neighboursArgs(kitchenId));
  if (error) throw error;
  return vecinosFrom(data);
}

/** `10.5b-iv-a`: *Ya cobré y lo entregué* — and *Sí pasó* (`0079`, `0080`). ⚠️ Always recorded; a retry keeps the first moment. */
export async function handOverReservation(args: HandOverArgs): Promise<void> {
  const { data, error } = await supabase.rpc(HAND_OVER_RESERVATION, args);
  if (error) throw error;
  entregadoFrom(data);
}

/**
 * Card 145: what is marked ready, and whether it is offered. ⚠️ REFUSED BY THE DATABASE — one that does not have it yet, the
 * first — it is not offered, and her orders are read as they always were.
 */
export async function reservationsReady(kitchenId: string): Promise<Listos> {
  const args: ReadyListArgs = { p_workspace_id: kitchenId };
  const { data, error } = await supabase.rpc(RESERVATIONS_READY, args);
  if (error) {
    if (error.code) return NADA_LISTO;
    throw error;
  }
  return listosFrom(data);
}

/** Card 145: marked ready, or taken back. Answers how it stands, `null` when it is not marked. */
export async function markReservationReady(args: MarkReadyArgs): Promise<Listo | null> {
  const { data, error } = await supabase.rpc(MARK_RESERVATION_READY, await deTurno(args));
  if (error) throw error;
  return listoFrom(data);
}

/** `10.5b-iv-a`: the fonda's thumb on one order (`0080`). A retry of the same thumb answers it. */
export async function rateNeighbour(args: RateNeighbourArgs): Promise<Pulgar> {
  const { data, error } = await supabase.rpc(RATE_NEIGHBOUR, args);
  if (error) throw error;
  return pulgarDadoFrom(data);
}

/** Publishes the window and its lines in one call (`0072`). ⚠️ The id is the phone's; a retry returns it. */
export async function publishListing(args: PublishArgs & ConChoices): Promise<string> {
  // Card 133: with something to choose, the same publication through its other door.
  const suyos = await deTurno(args);
  const { data, error } = await (args.p_choices === undefined ? supabase.rpc(PUBLISH_LISTING, suyos) : supabase.rpc(PUBLISH_CHOOSING, suyos));
  if (error) throw error;
  if (typeof data !== 'string') throw new Error(`${PUBLISH_LISTING} returned ${typeof data}, expected the publication's id`);
  return data;
}

/** Takes a publication down (`0072`); a second call keeps the first moment. */
export async function withdrawListing(args: WithdrawArgs): Promise<void> {
  const { error } = await supabase.rpc(WITHDRAW_LISTING, await deTurno(args));
  if (error) throw error;
}

/** `10.5b-iv-c`: − and + — how many of one line she offers now (`0079`). Answers what she offers and what is taken. */
export async function setListingQuantity(args: SetQuantityArgs): Promise<{ readonly count: number; readonly taken: number }> {
  const { data, error } = await supabase.rpc(SET_LISTING_QUANTITY, await deTurno(args));
  if (error) throw error;
  return cantidadFrom(data);
}

/**
 * `10.5b-iv-c`: her settings — six columns of her page's row (`0079`, `0080`), or the
 * defaults when she has no row. Read apart from her page (`@/api/ajustes`' header).
 */
export async function kitchenAjustes(kitchenId: string): Promise<Ajustes> {
  const { data, error } = await supabase.from(AJUSTES_TABLE).select(AJUSTES_COLUMNS).eq(AJUSTES_OWNER_COLUMN, kitchenId).maybeSingle();
  if (error) throw error;
  return toAjustes(data as Partial<AjustesFields> | null);
}

/** `10.5b-iv-c`: one setting, through her page's one door (`set_kitchen_page`); it answers with the row as saved. */
export async function setKitchenAjustes(kitchenId: string, patch: AjustesPatch): Promise<Ajustes> {
  const { data, error } = await supabase.rpc(SET_KITCHEN_PAGE, setAjustesArgs(kitchenId, patch));
  if (error) throw error;
  return toAjustes(data as Partial<AjustesFields> | null);
}

/** `10.5b-iv-c`: her stars, as a kitchen may see them (`0080`): the day after, from five, never who. */
export async function myKitchenRatings(kitchenId: string): Promise<Calificaciones | null> {
  const { data, error } = await supabase.rpc(MY_KITCHEN_RATINGS, ratingsArgs(kitchenId));
  if (error) throw error;
  return calificacionesFrom(data);
}

/**
 * `10.9a-i`: what her kitchen uses, what Wera offers, Próximamente (`0081`) — any member. ⚠️ An answer
 * it cannot read is an error, never *nothing chosen*: a screen must not draw her choices as none.
 */
export async function myKitchenFeatures(kitchenId: string): Promise<LoQueUsa> {
  const { data, error } = await supabase.rpc(MY_KITCHEN_FEATURES, featuresArgs(kitchenId));
  if (error) throw error;
  const loQueUsa = loQueUsaFrom(data);
  if (loQueUsa === null) throw new TypeError(`${MY_KITCHEN_FEATURES}: an answer this build cannot read`);
  return loQueUsa;
}

/** `10.9a-i`: her choices, one or several — the owner only; it answers the read as the database left it. */
export async function setKitchenFeatures(kitchenId: string, choices: Readonly<Partial<Record<Servicio, Estado>>>): Promise<LoQueUsa> {
  const { data, error } = await supabase.rpc(SET_KITCHEN_FEATURES, setFeaturesArgs(kitchenId, choices));
  if (error) throw error;
  const loQueUsa = loQueUsaFrom(data);
  if (loQueUsa === null) throw new TypeError(`${SET_KITCHEN_FEATURES}: an answer this build cannot read`);
  return loQueUsa;
}

/** `10.9a-i`: *Cuéntanos cómo necesitas tu menú* — kept by Wera, never sent anywhere; the owner only. */
export async function sendMenuRequest(kitchenId: string, text: string): Promise<LoQueUsa> {
  const { data, error } = await supabase.rpc(SEND_MENU_REQUEST, menuRequestArgs(kitchenId, text));
  if (error) throw error;
  const loQueUsa = loQueUsaFrom(data);
  if (loQueUsa === null) throw new TypeError(`${SEND_MENU_REQUEST}: an answer this build cannot read`);
  return loQueUsa;
}

/**
 * ⚠️ `10.5b-iv-c`: IS A PLATE STILL TO HAND OVER AT ANY OF THESE BUSINESSES — asked before
 * Apple is told about her deletion (`@/api/account`'s header). `reservation_state`'s
 * `apartado` as filters: none of three moments, its hold not over at the phone's `now`.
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
 * Her page (`10.5-ii`, `0076`): the open kitchen's row, or the page of defaults
 * when she has never saved one — no row is an answer, not a failure.
 */
export async function kitchenPage(kitchenId: string): Promise<Page> {
  const { data, error } = await supabase.from(PAGE_TABLE).select(PAGE_COLUMNS).eq(PAGE_OWNER_COLUMN, kitchenId).maybeSingle();
  if (error) throw error;
  return toPage(data as Partial<PageFields> | null);
}

/** What she changed on her page, through its one door (`0076`); it answers with the page as saved. */
export async function setKitchenPage(args: SetPageArgs): Promise<Page> {
  const { data, error } = await supabase.rpc(SET_KITCHEN_PAGE, args);
  if (error) throw error;
  return toPage(data as Partial<PageFields> | null);
}

/** Card 75: her menu's answer read — `null` for none; one this build cannot read is a failure, never *none*. */
function menuOrThrow(name: string, data: unknown): Menu | null {
  const menu = menuFrom(data);
  if (menu === undefined) throw new TypeError(`${name}: an answer this build cannot read`);
  return menu;
}

/** Card 75: her menu, as she wrote it (`0111`) — any member. */
export async function kitchenMenu(kitchenId: string): Promise<Menu | null> {
  const { data, error } = await supabase.rpc(KITCHEN_MENU, menuArgs(kitchenId));
  if (error) throw error;
  return menuOrThrow(KITCHEN_MENU, data);
}

/** Card 75: her menu saved, or removed by an empty text (`0111`); it answers with the menu as kept. */
export async function setKitchenMenu(kitchenId: string, texto: string): Promise<Menu | null> {
  const { data, error } = await supabase.rpc(SET_KITCHEN_MENU, await deTurno(setMenuArgs(kitchenId, texto)));
  if (error) throw error;
  return menuOrThrow(SET_KITCHEN_MENU, data);
}

/** Card 127: her dishes' answer read; one this build cannot read is a failure, never an empty menu. */
function platillosOrThrow(name: string, data: unknown): Platillos {
  const platillos = platillosFrom(data);
  if (platillos === undefined) throw new TypeError(`${name}: an answer this build cannot read`);
  return platillos;
}

/** Card 127: her whole menu as dishes (`0113`) — any member. */
export async function kitchenDishes(kitchenId: string): Promise<Platillos> {
  const { data, error } = await supabase.rpc(KITCHEN_DISHES, platillosArgs(kitchenId));
  if (error) throw error;
  return platillosOrThrow(KITCHEN_DISHES, data);
}

/** Card 132: her dishes as a neighbour is sent them (`dishes_of`) — for *Ver como la ven*. */
export async function dishesOf(kitchenId: string): Promise<MenuDePlatillos> {
  const { data, error } = await supabase.rpc(DISHES_OF, dishesOfArgs(kitchenId));
  if (error) throw error;
  const menu = dishesFrom(data);
  if (menu === undefined) throw new TypeError(`${DISHES_OF}: an answer this build cannot read`);
  return menu;
}

/** Card 127: what changed in her menu, all of it or none (`0113`); it answers the whole menu as kept. */
export async function saveDishes(kitchenId: string, cambios: Guardado): Promise<Platillos> {
  const { data, error } = await supabase.rpc(SAVE_DISHES, await deTurno(saveDishesArgs(kitchenId, cambios)));
  if (error) throw error;
  return platillosOrThrow(SAVE_DISHES, data);
}

/** Card 227: what a dish costs at each of her places (`0145`) — the owner's, or a manager's. */
export async function savePlacePrices(kitchenId: string, precios: readonly PrecioDeLugar[]): Promise<Platillos> {
  const { data, error } = await supabase.rpc(SAVE_PLACE_PRICES, savePlacePricesArgs(kitchenId, precios));
  if (error) throw error;
  return platillosOrThrow(SAVE_PLACE_PRICES, data);
}

/** Card 127: *Hoy ya no hay* of a dish, a size or an option, and back (`0113`) — any member. */
export async function setDishOut(args: SetDishOutArgs): Promise<NoHay> {
  const { data, error } = await supabase.rpc(SET_DISH_OUT, args);
  if (error) throw error;
  const noHay = noHayFrom(data);
  if (noHay === undefined) throw new TypeError(`${SET_DISH_OUT}: an answer this build cannot read`);
  return noHay;
}

/** Card 137: today's orders and what is still not delivered, or `dia`'s alone (`0114`) — any member. */
export async function kitchenOrders(kitchenId: string, dia: string | null): Promise<Pedidos> {
  const { data, error } = await supabase.rpc(KITCHEN_ORDERS, await deTurno(kitchenOrdersArgs(kitchenId, dia)));
  if (error) throw error;
  const pedidos = pedidosFrom(data);
  if (pedidos === undefined) throw new TypeError(`${KITCHEN_ORDERS}: an answer this build cannot read`);
  return pedidos;
}

/** Card 141: every order still to charge or to give back, of any day (`0118`) — whose post works with them (`0151`). */
export async function kitchenOrdersOwed(kitchenId: string, hoy: string): Promise<Pedidos> {
  const { data, error } = await supabase.rpc(KITCHEN_ORDERS_OWED, await deTurno({ p_workspace_id: kitchenId }));
  if (error) throw error;
  const pedidos = porCobrarFrom(data, hoy);
  if (pedidos === undefined) throw new TypeError(`${KITCHEN_ORDERS_OWED}: an answer this build cannot read`);
  return pedidos;
}

// Card 151: on the kitchen's own device, the turn of whoever is inside goes with what is asked outside the queue, whose
// sends carry their own. ⚠️ Nobody inside, or on her own phone, the arguments go as they were.
let suTurno: () => Promise<string | null> = async () => null;
export function ponerTurno(fn: () => Promise<string | null>): void {
  suTurno = fn;
}
async function deTurno<T extends object>(args: T): Promise<T> {
  const turno = await suTurno();
  return turno === null ? args : { ...args, p_turn: turno };
}

export async function openTurn(turno: Turno, pin: string | null): Promise<Entrada> {
  const { data, error } = await supabase.rpc(OPEN_TURN, abrirTurnoArgs(turno, pin));
  if (error) throw error;
  const entrada = entradaFrom(data);
  if (entrada === undefined) throw new TypeError(`${OPEN_TURN}: an answer this build cannot read`);
  return entrada;
}

export async function closeTurn(turno: Turno): Promise<void> {
  const { error } = await supabase.rpc(CLOSE_TURN, cerrarTurnoArgs(turno, new Date()));
  if (error) throw error;
}

async function pedidoDe(fn: string, args: object): Promise<Pedido> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  const pedido = pedidoFrom(data);
  if (pedido === undefined) throw new TypeError(`${fn}: an answer this build cannot read`);
  return pedido;
}

/** Cards 137 to 143, any member's, each answering the order as kept: how far along one is, one taken, charged, cancelled. */
export const setOrderState = (args: SetOrderStateArgs): Promise<Pedido> => pedidoDe(SET_ORDER_STATE, args);
export const takeOrder = (args: TakeOrderArgs): Promise<Pedido> => pedidoDe(TAKE_ORDER, args);
export const payOrder = (args: PayOrderArgs): Promise<Pedido> => pedidoDe(PAY_ORDER, args);
export const cancelOrder = (args: CancelOrderArgs): Promise<Pedido> => pedidoDe(CANCEL_ORDER, args);
/** Cards 136 and 142: its lines changed, an amount off, money given back. */
export const changeOrder = (args: ChangeOrderArgs): Promise<Pedido> => pedidoDe(CHANGE_ORDER, args);
export const discountOrder = (args: DiscountOrderArgs): Promise<Pedido> => pedidoDe(DISCOUNT_ORDER, args);
/** Card 214: what an order is charged for delivering it. */
export const setOrderDelivery = (args: SetOrderDeliveryArgs): Promise<Pedido> => pedidoDe(SET_ORDER_DELIVERY, args);
export const refundPayment = (args: RefundPaymentArgs): Promise<Pedido> => pedidoDe(REFUND_PAYMENT, args);

/** Card E3-12: an order's promotion taken off it (`0127`). */
export const promoOnOrder = (args: PromoOnOrderArgs): Promise<Pedido> => pedidoDe(PROMO_ON_ORDER, args);

/** Card E3-12: what takes money off by itself; made and ended by whoever runs the kitchen. */
async function promosDe(que: string, args: KitchenPromosArgs | SavePromoArgs | EndPromoArgs): Promise<Promos> {
  const { data, error } = await supabase.rpc(que, args);
  if (error) throw error;
  const promos = promosFrom(data);
  if (promos === undefined) throw new TypeError(`${que}: an answer this build cannot read`);
  return promos;
}
export const kitchenPromos = (args: KitchenPromosArgs): Promise<Promos> => promosDe(KITCHEN_PROMOS, args);
export const savePromo = (args: SavePromoArgs): Promise<Promos> => deTurno(args).then((suyos) => promosDe(SAVE_PROMO, suyos));
export const endPromo = (args: EndPromoArgs): Promise<Promos> => deTurno(args).then((suyos) => promosDe(END_PROMO, suyos));

/** Card E2-12: what each delivery's app keeps, and of which orders. ⚠️ Whoever may see the numbers. */
export async function appFees(args: AppFeesArgs): Promise<Comisiones> {
  const { data, error } = await supabase.rpc(APP_FEES, await deTurno(args));
  if (error) throw error;
  const comisiones = comisionesFrom(data);
  if (comisiones === undefined) throw new TypeError(`${APP_FEES}: an answer this build cannot read`);
  return comisiones;
}
export async function setAppCommission(args: SetAppCommissionArgs): Promise<void> {
  const { error } = await supabase.rpc(SET_APP_COMMISSION, await deTurno(args));
  if (error) throw error;
}
export async function correctAppFee(args: CorrectAppFeeArgs): Promise<void> {
  const { error } = await supabase.rpc(CORRECT_APP_FEE, await deTurno(args));
  if (error) throw error;
}

/** Card 154: who did what with the money (`0125`). ⚠️ Whoever runs the kitchen alone. */
export async function kitchenHistory(args: HistoryArgs): Promise<Pagina> {
  const { data, error } = await supabase.rpc(KITCHEN_HISTORY, await deTurno(args));
  if (error) throw error;
  const pagina = paginaFrom(data);
  if (pagina === undefined) throw new TypeError(`${KITCHEN_HISTORY}: an answer this build cannot read`);
  return pagina;
}

/** Card E3-11: what was charged between two days and the tills closed in them (`0126`). ⚠️ Whoever runs the kitchen alone. */
export async function kitchenSales(args: SalesArgs): Promise<Ventas> {
  const { data, error } = await supabase.rpc(KITCHEN_SALES, await deTurno(args));
  if (error) throw error;
  const ventas = ventasFrom(data);
  if (ventas === undefined) throw new TypeError(`${KITCHEN_SALES}: an answer this build cannot read`);
  return ventas;
}

/** Card E7-4: what was charged by day and by hour, and what was sold (`0130`). */
export async function kitchenSalesDetail(args: SalesArgs): Promise<DetalleDeVentas> {
  const { data, error } = await supabase.rpc(KITCHEN_SALES_DETAIL, await deTurno(args));
  if (error) throw error;
  const detalle = detalleDeVentasFrom(data);
  if (detalle === undefined) throw new TypeError(`${KITCHEN_SALES_DETAIL}: an answer this build cannot read`);
  return detalle;
}

/** Card E3-11: one till whole (`0126`), to be sent as a picture. */
export async function tillSheet(args: SheetArgs): Promise<HojaDeCaja> {
  const { data, error } = await supabase.rpc(TILL_SHEET, await deTurno(args));
  if (error) throw error;
  const hoja = hojaDeCajaFrom(data);
  if (hoja === undefined) throw new TypeError(`${TILL_SHEET}: an answer this build cannot read`);
  return hoja;
}

/** Card 156: today's tills and those still open (`0124`), any member. ⚠️ What should be in them only to who may see it. */
export async function myTills(kitchenId: string): Promise<Cajas> {
  const { data, error } = await supabase.rpc(MY_TILLS, await deTurno(myTillsArgs(kitchenId)));
  if (error) throw error;
  const cajas = cajasFrom(data);
  if (cajas === undefined) throw new TypeError(`${MY_TILLS}: an answer this build cannot read`);
  return cajas;
}

async function cajaDe(fn: string, args: object): Promise<CajaGuardada> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  const guardada = cajaGuardadaFrom(data);
  if (guardada === undefined) throw new TypeError(`${fn}: an answer this build cannot read`);
  return guardada;
}

/** Cards 156 and 157: a till opened, money moved in it, and one counted, each answering the till as kept. */
export const openTill = (args: OpenTillArgs): Promise<CajaGuardada> => cajaDe(OPEN_TILL, args);
export const moveTill = (args: MoveTillArgs): Promise<CajaGuardada> => cajaDe(MOVE_TILL, args);
export const countTill = (args: CountTillArgs): Promise<CajaGuardada> => cajaDe(COUNT_TILL, args);

/** Card 211: two tills that were one drawer (`0147`), joined or only what it would leave; and each as it was again. */
export async function joinTills(args: JoinTillsArgs): Promise<Juntadas> {
  const { data, error } = await supabase.rpc(JOIN_TILLS, await deTurno(args));
  if (error) throw error;
  const juntadas = juntadasFrom(data);
  if (juntadas === undefined) throw new TypeError(`${JOIN_TILLS}: an answer this build cannot read`);
  return juntadas;
}
export async function splitTills(args: SplitTillsArgs): Promise<Separadas> {
  const { data, error } = await supabase.rpc(SPLIT_TILLS, await deTurno(args));
  if (error) throw error;
  const separadas = separadasFrom(data);
  if (separadas === undefined) throw new TypeError(`${SPLIT_TILLS}: an answer this build cannot read`);
  return separadas;
}

/** Cards 203 and 204: her supplies, by one of the app's readers. ⚠️ An answer it cannot read is an error, never an empty list. */
async function deInsumos<T>(fn: string, args: object, lee: (v: unknown) => T | undefined): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  const leido = lee(data);
  if (leido === undefined) throw new TypeError(`${fn}: an answer this build cannot read`);
  return leido;
}
export const kitchenSupplies = (kitchenId: string): Promise<Insumos> => deTurno(kitchenSuppliesArgs(kitchenId)).then((suyos) => deInsumos(KITCHEN_SUPPLIES, suyos, insumosFrom));
export const saveSupplies = (args: SaveSuppliesArgs): Promise<Insumos> => deTurno(args).then((suyos) => deInsumos(SAVE_SUPPLIES, suyos, insumosFrom));
export const markSupply = (args: MarkSupplyArgs): Promise<Insumo> => deInsumos(MARK_SUPPLY, args, insumoFrom);
/** Card 206: what each dish takes (`0137`), whoever runs the kitchen. */
export const kitchenRecipes = (kitchenId: string): Promise<Recetas> => deTurno(kitchenRecipesArgs(kitchenId)).then((suyos) => deInsumos(KITCHEN_RECIPES, suyos, recetasFrom));
export const saveRecipes = (args: SaveRecipesArgs): Promise<Recetas> => deTurno(args).then((suyos) => deInsumos(SAVE_RECIPES, suyos, recetasFrom));
/** Card 185: what was bought, a page at a time; one written, one taken back, and a supplier's name (`0141`). */
export const kitchenPurchases = (args: KitchenPurchasesArgs): Promise<PaginaDeCompras> => deTurno(args).then((suyos) => deInsumos(KITCHEN_PURCHASES, suyos, comprasFrom));
export const savePurchase = (args: SavePurchaseArgs): Promise<Compra> => deInsumos(SAVE_PURCHASE, args, compraFrom);
export const cancelPurchase = (args: CancelPurchaseArgs): Promise<Compra> => deInsumos(CANCEL_PURCHASE, args, compraFrom);
/** The same, from its list and not from the queue, whose sends carry their own turn. */
export const cancelPurchaseYa = (args: CancelPurchaseArgs): Promise<Compra> => deTurno(args).then((suyos) => deInsumos(CANCEL_PURCHASE, suyos, compraFrom));
export const saveSupplier = (args: SaveSupplierArgs): Promise<readonly Proveedor[]> => deTurno(args).then((suyos) => deInsumos(SAVE_SUPPLIER, suyos, proveedoresFrom));
/** Card 185: what was thrown away, a page at a time; one written, and one taken back (`0142`). */
export const kitchenWaste = (args: KitchenWasteArgs): Promise<PaginaDeMerma> => deTurno(args).then((suyos) => deInsumos(KITCHEN_WASTE, suyos, mermaFrom));
export const saveWaste = (args: SaveWasteArgs): Promise<Merma> => deInsumos(SAVE_WASTE, args, unaMermaFrom);
export const cancelWaste = (args: CancelWasteArgs): Promise<Merma> => deInsumos(CANCEL_WASTE, args, unaMermaFrom);
/** The same, from its list and not from the queue, whose sends carry their own turn. */
export const cancelWasteYa = (args: CancelWasteArgs): Promise<Merma> => deTurno(args).then((suyos) => deInsumos(CANCEL_WASTE, suyos, unaMermaFrom));
/** Card 185: what was last paid for each supply, and what was left between two days (`0143`): whoever may see the numbers. */
export const supplyPrices = (kitchenId: string): Promise<Precios> => deTurno(supplyPricesArgs(kitchenId)).then((suyos) => deInsumos(SUPPLY_PRICES, suyos, preciosFrom));
export const kitchenMargin = (args: KitchenMarginArgs): Promise<Margen> => deTurno(args).then((suyos) => deInsumos(KITCHEN_MARGIN, suyos, margenFrom));
export const supplyMarks = (args: SupplyMarksArgs): Promise<PaginaDeAnotado> => deTurno(args).then((suyos) => deInsumos(SUPPLY_MARKS, suyos, anotadoFrom));

/**
 * ⚠️ `10.5-ii`: EVERY FILE OF EVERY PICTURE TAKEN, into `cocina`, before what
 * points at it is saved — so a page or a dish never names a file that is not
 * there. One file at a time, the large one first. Already there is a success: the
 * retry of a save whose first attempt got this far (`alreadyStored`). Anything
 * else throws, and nothing is saved.
 */
export async function uploadPictures(fotos: readonly FotoNueva[]): Promise<void> {
  for (const foto of fotos) {
    for (const archivo of foto.archivos) {
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(`${foto.path}/${archivo.name}`, bytesOf(archivo.base64), { contentType: PHOTO_TYPE, upsert: false });
      if (error !== null && !alreadyStored(error)) throw error;
    }
  }
}

/**
 * ⚠️ `10.9i-ii` (`0090`): EVERY FILE OF THESE PICTURES DELETED, in one call, once nothing names them — the old
 * cover or logo after the save that replaced it, an undone promotion's photo after *Deshacer*. ⚠️ IT NEVER THROWS:
 * what it tidies is already saved, and a file it could not delete — no signal, or a picture something else still
 * names, which the database refuses — is opened by nobody outside her kitchen, and the runbook takes it after a day.
 */
export async function deletePictures(paths: readonly string[]): Promise<void> {
  const files = filesOf(paths);
  if (files.length === 0) return;
  try {
    await supabase.storage.from(PHOTO_BUCKET).remove(files);
  } catch {
    // Kept for the runbook (`docs/runbooks/delete-orphan-photos.sh`); nothing on her screen depends on it.
  }
}

/**
 * ⚠️ `10.5-ii`: WHERE ONE SAVED PICTURE'S FILE IS, AND THE HEADERS THAT OPEN IT —
 * her own token, so the bucket's walls decide (`0076`) — Wera's `photoRequest`.
 * ⚠️ THE TOKEN IS HANDED IN, from `useAuth()`'s session: `supabase.auth` has
 * exactly one caller (`test/data-layer.test.ts`).
 */
export function photoRequest(
  path: string,
  size: PhotoSize,
  token: string,
): { readonly uri: string; readonly headers: Record<string, string> } {
  return { uri: photoUrl(SUPABASE_URL, path, size), headers: photoHeaders(token, SUPABASE_PUBLISHABLE_KEY) };
}

/** The writes and the read that make her kitchen, for `@/api/registro`. */
export const kitchenCalls: KitchenCalls = {
  onboard: onboardKitchen,
  setGiro: setKitchenGiro,
  firstPlace,
  setAddress: setPlaceAddress,
  setZone: setPlaceZone,
  setPin: setPlacePin,
  setDirections: setPlaceDirections,
  setGooglePoint: setPlaceGooglePoint,
};

/** The writes her address screen's *Guardar* sends, for `@/api/direccion`. */
export const direccionCalls: DireccionCalls = {
  setAddress: setPlaceAddress,
  setZone: setPlaceZone,
  setPin: setPlacePin,
  clearPin: clearPlacePin,
  setDirections: setPlaceDirections,
  setGooglePoint: setPlaceGooglePoint,
};

/**
 * Every active owner of every business she belongs to (`10.4b-iii-c`) — what
 * `businessesThatGo` reads to say which businesses go with her account. ⚠️ Not
 * filtered by kind: her shop in Wera goes too.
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
 * Deletes one kitchen she alone owns and keeps her login (`0077`, `10.5-iii-c`).
 * ⚠️ The arguments arrive built by `deleteKitchenArgs`: the kitchen's id and the
 * name she typed. No Apple: no login goes.
 */
export async function deleteMyBusiness(args: DeleteBusinessArgs): Promise<void> {
  const { error } = await supabase.rpc(DELETE_MY_BUSINESS, args);
  if (error) throw error;
}

/**
 * Tells Apple she is leaving (Wera's `5R-k`). ⚠️ THE ONLY CALL HERE THAT IS NOT
 * TO POSTGRES: the Edge Function `@/api/account` names, with her own session,
 * told the code is Cocina's (`revokeBody`). It throws like every wrapper here,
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

// ----------------------------------------------------------------------------
// `10.9b-ii` — her role, who works at her kitchen, *Quitar a …*, *Salir de esta cocina*
// ----------------------------------------------------------------------------

/** Her role at one kitchen (`my_role`, `0001`), or `null` when she is no active member of it. */
export async function myRole(kitchenId: string): Promise<Rol | null> {
  const { data, error } = await supabase.rpc(MY_ROLE, roleArgs(kitchenId));
  if (error) throw error;
  return rolFrom(data);
}

/** Who works at THIS kitchen now — its active memberships, by name and role. The owner's list. */
export async function kitchenTeam(kitchenId: string): Promise<MemberRow[]> {
  const { data, error } = await supabase
    .from(MEMBERS_TABLE)
    .select(MEMBER_COLUMNS)
    .eq(MEMBER_KITCHEN_COLUMN, kitchenId)
    .eq(MEMBER_ACTIVE_COLUMN, true);
  if (error) throw error;
  return (data ?? []) as unknown as MemberRow[];
}

/**
 * *Quitar a …* (`activo` false) and its *Deshacer* (true): the owner's update of one membership
 * (`workspace_member_update`, `0001`). ⚠️ NEVER AN OWNER'S — the filter says so, whatever a stale
 * list holds. ⚠️ AN RLS UPDATE REFUSAL IS A 200 WITH NO ROW, so the row is asked back and
 * `.single()` turns a refusal into `PGRST116`.
 */
export async function setMemberActive({ kitchenId, userId }: Quitar, activo: boolean): Promise<void> {
  const { error } = await supabase
    .from(MEMBERS_TABLE)
    .update(activoPatch(activo))
    .eq(MEMBER_KITCHEN_COLUMN, kitchenId)
    .eq(MEMBER_USER_COLUMN, userId)
    .neq(MEMBER_ROLE_COLUMN, DUENA)
    .select(MEMBER_USER_COLUMN)
    .single();
  if (error) throw error;
}

/** Card 226: the places where this login works (`kitchen_places`, `0144`). ⚠️ A database without it has one place. */
export async function kitchenPlaces(kitchenId: string): Promise<Sucursales> {
  const { data, error } = await supabase.rpc(KITCHEN_PLACES, kitchenPlacesArgs(kitchenId));
  if (error) {
    if (error.code === 'PGRST202') return UNA_SOLA;
    throw error;
  }
  const lugares = sucursalesFrom(data);
  if (lugares === undefined) throw new TypeError(`${KITCHEN_PLACES}: an answer this build cannot read`);
  return lugares;
}

export async function savePlace(args: ReturnType<typeof savePlaceArgs>): Promise<SucursalGuardada> {
  const { data, error } = await supabase.rpc(SAVE_PLACE, args);
  if (error) throw error;
  const guardada = sucursalGuardadaFrom(data);
  if (guardada === undefined) throw new TypeError(`${SAVE_PLACE}: an answer this build cannot read`);
  return guardada;
}

/** Card 150: who works there, with an account or without (`my_team`, `0120`) — any member. */
export async function kitchenPeople(kitchenId: string): Promise<Equipo> {
  const { data, error } = await supabase.rpc(MY_TEAM, { p_workspace_id: kitchenId });
  if (error) throw error;
  const equipo = teamFrom(data);
  if (equipo === undefined) throw new TypeError(`${MY_TEAM}: an answer this build cannot read`);
  return equipo;
}

function miembroOrThrow(call: string, data: unknown): Miembro {
  const miembro = miembroFrom(data);
  if (miembro === null) throw new TypeError(`${call}: an answer this build cannot read`);
  return miembro;
}

/** A person added or changed. ⚠️ The id is the app's, so the same one sent twice is one person. */
export async function savePerson(kitchenId: string, persona: Record<string, unknown>): Promise<Miembro> {
  const { data, error } = await supabase.rpc(SAVE_PERSON, { p_workspace_id: kitchenId, p_person: persona });
  if (error) throw error;
  return miembroOrThrow(SAVE_PERSON, data);
}

export async function setPersonPin(kitchenId: string, personId: string, pin: string): Promise<Miembro> {
  const { data, error } = await supabase.rpc(SET_PERSON_PIN, { p_workspace_id: kitchenId, p_person_id: personId, p_pin: pin });
  if (error) throw error;
  return miembroOrThrow(SET_PERSON_PIN, data);
}

/** Who has no account; whose account it is, is ended by `setMemberActive`. */
export async function removePerson(kitchenId: string, personId: string): Promise<void> {
  const { error } = await supabase.rpc(REMOVE_PERSON, { p_workspace_id: kitchenId, p_person_id: personId });
  if (error) throw error;
}

/** Card 210: what is to be made and her stations (`kitchen_tickets`, `0136`) — any member. */
export async function kitchenTickets(kitchenId: string): Promise<Comandas> {
  const { data, error } = await supabase.rpc(KITCHEN_TICKETS, { p_workspace_id: kitchenId });
  if (error) throw error;
  const comandas = comandasFrom(data);
  if (comandas === undefined) throw new TypeError(`${KITCHEN_TICKETS}: an answer this build cannot read`);
  return comandas;
}

export async function markLines(args: MarkLinesArgs): Promise<Comanda> {
  const { data, error } = await supabase.rpc(MARK_LINES, args);
  if (error) throw error;
  const comanda = comandaFrom(data);
  if (comanda === null) throw new TypeError(`${MARK_LINES}: an answer this build cannot read`);
  return comanda;
}

export async function saveStations(kitchenId: string, estaciones: readonly Estacion[]): Promise<readonly Estacion[]> {
  const { data, error } = await supabase.rpc(SAVE_STATIONS, await deTurno({ p_workspace_id: kitchenId, p_stations: estacionesPayload(estaciones) }));
  if (error) throw error;
  const guardadas = estacionesFrom((data as { stations?: unknown } | null)?.stations);
  if (guardadas === undefined) throw new TypeError(`${SAVE_STATIONS}: an answer this build cannot read`);
  return guardadas;
}

/** Card 213: what she charges to deliver, place by place (`kitchen_delivery`, `0152`) — any member. */
export async function kitchenDelivery(kitchenId: string): Promise<Domicilios> {
  const { data, error } = await supabase.rpc(KITCHEN_DELIVERY, { p_workspace_id: kitchenId });
  if (error) throw error;
  const todos = domiciliosFrom(data);
  if (todos === undefined) throw new TypeError(`${KITCHEN_DELIVERY}: an answer this build cannot read`);
  return todos;
}

export async function saveDelivery(kitchenId: string, domicilio: Domicilio): Promise<DomicilioGuardado> {
  const { data, error } = await supabase.rpc(SAVE_DELIVERY, await deTurno({ p_workspace_id: kitchenId, p_delivery: domicilioPayload(domicilio) }));
  if (error) throw error;
  const guardado = domicilioGuardadoFrom(data);
  if (guardado === undefined) throw new TypeError(`${SAVE_DELIVERY}: an answer this build cannot read`);
  return guardado;
}

/** Card 196: her tables, place by place (`kitchen_tables`, `0133`) — whose post works with the orders (`0151`). */
export async function kitchenTables(kitchenId: string): Promise<Mesas> {
  const { data, error } = await supabase.rpc(KITCHEN_TABLES, await deTurno({ p_workspace_id: kitchenId }));
  if (error) throw error;
  const mesas = mesasFrom(data);
  if (mesas === undefined) throw new TypeError(`${KITCHEN_TABLES}: an answer this build cannot read`);
  return mesas;
}

/** Card 197: people sat down, or one thing done to them (`0133`). ⚠️ Each id is the app's, so one sent twice is one. */
export async function openSitting(args: OpenSittingArgs): Promise<MesaGuardada> {
  const { data, error } = await supabase.rpc(OPEN_SITTING, args);
  if (error) throw error;
  return mesaGuardadaOrThrow(OPEN_SITTING, data);
}

export async function changeSitting(args: ChangeSittingArgs): Promise<MesaGuardada> {
  const { data, error } = await supabase.rpc(CHANGE_SITTING, args);
  if (error) throw error;
  return mesaGuardadaOrThrow(CHANGE_SITTING, data);
}

function mesaGuardadaOrThrow(name: string, data: unknown): MesaGuardada {
  const guardada = mesaGuardadaFrom(data);
  if (guardada === undefined) throw new TypeError(`${name}: an answer this build cannot read`);
  return guardada;
}

/** A place's plan, whole. ⚠️ Every id is the app's, so the same one sent twice is one plan. */
export async function saveTables(kitchenId: string, plano: Plano): Promise<PlanoGuardado> {
  const { data, error } = await supabase.rpc(SAVE_TABLES, await deTurno({ p_workspace_id: kitchenId, p_plan: planoPayload(plano) }));
  if (error) throw error;
  const guardado = planoGuardadoFrom(data);
  if (guardado === undefined) throw new TypeError(`${SAVE_TABLES}: an answer this build cannot read`);
  return guardado;
}

/** What the owner lets her manager do (`my_powers`, `0121`). */
export async function managerRules(kitchenId: string): Promise<Reglas> {
  const { data, error } = await supabase.rpc(MY_POWERS, { p_workspace_id: kitchenId });
  if (error) throw error;
  const reglas = reglasFrom(data);
  if (reglas === undefined) throw new TypeError(`${MY_POWERS}: an answer this build cannot read`);
  return reglas;
}

export async function setManagerRule(kitchenId: string, regla: Regla, puede: boolean): Promise<Reglas> {
  const { data, error } = await supabase.rpc(SET_MANAGER_RULES, { p_workspace_id: kitchenId, p_rules: { [regla]: puede } });
  if (error) throw error;
  const reglas = reglasFrom({ manager: data });
  if (reglas === undefined) throw new TypeError(`${SET_MANAGER_RULES}: an answer this build cannot read`);
  return reglas;
}

/** Card 153: what the post of who signs may do (`my_powers`, `0121`) — any member. `turno`: of one about to go in, whom nobody has let in yet. */
export async function myPowers(kitchenId: string, turno?: string): Promise<Poderes> {
  const suyos = turno === undefined ? await deTurno({ p_workspace_id: kitchenId }) : { p_workspace_id: kitchenId, p_turn: turno };
  const { data, error } = await supabase.rpc(MY_POWERS, suyos);
  if (error) throw error;
  const poderes = poderesFrom(data);
  if (poderes === undefined) throw new TypeError(`${MY_POWERS}: an answer this build cannot read`);
  return poderes;
}

/** Whoever runs the kitchen allows one thing with her PIN (`allow_once`, `0121`). */
export async function allowOnce(kitchenId: string, permiso: Permiso, personId: string, pin: string): Promise<RespuestaDePermiso> {
  const { data, error } = await supabase.rpc(ALLOW_ONCE, { p_workspace_id: kitchenId, p_permit: permisoPayload(permiso, personId, pin) });
  if (error) throw error;
  const respuesta = respuestaFrom(data);
  if (respuesta === undefined) throw new TypeError(`${ALLOW_ONCE}: an answer this build cannot read`);
  return respuesta;
}

/** How this computer stands (`0139`): waiting with its number, open, closed, or none of them. */
export async function devicesOffered(): Promise<boolean> {
  const respuesta = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
  if (!respuesta.ok) throw new Error(`the sign-in's settings answered ${respuesta.status}`);
  return ((await respuesta.json()) as { external?: { anonymous_users?: unknown } }).external?.anonymous_users === true;
}

export async function myCounter(): Promise<EstadoMostrador> {
  const { data, error } = await supabase.rpc(MY_COUNTER);
  if (error) throw error;
  return mostradorFrom(data);
}

/** The number it shows: the live one, or a new one. An open or closed computer is told that instead. */
export async function askCounterNumber(): Promise<EstadoMostrador> {
  const { data, error } = await supabase.rpc(ASK_COUNTER_NUMBER);
  if (error) throw error;
  return mostradorFrom(data);
}

/** The owner opens the computer that shows this number, at her kitchen's place. */
export async function openCounter(locationId: string, escrito: string): Promise<boolean> {
  const { data, error } = await supabase.rpc(OPEN_COUNTER, abrirArgs(locationId, escrito));
  if (error) throw error;
  return abrioFrom(data);
}

/** The computers open at her kitchen. Refused to a helper. */
export async function countersOf(kitchenId: string): Promise<readonly ComputadoraRow[]> {
  const { data, error } = await supabase.rpc(COUNTERS_OF, computadorasArgs(kitchenId));
  if (error) throw error;
  return (data ?? []) as readonly ComputadoraRow[];
}

export async function closeCounter(id: string): Promise<void> {
  const { error } = await supabase.rpc(CLOSE_COUNTER, cerrarArgs(id));
  if (error) throw error;
}

/** *Salir de esta cocina* (`leave_kitchen`, `0082`): her own membership ended; `TD025` for an owner. */
export async function leaveKitchen(kitchenId: string): Promise<void> {
  const { error } = await supabase.rpc(LEAVE_KITCHEN, leaveArgs(kitchenId));
  if (error) throw error;
}

// ----------------------------------------------------------------------------
// `10.9b-iii` — a helper's code: *Invitar a alguien*, *Unirme a …*, joining
// ----------------------------------------------------------------------------

/** *Invitar a alguien* (`invite_helper`, `0083`): a new code for one person, 24 hours. The owner's alone. */
export async function inviteHelper(kitchenId: string): Promise<Invitacion> {
  const { data, error } = await supabase.rpc(INVITE_HELPER, inviteArgs(kitchenId));
  if (error) throw error;
  const invitacion = invitacionFrom(data);
  if (invitacion === null) throw new Error(`${INVITE_HELPER} answered no code`);
  return invitacion;
}

/** The name of the kitchen a live code would join (`kitchen_of_code`, `0083`); `TD005`/`TD003` when it would not. */
export async function kitchenOfCode(codigo: string): Promise<string> {
  const { data, error } = await supabase.rpc(KITCHEN_OF_CODE, codeArgs(codigo));
  if (error) throw error;
  const nombre = nombreDeCocinaFrom(data);
  if (nombre === null) throw new Error(`${KITCHEN_OF_CODE} answered no name`);
  return nombre;
}

/** Joining with the code (`redeem_invite`, `0028`): her helper's membership, at once. Answers the kitchen she joined. */
export async function joinWithCode(codigo: string): Promise<{ readonly kitchenId: string; readonly nombre: string }> {
  const { data, error } = await supabase.rpc(REDEEM_INVITE, codeArgs(codigo));
  if (error) throw error;
  const unida = unidaFrom(data);
  if (unida === null) throw new Error(`${REDEEM_INVITE} answered no kitchen`);
  return unida;
}

// ----------------------------------------------------------------------------
// `10.9d-ii` — how many neighbours follow her kitchen
// ----------------------------------------------------------------------------

/**
 * *Te siguen N* (`kitchen_followers`, `0084`): how many neighbours follow her kitchen — any member,
 * never who. ⚠️ An answer that is not a count is an error, never a 0 that is not one.
 */
export async function kitchenFollowers(kitchenId: string): Promise<number> {
  const { data, error } = await supabase.rpc(KITCHEN_FOLLOWERS, followersArgs(kitchenId));
  if (error) throw error;
  const n = teSiguenFrom(data);
  if (n === null) throw new TypeError(`${KITCHEN_FOLLOWERS}: an answer this build cannot read`);
  return n;
}

// ----------------------------------------------------------------------------
// `10.9f` — her numbers (`0086`)
// ----------------------------------------------------------------------------

/**
 * *Tus números* (`kitchen_numbers`, `0086`): what passed through Itacate at her kitchen — the owner's. ⚠️ An
 * answer this build cannot read is an error, never zeros drawn as hers.
 */
export async function kitchenNumbers(kitchenId: string): Promise<Numeros> {
  const { data, error } = await supabase.rpc(KITCHEN_NUMBERS, numbersArgs(kitchenId));
  if (error) throw error;
  const numeros = numerosFrom(data);
  if (numeros === null) throw new TypeError(`${KITCHEN_NUMBERS}: an answer this build cannot read`);
  return numeros;
}

// ----------------------------------------------------------------------------
// `10.9e-ii` — the loyalty card (`0085`): its terms, closing it, its counts and today's lines, this
// phone's key, and a neighbour's code scanned. ⚠️ EVERY ONE A POST (supabase-js's `rpc`, no `get`):
// a code is never checked in a read-only call (`25006`), and `kitchen_card` is read the same way.
// ⚠️ AN ANSWER THIS BUILD CANNOT READ IS AN ERROR, never zeros or a card drawn empty.
// ----------------------------------------------------------------------------

/** *Activar* / *Guardar* (`set_card_terms`) — the owner's; it answers the card as the database left it. */
export async function setCardTerms(args: TermsArgs): Promise<KitchenCardRow> {
  const { data, error } = await supabase.rpc(SET_CARD_TERMS, args);
  if (error) throw error;
  const card = kitchenCardFrom(data);
  if (card === null) throw new TypeError(`${SET_CARD_TERMS}: an answer this build cannot read`);
  return card;
}

/** *Cerrar la tarjeta* (`close_card`) — the owner's; nobody starts a new one, those started finish for 30 days. */
export async function closeCard(kitchenId: string): Promise<KitchenCardRow> {
  const { data, error } = await supabase.rpc(CLOSE_CARD, kitchenArgs(kitchenId));
  if (error) throw error;
  const card = kitchenCardFrom(data);
  if (card === null) throw new TypeError(`${CLOSE_CARD}: an answer this build cannot read`);
  return card;
}

/**
 * ⚠️ `10.9j-ii-b`: her kitchen's sealing secrets (`kitchen_seal_keys`, `0088`) — any member, every role: the
 * current one and any retired in the last day, to check a neighbour's ticket with no signal.
 */
export async function kitchenSealKeys(kitchenId: string): Promise<LlaveDeSello[]> {
  const { data, error } = await supabase.rpc(KITCHEN_SEAL_KEYS, sealKeysArgs(kitchenId));
  if (error) throw error;
  return llavesFrom(data);
}

/** The card's screen, *Hoy*'s tile and *Sellar*'s lines (`kitchen_card`) — any member. */
export async function kitchenCard(kitchenId: string): Promise<KitchenCardRow> {
  const { data, error } = await supabase.rpc(KITCHEN_CARD, kitchenArgs(kitchenId));
  if (error) throw error;
  const card = kitchenCardFrom(data);
  if (card === null) throw new TypeError(`${KITCHEN_CARD}: an answer this build cannot read`);
  return card;
}

/** This phone's *Sellar* key and secret, handed once (`register_kitchen_key`) — any member. */
export async function registerKitchenKey(kitchenId: string): Promise<KeyRow> {
  const { data, error } = await supabase.rpc(REGISTER_KITCHEN_KEY, kitchenArgs(kitchenId));
  if (error) throw error;
  const key = keyFrom(data);
  if (key === null) throw new TypeError(`${REGISTER_KITCHEN_KEY}: an answer this build cannot read`);
  return key;
}

/** Whose code it is, and her card here (`card_of_code`) — writes nothing but a miss. */
export async function cardOfCode(args: CodeArgs): Promise<CardRow> {
  const { data, error } = await supabase.rpc(CARD_OF_CODE, args);
  if (error) throw error;
  const card = cardFrom(data);
  if (card === null) throw new TypeError(`${CARD_OF_CODE}: an answer this build cannot read`);
  return card;
}

/** *Dar sello* (`give_stamp`), at the scan's moment — from the screen, or from the queue. */
export async function giveStamp(args: StampArgs): Promise<CardRow> {
  const { data, error } = await supabase.rpc(GIVE_STAMP, args);
  if (error) throw error;
  const card = cardFrom(data);
  if (card === null) throw new TypeError(`${GIVE_STAMP}: an answer this build cannot read`);
  return card;
}

/** *Entregar premio* (`give_reward`), at the scan's moment — from the screen, or from the queue. */
export async function giveReward(args: RewardArgs): Promise<CardRow> {
  const { data, error } = await supabase.rpc(GIVE_REWARD, args);
  if (error) throw error;
  const card = cardFrom(data);
  if (card === null) throw new TypeError(`${GIVE_REWARD}: an answer this build cannot read`);
  return card;
}

// ----------------------------------------------------------------------------
// `10.9g-ii` — promotions (`0087`): her kitchen's, and the owner's three writes. Every write answers
// her list as the database left it. ⚠️ AN ANSWER THIS BUILD CANNOT READ IS AN ERROR, never an empty
// list drawn as hers.
// ----------------------------------------------------------------------------

function promociones(name: string, data: unknown): PromotionsRow {
  const row = promocionesFrom(data);
  if (row === null) throw new TypeError(`${name}: an answer this build cannot read`);
  return row;
}

/** *Promociones*, *Hoy*'s tile and *¿Es parte de una promoción?* (`kitchen_promotions`) — any member. */
export async function kitchenPromotions(kitchenId: string): Promise<PromotionsRow> {
  const { data, error } = await supabase.rpc(KITCHEN_PROMOTIONS, promotionsKitchenArgs(kitchenId));
  if (error) throw error;
  return promociones(KITCHEN_PROMOTIONS, data);
}

/** *Publicar promoción* (`create_promotion`) — the owner's; a retry under the same id is the same promotion. */
export async function createPromotion(args: CreateArgs): Promise<PromotionsRow> {
  const { data, error } = await supabase.rpc(CREATE_PROMOTION, args);
  if (error) throw error;
  return promociones(CREATE_PROMOTION, data);
}

/** *Terminarla hoy* (`end_promotion`) — the owner's, at once. */
export async function endPromotion(args: PromotionArgs): Promise<PromotionsRow> {
  const { data, error } = await supabase.rpc(END_PROMOTION, args);
  if (error) throw error;
  return promociones(END_PROMOTION, data);
}

/** *Deshacer* (`undo_promotion`) — the owner's, within two minutes of its making (`TD032` after). */
export async function undoPromotion(args: PromotionArgs): Promise<PromotionsRow> {
  const { data, error } = await supabase.rpc(UNDO_PROMOTION, args);
  if (error) throw error;
  return promociones(UNDO_PROMOTION, data);
}

// `10.9h-ii` — *Avisar a quienes te siguen* (`0094`): whether it is offered, and the owner's alert.

/** Whether *Publicar promoción* offers *Avisar a quienes te siguen* (`promotion_alert_offered`) — any member. */
export async function promotionAlertOffered(kitchenId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc(PROMOTION_ALERT_OFFERED, promotionsKitchenArgs(kitchenId));
  if (error) throw error;
  return ofrecidoFrom(data);
}

/** *Avisar a quienes te siguen* (`alert_promotion`) — the owner's, once; a retry is the same alert. Never how many. */
export async function alertPromotion(args: PromotionArgs): Promise<AlertRow> {
  const { data, error } = await supabase.rpc(ALERT_PROMOTION, args);
  if (error) throw error;
  const row = alertaFrom(data);
  if (row === null) throw new TypeError(`${ALERT_PROMOTION}: an answer this build cannot read`);
  return row;
}

// ----------------------------------------------------------------------------
// `10.5b-v-ii` — her phone's messages from the server (`0092`)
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

/** Her switch for one kind (`set_notification_switch`) — answered with her kinds again. */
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

/** A tap on a message: plus one on today's count, nobody kept (`count_notification_tap`). */
export async function countNotificationTap(kind: string): Promise<void> {
  const { error } = await supabase.rpc(COUNT_NOTIFICATION_TAP, tapArgs(kind));
  if (error) throw error;
}

// ----------------------------------------------------------------------------
// `10.5c-iii` — her answer to *Novedades*, and a campaign's tap (`0093`)
// ----------------------------------------------------------------------------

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

/** Her answers to *Novedades* in Wera Cocina (`my_consent`): each purpose's latest, or never asked. */
export async function myConsent(): Promise<Consentimiento> {
  const { data, error } = await supabase.rpc(MY_CONSENT, consentArgs());
  if (error) throw error;
  return consentimiento(MY_CONSENT, data);
}

/**
 * Her yes or no to *Novedades* on the sheet's words (`set_my_consent`) — answered with her answers again.
 * ⚠️ Refused (22023) while the analyst has not approved those words: nobody can say yes before she does.
 */
export async function setMyConsent(si: boolean): Promise<Consentimiento> {
  const { data, error } = await supabase.rpc(SET_MY_CONSENT, answerArgs(si));
  if (error) throw error;
  return consentimiento(SET_MY_CONSENT, data);
}
