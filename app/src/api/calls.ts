// ============================================================================
// THE ONLY MODULE IN THIS APP THAT CALLS `supabase.rpc` OR `supabase.from`.
// Plan tasks 5b-i and 5b-ii-a. ADR-035 §2.11: "`src/api/` — one wrapper per RPC. Juniors
// never call `supabase.rpc` directly."
//
// ⚠️ IT IS DELIBERATELY UNTESTABLE, AND EVERYTHING IN IT WITH A RIGHT ANSWER IS
// SOMEWHERE ELSE. It imports `@/lib/supabase`, which runs three side effects at
// module scope — a URL polyfill, SQLite installing itself as
// `globalThis.localStorage`, an `AppState` listener — so no node suite can load
// this file, and `app/vitest.config.ts` collects `test/**` only so nothing
// tries. The argument names, the column list and the membership decision are in
// `@/api/workspace`; the message a failure becomes is in `@/api/errors`. What
// is left here is the three lines that talk, which is the same split
// `env.ts` / `supabase.ts` already made one layer down.
//
// ⚠️ SO WHAT NO CHECK IN THIS REPOSITORY CAN SEE, NAMED HERE RATHER THAN LEFT
// TO BE DISCOVERED: that these three lines call the RPC the contract describes.
// A typecheck cannot — TypeScript has never read `0027`. The suite cannot — it
// cannot load this file. `docs/checks/5b-i-api-contract.sh` is the instrument,
// and it is an HTTP round trip against a reset database rather than a reading
// of this file.
//
// ⚠️ THE WRAPPERS THROW RATHER THAN RETURNING A RESULT SHAPE. supabase-js
// returns `{ data, error }` and never rejects; TanStack Query decides
// `isError`, retries and invalidation from a REJECTED PROMISE. A wrapper that
// resolved with an error object would be a wrapper every caller has to remember
// to unpack, and the one that forgets gets a cached success holding a failure.
// ============================================================================

import type { FunctionRegion } from '@supabase/supabase-js';

import type { Altas, TakenNames } from '@/api/suLista';
import {
  CANCEL_COLLECTION,
  COLLECTION_COLUMNS,
  MERMA_BUCKET,
  PHOTO_CONTENT_TYPE,
  PHOTO_UPLOAD_FAILED,
  alreadyStored,
  COLLECTION_REACHES,
  REQUEST_COLLECTION,
  STORE_ADDRESS_COLUMNS,
  SET_STORE_ADDRESS,
  setStoreAddressArgs,
  cancelCollectionArgs,
  reachesArgs,
  requestCollectionArgs,
  toCollectionRequest,
  toStoreAddress,
  type AddressForm,
  type CollectionDraft,
  type CollectionRequest,
  type CollectionRow,
  type StoreAddress,
  type StoreAddressRow,
} from '@/api/collection';
import {
  PHOTO_PX,
  PRODUCT_PHOTO_TYPE,
  SHOP_PHOTO_BUCKET,
  photoFile,
  photoUrl,
  type ImagePatch,
  type Picture,
  type PhotoSize,
} from '@/api/photos';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from '@/lib/supabase';
import {
  APPLE_REVOKE,
  APPLE_REVOKE_REGION,
  APPLE_REVOKE_TIMEOUT_MS,
  DELETE_MY_ACCOUNT,
  OWNER_COLUMNS,
  OWNER_ROLE,
  OWNERS_TABLE,
  deletedFrom,
  revokeBody,
  type DeleteArgs,
  type Deleted,
  type OwnerRow,
} from '@/api/account';
import {
  ASK_COUNTER_NUMBER,
  CLOSE_COUNTER,
  COUNTERS_OF,
  MY_COUNTER,
  OPEN_COUNTER,
  closeCounterArgs,
  counterFrom,
  countersArgs,
  openCounterArgs,
  openedFrom,
  type CounterRow,
  type CounterState,
} from '@/api/counter';
import { RECORD_FAILED_WRITE } from '@/api/deadletter';
import { isContractMismatch } from '@/api/errors';
import { RECORD_RPC } from '@/api/flush';
import {
  PILOT_COLUMNS,
  PILOT_PAGE,
  PILOT_TABLE,
  PILOT_TIEBREAK,
  PILOT_TIME_COLUMN,
  PILOT_WORKSPACE_COLUMN,
  RECORD_PILOT_READINGS,
  sendArgs as pilotSendArgs,
  type PilotRow,
} from '@/api/pilot';
import type { Reading } from '@/pilot/readings';
import { type WriteKind } from '@/api/outbox';
import {
  APPROVE_REQUEST,
  MEMBER_ROLE_COLUMN,
  MEMBER_TABLE,
  PENDING_ACCESS_REQUESTS,
  approveArgs,
  approvedFrom,
  pendingRequestsArgs,
  type ApprovalDraft,
  type Approved,
  type PendingRequestRow,
} from '@/api/approvals';
import {
  INVITE_COLUMNS,
  MEMBER_COLUMNS,
  type InviteRow,
  type MemberRow,
} from '@/api/members';
import {
  CREATE_INVITE,
  LOCATION_COLUMNS,
  createInviteArgs,
  issuedFrom,
  type InviteDraft,
  type InviteIssued,
  type LocationRow,
} from '@/api/invites';
import {
  SET_MY_DISPLAY_NAME,
  setMyDisplayNameArgs,
  storedNameFrom,
} from '@/api/displayName';
import {
  REDEEM_INVITE,
  redeemArgs,
  redeemedFrom,
  type Redeemed,
} from '@/api/redeem';
import {
  SALE_COLUMNS,
  TODAY_COLUMN,
  dayStartISO,
  type SaleRow,
} from '@/api/today';
import {
  MY_ACCESS_REQUESTS,
  REQUEST_ACCESS,
  outcomeFrom,
  requestAccessArgs,
  type AccessOutcome,
  type AccessRequestRow,
} from '@/api/requests';
import {
  CATALOG_ORDER_COLUMN,
  CATALOG_SELECT,
  PRICE_STARTS_COLUMN,
  PRICE_TABLE,
  UNIT_COLUMNS,
  isoDay,
  priceEndsAfter,
  type UnitBases,
  type UnitFactors,
  type UnitRow,
  type VariantRow,
} from '@/api/catalog';
import {
  UPDATE_RETURNING,
  VARIANT_EDIT_COLUMNS,
  VARIANT_TABLE,
  type ActivePatch,
  type FamilyPatch,
  type NamePatch,
  type PackPatch,
  type SettingsPatch,
  type VariantSettingsRow,
} from '@/api/catalogEdit';
import { SET_SHELF_PRICE } from '@/api/shelfPrice';
import {
  COSTS_COLUMNS,
  COSTS_ORDER,
  COSTS_ORDER_ASCENDING,
  COSTS_TABLE,
  COSTS_VARIANT_COLUMN,
  SAVINGS_COLUMNS,
  SAVINGS_PAGE,
  SAVINGS_SINCE_COLUMN,
  SAVINGS_TIEBREAK,
  type CostLineRow,
  type SavingsLineRow,
} from '@/api/costs';
import {
  PRICE_DAY_COLUMN,
  PRICE_PAGE,
  PRICE_TIEBREAK,
  PRICE_VARIANT_COLUMN,
  PURCHASE_PRICE_COLUMNS,
  PURCHASE_PRICE_TRADED_COLUMN,
  PURCHASE_PRICE_VIEW,
  SALE_PRICE_COLUMNS,
  SALE_PRICE_TRADED_COLUMN,
  SALE_PRICE_VIEW,
  type PriceRow,
  type PriceRows,
} from '@/api/prices';
import {
  MONTH_PAGE,
  MONTH_TIEBREAK,
  MONTH_TIME_COLUMN,
  REVERSAL_COLUMN,
  RISE_COLUMNS,
  RISE_ORDER,
  type ReversalRow,
  type RiseRow,
} from '@/api/month';
import {
  SUPPLIER_LINE_COLUMNS,
  SUPPLIER_LINE_ORDER,
  SUPPLIER_LINE_PROVIDER,
  SUPPLIER_LINE_TABLE,
  SUPPLIER_LINE_TIEBREAK,
  SUPPLIER_LINE_TIME,
  type SupplierLine,
} from '@/api/providerPage';
import { STATEMENT_FUNCTION, statementArgs, type StatementAnswer } from '@/api/estado';
import { SALES_FUNCTION, salesArgs, type SalesRow } from '@/api/sales';
import {
  EXPORT_COLUMNS,
  EXPORT_DAY_COLUMN,
  EXPORT_PAGE,
  EXPORT_TIEBREAK,
  EXPORT_VIEW,
  monthRange,
  type ExportRow,
} from '@/api/monthExport';
import {
  VOID_TRANSACTION,
  voidArgs,
  voidedFrom,
  type Correction,
  type Voided,
} from '@/api/corrections';
import {
  DOCUMENTS_COLUMNS,
  DOCUMENTS_DAYS,
  DOCUMENTS_LIMIT,
  DOCUMENTS_LINE_ORDER,
  DOCUMENTS_LINE_ORDER_ASCENDING,
  DOCUMENTS_LINE_TABLE,
  DOCUMENTS_ORDER,
  DOCUMENTS_ORDER_ASCENDING,
  DOCUMENTS_SINCE_COLUMN,
  DOCUMENTS_TABLE,
  DOCUMENTS_TIEBREAK,
  DOCUMENTS_WASTE_LINE_ORDER,
  sinceISO,
  type DocumentKind,
  type DocumentRow,
} from '@/api/documents';
import {
  MAGNITUDE_COLUMNS,
  MAGNITUDE_LIMIT,
  MAGNITUDE_ORDER,
  MAGNITUDE_ORDER_ASCENDING,
  MAGNITUDE_TABLE,
  USUAL_FUNCTION,
  type MagnitudeRow,
  type UsualRow,
  usualArgs,
} from '@/api/magnitude';
import {
  MEMORY_COLUMNS,
  MEMORY_FUNCTION,
  memoryArgs,
  MEMORY_PROVIDER_COLUMN,
  MEMORY_TABLE,
  PROVIDER_COLUMNS,
  PROVIDER_ORDER_COLUMN,
  type MemoryRow,
  type ProviderRow,
} from '@/api/providers';
import {
  DETAIL_COLUMNS,
  DETAIL_ID_COLUMN,
  DIRECTORY_TABLE,
  WRITE_RETURNING,
  type ProviderDetailRow,
  type ProviderInsert,
  type ProviderPatch,
} from '@/api/providerDirectory';
import {
  INSERT_RETURNING,
  WRITE_ORDER,
  familyRow,
  parsePesos,
  priceOmitted,
  priceRow,
  pricePerBase,
  variantRow,
  type CreateOutcome,
  type ProductDraft,
} from '@/api/catalogWrite';
import {
  KIND_COLUMN,
  ONBOARD_WORKSPACE,
  SHOP_COLUMN,
  WERA_KIND,
  WORKSPACE_COLUMNS,
  onboardArgs,
  toWorkspace,
  type OnboardInput,
  type Workspace,
  type WorkspaceRow,
} from '@/api/workspace';
import {
  CATALOG_TEMPLATE,
  IMPORT_CATALOG,
  importResultFrom,
  templateFrom,
  type ImportArgs,
  type ImportResult,
  type Template,
} from '@/api/starterCatalog';

/**
 * ⚠️⚠️ ONE SHOP'S ROWS OF ONE RELATION — `10.4b-ii`, AND EVERY READ IN THIS FILE
 * OF A BUSINESS'S ROWS STARTS HERE. The walls let a login read every business she
 * belongs to, so without the filter a person with a shop and a kitchen reads both
 * in Wera — `SHOP_COLUMN`'s header has the measurement. Every other read in this
 * file is by an id that is one business's already, by the person herself, or of
 * reference data, and `app/test/api-shop-scope.test.ts` holds the file to that:
 * a new read of a business's rows that does not start here is red there.
 */
function shopRows(relation: string, columns: string, shopId: string) {
  return supabase.from(relation).select(columns).eq(SHOP_COLUMN, shopId);
}

/**
 * The shops the caller is an active member of. An empty array is the answer,
 * not a failure: it is what "signed in, belongs to no shop" looks like, and
 * `workspace_select` (0001) is what makes the empty array trustworthy.
 */
export async function myWorkspaces(): Promise<Workspace[]> {
  // ⚠️ Shops only (`0072`): a kitchen is Wera Cocina's. See `WERA_KIND`.
  const { data, error } = await supabase
    .from('workspace')
    .select(WORKSPACE_COLUMNS)
    .eq(KIND_COLUMN, WERA_KIND);
  if (error) throw reported(error);
  return ((data ?? []) as WorkspaceRow[]).map(toWorkspace);
}

/**
 * The shop's main giro (`0056`, `8g`) — set by its owner when the shop is
 * created and changed in Ajustes; `null` clears it.
 *
 * ⚠️ `.select().single()` AND NOT A BARE UPDATE: an RLS UPDATE refusal is a 200
 * with zero rows, not a 403, so a manager's or a cashier's attempt would
 * otherwise come back looking saved. `.single()` turns it into PGRST116.
 */
export async function setMainGiro(workspaceId: string, giro: string | null): Promise<void> {
  const { error } = await supabase
    .from('workspace')
    .update({ giro_principal: giro })
    .eq('id', workspaceId)
    .select('id')
    .single();
  if (error) throw reported(error);
}

/**
 * Whether the shop's prices already include IVA — `8g`, the owner's ruling of
 * 2026-10-21: *"we'll assume Sí, ya lo incluyen for everyone, changeable in
 * the settings."* The same owner-only door as the main giro (`workspace_update`,
 * `0001`); a refused update is a 200 with no row, which `.single()` surfaces.
 */
export async function setPricesIncludeTax(workspaceId: string, included: boolean): Promise<void> {
  const { error } = await supabase
    .from('workspace')
    .update({ prices_include_tax: included })
    .eq('id', workspaceId)
    .select('id')
    .single();
  if (error) throw reported(error);
}

/**
 * The open shop's stores with their addresses (`0058`, `8k`). One row per store
 * she may see there — `location_select` is `my_locations()` — ordered so the
 * first is the shop's first store, which is the pilot's only one.
 */
export async function storeAddresses(shopId: string): Promise<StoreAddress[]> {
  const { data, error } = await shopRows('location', STORE_ADDRESS_COLUMNS, shopId)
    .eq('is_active', true)
    .order('created_at')
    .order('id');
  if (error) throw reported(error);
  return ((data ?? []) as unknown as StoreAddressRow[]).map(toStoreAddress);
}

/**
 * Writes a store's address — the owner's, as every other write to the store row
 * is (`location_update`, `0001`).
 *
 * ⚠️ `.select().single()` AND NOT A BARE UPDATE: an RLS UPDATE refusal is a 200
 * with zero rows, so a manager's attempt would otherwise come back looking saved.
 */
export async function setStoreAddress(locationId: string, form: AddressForm): Promise<void> {
  // ⚠️ `8q` (`0069`): through the function, for every role — the table's own
  // update is still the owner's alone, and a cashier now gives the address too.
  const { error } = await supabase.rpc(SET_STORE_ADDRESS, setStoreAddressArgs(locationId, form));
  if (error) throw reported(error);
}

/** The shop's first store, by the same order `storeAddresses` reads — onboarding's. */
async function firstStoreOf(workspaceId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('location')
    .select('id')
    .eq('workspace_id', workspaceId)
    .order('created_at')
    .order('id')
    .limit(1);
  if (error) throw reported(error);
  const rows = (data ?? []) as { id: string }[];
  return rows.length === 0 ? null : rows[0].id;
}

/** Does Te lo compro reach this código postal? (`0058`'s one door.) */
export async function collectionReaches(postalCode: string): Promise<boolean> {
  const { data, error } = await supabase.rpc(COLLECTION_REACHES, reachesArgs(postalCode));
  if (error) throw reported(error);
  return data === true;
}

/** Sends one request (`0059`). Idempotent on the draft's id. */
export async function requestCollection(draft: CollectionDraft): Promise<void> {
  const { error } = await supabase.rpc(REQUEST_COLLECTION, requestCollectionArgs(draft));
  if (error) throw reported(error);
}

/**
 * ⚠️ `8m`: ONE PHOTO INTO `merma`, at the path `photoPath` built. Already there
 * is a success — it is the retry of a request whose photo went up the first
 * time (`alreadyStored`). Anything else throws `PHOTO_UPLOAD_FAILED`, so the
 * request is not sent without the photo she took.
 */
export async function uploadMermaPhoto(path: string, bytes: Uint8Array): Promise<void> {
  const { error } = await supabase.storage
    .from(MERMA_BUCKET)
    .upload(path, bytes, { contentType: PHOTO_CONTENT_TYPE, upsert: false });
  if (error === null || alreadyStored(error)) return;
  throw { code: PHOTO_UPLOAD_FAILED, cause: error };
}

/**
 * ⚠️ `8o`: ONE FILE OF THE SHOP'S OWN PRODUCT PHOTO into `producto`, at the path
 * `newPhotoPath` built. Already there is a success — the retry of a save whose
 * first attempt got this far (`alreadyStored`). Anything else throws
 * `PHOTO_UPLOAD_FAILED`, so the row is not pointed at a file that is not there.
 */
export async function uploadProductPhoto(path: string, size: PhotoSize, bytes: Uint8Array): Promise<void> {
  const file = photoFile({ bucket: SHOP_PHOTO_BUCKET, path }, size);
  const { error } = await supabase.storage
    .from(SHOP_PHOTO_BUCKET)
    .upload(file, bytes, { contentType: PRODUCT_PHOTO_TYPE, upsert: false });
  if (error === null || alreadyStored(error)) return;
  throw { code: PHOTO_UPLOAD_FAILED, cause: error, px: PHOTO_PX[size] };
}

/**
 * ⚠️ `8o`: WHERE ONE PICTURE'S FILE IS, AND THE HEADERS THAT OPEN IT — the
 * person's own token, so Storage's policies decide (`0063`). Not a supabase-js
 * call: the photo is downloaded straight to a file (`@/lib/photoStore`), which
 * `storage.download()` cannot do. ⚠️ THE TOKEN IS HANDED IN, from `useAuth()`'s
 * session: `supabase.auth` has exactly one caller (`auth-errors.test.ts`).
 */
export function photoRequest(
  picture: Picture,
  size: PhotoSize,
  token: string,
): { readonly url: string; readonly headers: Record<string, string> } {
  return {
    url: photoUrl(SUPABASE_URL, picture, size),
    headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_PUBLISHABLE_KEY },
  };
}

/** The shop's requests, newest first — owners and managers only, by RLS. */
export async function collectionRequests(shopId: string): Promise<CollectionRequest[]> {
  const { data, error } = await shopRows('collection_request', COLLECTION_COLUMNS, shopId)
    .order('created_at', { ascending: false });
  if (error) throw reported(error);
  return ((data ?? []) as unknown as CollectionRow[]).map(toCollectionRequest);
}

/** Calls one off while it is still `enviada` (`TD010` after). */
export async function cancelCollection(id: string): Promise<void> {
  const { error } = await supabase.rpc(CANCEL_COLLECTION, cancelCollectionArgs(id));
  if (error) throw reported(error);
}

/** Creates the shop, its owner membership, its settings, its first location and
 *  its generic provider — five rows, one statement (`0027`). Returns its id. */
/**
 * The new shop's first store gets the address its form asked for (`8k`).
 * ⚠️ A SEPARATE CALL AFTER `onboard_workspace`, AND THAT IS DELIBERATE: the RPC
 * is unchanged, so a phone on an older update still creates a shop.
 */
export async function setFirstStoreAddress(workspaceId: string, form: AddressForm): Promise<void> {
  const locationId = await firstStoreOf(workspaceId);
  if (locationId === null) throw new Error('the new shop has no store row');
  await setStoreAddress(locationId, form);
}

export async function onboardWorkspace(input: OnboardInput): Promise<string> {
  const { data, error } = await supabase.rpc(ONBOARD_WORKSPACE, onboardArgs(input));
  if (error) throw reported(error);
  if (typeof data !== 'string') {
    throw new Error(`${ONBOARD_WORKSPACE} returned ${typeof data}, expected a workspace id`);
  }
  return data;
}

/** The starter catalog Wera maintains (`0044`), by giro. Readable by anyone signed in. */
export async function catalogTemplate(): Promise<Template> {
  const { data, error } = await supabase.rpc(CATALOG_TEMPLATE);
  if (error) throw reported(error);
  return templateFrom(data);
}

/** Copies the chosen giros, minus the unticked products, into one shop (`0044`). */
export async function importCatalog(args: ImportArgs): Promise<ImportResult> {
  const { data, error } = await supabase.rpc(IMPORT_CATALOG, args);
  if (error) throw reported(error);
  return importResultFrom(data);
}

/**
 * Every active and inactive membership of the open shop (5b-ii-a; the shop since
 * `10.4b-ii` — before it, every business she belongs to). `workspace_member_select`
 * (`0001`) does NOT filter `is_active`, which is why the column is read and
 * `rosterFrom` is what drops a membership that has ended.
 */
export async function workspaceMembers(shopId: string): Promise<MemberRow[]> {
  const { data, error } = await shopRows('workspace_member', MEMBER_COLUMNS, shopId);
  if (error) throw reported(error);
  return (data ?? []) as unknown as MemberRow[];
}

/**
 * The invites this caller may read — the other half of the roster's join.
 *
 * ⚠️⚠️ A STAFF CALLER GETS `[]` AND NOT A 403, WHICH IS THE ENTIRE REASON
 * `canSeeRoster` IS A CLIENT-SIDE FENCE AND NOT AN ERROR HANDLER.
 * `workspace_invite_select` is `has_role(workspace_id, 'manager')` (`0002`), and
 * a row a policy hides is a row that was never there: the read SUCCEEDS and
 * returns nothing. Rendering the roster from that answer is a list of people
 * with no identity on any of them, so the decision is taken before the call —
 * see `@/api/members`, and the owner's ruling of 2026-09-18.
 */
export async function workspaceInvites(shopId: string): Promise<InviteRow[]> {
  const { data, error } = await shopRows('workspace_invite', INVITE_COLUMNS, shopId);
  if (error) throw reported(error);
  return (data ?? []) as unknown as InviteRow[];
}

/**
 * The stores this caller may put somebody in — the read no line in this app
 * performed before `5b-ii-b-1` (`P1`).
 *
 * ⚠️ `location_select` IS `id in (select public.my_locations())` (`0001:506`),
 * which is scoped by LOCATION and not by workspace like every other read here.
 * Measured against `0001:332`: `my_locations()` returns every ACTIVE location in
 * the workspace when `wm.role >= 'manager'`, and only explicit `member_location`
 * rows below that. So a manager gets the whole list by role, a staff caller gets
 * the stores they work in — and neither ever sees an inactive one, which is why
 * `LOCATION_COLUMNS` does not read `is_active`.
 *
 * ⚠️ AN EMPTY ARRAY IS AN ANSWER, NOT A FAILURE, exactly as it is for
 * `myWorkspaces` — and here it is the one `checkInvite` turns into `noLocations`
 * rather than a refusal from the wire.
 *
 * ⚠️⚠️ THE OPEN SHOP'S STORES ALONE (`10.4b-ii`): `my_locations()` covers every
 * business she belongs to, and `useCatalog` resolves a store only when exactly one
 * comes back — so a kitchen's store beside the shop's left Vender with none.
 */
export async function workspaceLocations(shopId: string): Promise<LocationRow[]> {
  const { data, error } = await shopRows('location', LOCATION_COLUMNS, shopId);
  if (error) throw reported(error);
  return (data ?? []) as unknown as LocationRow[];
}

/**
 * Issues one invite and returns its token — which exists in this result and
 * nowhere else, ever (`0028` stores only the hash).
 *
 * ⚠️ `issuedFrom` THROWS ON A RESULT IT CANNOT PARSE rather than returning a
 * partial, and `@/api/invites` argues why: a half-parsed result is an invite
 * that has been created in the database and lost on the way to the person who
 * needed it.
 */
export async function createInvite(
  workspaceId: string,
  draft: InviteDraft,
): Promise<InviteIssued> {
  const { data, error } = await supabase.rpc(CREATE_INVITE, createInviteArgs(workspaceId, draft));
  if (error) throw reported(error);
  return issuedFrom(data);
}

/**
 * Spends one invite token and returns the membership it just wrote (5b-ii-b-2).
 *
 * ⚠️ THE CALLER BELONGS TO NO SHOP WHEN THIS RUNS, which is why `redeem_invite`
 * is `security definer` — `0028`'s own comment says it: *"the caller is not a
 * member of anything yet and no policy could admit them."* So this is the one
 * write in this app whose success is what makes its caller's other reads
 * non-empty, and the invalidation in `useRedeemInvite` is not a refresh, it is
 * the thing that lets the guard move her.
 *
 * ⚠️ IT IS PASSED WHAT THE PERSON TYPED AND NORMALISES ON THE WAY IN
 * (`redeemArgs`), so the string that was CLASSIFIED by length is the string that
 * is SPENT. `0028` normalises inside the hash as well, and the two agree.
 */
export async function redeemInvite(typed: string): Promise<Redeemed> {
  const { data, error } = await supabase.rpc(REDEEM_INVITE, redeemArgs(typed));
  if (error) throw reported(error);
  return redeemedFrom(data);
}

/** The counter's computer asks how it stands (`0139`; `@/api/counter` says what each answer means). */
export async function myCounter(): Promise<CounterState> {
  const { data, error } = await supabase.rpc(MY_COUNTER);
  if (error) throw reported(error);
  return counterFrom(data);
}

/** The number it shows: the live one, or a new one. An open or closed computer is told that instead. */
export async function askCounterNumber(): Promise<CounterState> {
  const { data, error } = await supabase.rpc(ASK_COUNTER_NUMBER);
  if (error) throw reported(error);
  return counterFrom(data);
}

/** An Encargado or the Dueño opens the computer that shows this number, at this store. */
export async function openCounter(locationId: string, typed: string): Promise<boolean> {
  const { data, error } = await supabase.rpc(OPEN_COUNTER, openCounterArgs(locationId, typed));
  if (error) throw reported(error);
  return openedFrom(data);
}

/** The computers open at a shop. Refused to an Empleado. */
export async function countersOf(workspaceId: string): Promise<readonly CounterRow[]> {
  const { data, error } = await supabase.rpc(COUNTERS_OF, countersArgs(workspaceId));
  if (error) throw reported(error);
  return (data ?? []) as readonly CounterRow[];
}

export async function closeCounter(id: string): Promise<void> {
  const { error } = await supabase.rpc(CLOSE_COUNTER, closeCounterArgs(id));
  if (error) throw reported(error);
}

/**
 * Asks to join a shop by its code, and returns what became of the ask
 * (5b-iii-b).
 *
 * ⚠️ THE CALLER BELONGS TO NO SHOP WHEN THIS RUNS — `redeemInvite`'s situation,
 * and `request_access` is `security definer` for the same reason plus one more:
 * `0029`'s `D6` refuses the select policy that would let a stranger SCAN for
 * shops, so the code is resolved WHOLE inside the function and never matched
 * against a list this app could read.
 *
 * ⚠️⚠️ IT IS NOT ALWAYS AN ASK. `0029`'s `D7` absorbs a pending invite: a person
 * who was already invited by email and types the shop code instead of the token
 * is let straight in, and the answer comes back `joined` rather than
 * `requested`. `outcomeFrom` is where that is read, and `useRequestAccess` is
 * what makes the guard notice.
 *
 * ⚠️ IT IS PASSED WHAT THE PERSON TYPED AND NORMALISES ON THE WAY IN
 * (`requestAccessArgs`), so the string that was CLASSIFIED by length is the
 * string that is SENT — `redeemInvite`'s rule, through the same normaliser.
 */
export async function requestAccess(typed: string): Promise<AccessOutcome> {
  const { data, error } = await supabase.rpc(REQUEST_ACCESS, requestAccessArgs(typed));
  if (error) throw reported(error);
  return outcomeFrom(data);
}

/**
 * What this account has asked for, and what became of it (5b-iii-b).
 *
 * ⚠️⚠️ IT IS THE ONLY WAY SHE CAN EVER SEE A ROW OF HER OWN, AND THAT IS WHY IT
 * IS A FUNCTION AND NOT A SELECT (`S3`). `workspace_invite_select` (`0002:563`)
 * is manager-and-above; somebody who has just asked to join has NO ROLE AT ALL,
 * so no policy can show her the row she just created. The cheap-looking fix — a
 * select policy keyed on the requester — is exactly what `D6` rules out, because
 * it is one predicate away from letting a stranger enumerate shops.
 *
 * ⚠️ IT IS KEYED ON `auth.uid()` INSIDE THE FUNCTION and takes no argument at
 * all, so there is nothing a screen could pass to read somebody else's. `0029`'s
 * decision 1: an email is mutable and a status read that moves with it is a way
 * to read another person's.
 *
 * ⚠️ AN EMPTY ARRAY IS AN ANSWER, NOT A FAILURE — the rule `myWorkspaces` sets.
 * It is what every founding owner who lands on this screen gets.
 */
export async function myAccessRequests(): Promise<AccessRequestRow[]> {
  const { data, error } = await supabase.rpc(MY_ACCESS_REQUESTS);
  if (error) throw reported(error);
  return (data ?? []) as AccessRequestRow[];
}

/**
 * Who is waiting to be let into ONE shop, and what to call her (5b-iii-d-1).
 *
 * ⚠️⚠️ IT IS `security definer` BECAUSE THE NAME IS NOT ON ANY TABLE THIS CALLER
 * MAY READ. A person who has asked to join has NO `workspace_member` row until
 * `approve_request` writes one, so there is nothing carrying `display_name` to
 * join to; the only place her name exists is `auth.users.raw_user_meta_data`,
 * which §2.7 never exposes and which exactly one function in the schema reads.
 * `0037` is that function's second caller. The EMAIL, by contrast, was already
 * reachable — `workspace_invite_select` is manager-and-above — so this read
 * widens exactly one column.
 *
 * ⚠️⚠️ A NON-OWNER GETS `[]` AND NOT A 403, WHICH IS WHY `canApprove` IS A
 * CLIENT-SIDE FENCE AND NOT AN ERROR HANDLER — `workspaceInvites`' arrangement,
 * and here it is deliberate on the server's side too. `0037`'s decision 2
 * refuses with an empty list rather than `42501`, because that SQLSTATE is
 * already carrying two meanings on this path and a third is the overload
 * `@/api/requests` is currently guessing around. So the empty answer is a
 * REFUSAL and an EMPTY QUEUE at once, and only `canApprove` — asked before the
 * call — can tell a screen which one it is looking at.
 *
 * ⚠️ IT IS WORKSPACE-SCOPED and takes the id, rather than fanning out over
 * `my_workspaces()`: `0001:317` admits many shops per person from day one, and
 * approving is per-shop. `0037`'s decision 5.
 */
export async function pendingAccessRequests(workspaceId: string): Promise<PendingRequestRow[]> {
  const { data, error } = await supabase.rpc(
    PENDING_ACCESS_REQUESTS,
    pendingRequestsArgs(workspaceId),
  );
  if (error) throw reported(error);
  return (data ?? []) as PendingRequestRow[];
}

/**
 * Lets one person in (5b-iii-d-2) — and it is the only call in this app that
 * writes a `workspace_member` row somebody else will use.
 *
 * ⚠️⚠️ IT WRITES TWO TABLES IN ONE STATEMENT AND BOTH INSERT POLICIES ARE
 * OWNER-ONLY (`0001`). That is why the fence one module up is `canApprove` and
 * not `canInvite`: `create_invite` is manager-and-above because an invite is a
 * row nobody can use until it is redeemed, and this is the membership itself.
 * `0029`'s decision 6.
 *
 * ⚠️⚠️ AND IT IS IDEMPOTENT, WHICH IS NOT A NICETY ON THIS CONNECTION. The pilot
 * store is offline a lot; a tap that appears to do nothing is tapped again.
 * `0029:381` answers the second one with the membership and `already_approved`,
 * rather than raising — so `approvedFrom` treats it as the success it is, and
 * the screen must not invent a refusal the database does not have.
 *
 * ⚠️ THE LOCATION ARRAY IS `D8` AND IS NOT A CONVENIENCE. An approved staff
 * member with no `member_location` row writes NOTHING, silently, for the rest of
 * her time in the shop; `checkApproval` is what stops this being called with an
 * empty one, and `0029:407` raises `22023` if it ever is.
 */
/**
 * ⚠️ `8q`, the owner's ruling of 2026-10-21: *"the owner can always change the
 * role of someone."* Her membership row's role, by the owner (a refused update
 * is a 200 with no row, which `.single()` surfaces). An Empleado sees only the
 * stores she is given, so one made Empleado is given the shop's stores she
 * does not hold yet — an Encargado invited by email held none, and would
 * otherwise be inside the shop reading nothing.
 */
export async function setMemberRole(
  workspaceId: string,
  who: { readonly memberId: string } | { readonly userId: string },
  role: 'manager' | 'staff',
  storeIds: readonly string[],
): Promise<void> {
  // Solicitudes knows her membership; Tu equipo's roster knows the person.
  const base = supabase.from(MEMBER_TABLE).update({ [MEMBER_ROLE_COLUMN]: role }).eq('workspace_id', workspaceId);
  const { data, error } = await ('memberId' in who ? base.eq('id', who.memberId) : base.eq('user_id', who.userId))
    .select('id')
    .single();
  if (error) throw reported(error);
  if (role !== 'staff' || storeIds.length === 0) return;
  const memberId = (data as { id: string }).id;
  const { error: stores } = await supabase.from('member_location').upsert(
    storeIds.map((locationId) => ({ workspace_id: workspaceId, member_id: memberId, location_id: locationId })),
    { onConflict: 'member_id,location_id', ignoreDuplicates: true },
  );
  if (stores) throw reported(stores);
}

export async function approveRequest(draft: ApprovalDraft): Promise<Approved> {
  const { data, error } = await supabase.rpc(APPROVE_REQUEST, approveArgs(draft));
  if (error) throw reported(error);
  return approvedFrom(data);
}

/**
 * Fixes the caller's OWN name in ONE shop, and returns the name that was stored
 * (5b.8-iii-b).
 *
 * ⚠️⚠️ THERE IS NO ARGUMENT THAT COULD NAME ANYBODY ELSE. `0035` puts
 * `user_id = auth.uid()` in its own `where` clause — not "the caller may only
 * pass her own id", which is a rule a client could get wrong, but no id to pass
 * at all. So this wrapper cannot be misused by a screen, which is why the
 * control it serves is a text box and not an editor with a subject.
 *
 * ⚠️ IT IS `security definer` BECAUSE THE FENCE HAS TO BE PER-COLUMN.
 * `workspace_member_update` (`0001:532`) is owner-only, and the policy that
 * would have been easier — "you may update your own row" — hands every cashier
 * her own `role`, because RLS filters ROWS and not COLUMNS.
 *
 * ⚠️ IT RETURNS THE STORED NAME, and the screen renders THAT rather than what it
 * typed. `storedNameFrom` throws instead of falling back to the input, because
 * the fallback is the divergence the return value exists to prevent.
 */
export async function setMyDisplayName(workspaceId: string, typed: string): Promise<string> {
  const { data, error } = await supabase.rpc(
    SET_MY_DISPLAY_NAME,
    setMyDisplayNameArgs(workspaceId, typed),
  );
  if (error) throw reported(error);
  return storedNameFrom(data);
}

/**
 * Every active owner of every business the caller belongs to (`10.4b-i`) — what
 * `businessesThatGo` reads to say which businesses go with the account. ⚠️ Not
 * filtered by kind: a kitchen goes too. Roles and activity filtered here, by
 * the policy's own columns (`0001`).
 */
export async function accountOwners(): Promise<OwnerRow[]> {
  const { data, error } = await supabase
    .from(OWNERS_TABLE)
    .select(OWNER_COLUMNS)
    .eq('role', OWNER_ROLE)
    .eq('is_active', true);
  if (error) throw reported(error);
  return (data ?? []) as unknown as OwnerRow[];
}

/**
 * Deletes the caller's account (`5R-c`, `0053`, `0073`). ⚠️ The arguments arrive
 * built by `deleteArgs`, which decides which typed names travel.
 */
export async function deleteMyAccount(args: DeleteArgs): Promise<Deleted> {
  const { data, error } = await supabase.rpc(DELETE_MY_ACCOUNT, args);
  if (error) throw reported(error);
  return deletedFrom(data);
}

/**
 * Tells Apple a person is leaving (`5R-k`). ⚠️ THE ONLY CALL IN THIS FILE THAT
 * IS NOT TO POSTGRES: it goes to the Edge Function `@/api/account` names, with
 * the caller's own session, and the function keeps nothing.
 *
 * ⚠️ IT THROWS LIKE EVERY WRAPPER HERE, AND ITS ONE CALLER CATCHES. A deletion
 * is never refused because Apple, or the function, could not be reached.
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
 * One queued write, sent (5c-ii-a). The four `record_*` functions are one
 * wrapper here rather than four, ⚠️ **and that is not a shortcut**: a flush
 * does not know which kind it is holding until it reads the row, so four
 * wrappers would need a fifth thing to choose between them — which is the
 * mapping `RECORD_RPC` already is, in a module the suite can read (`R13`).
 *
 * ⚠️ IT TAKES ARGUMENTS ALREADY BUILT. `sendArgs` decides the `p_` names, the
 * `occurred_at` fallback and `recorded_offline`; none of those is a decision
 * this file may hold, because no node suite can load it.
 *
 * ⚠️ IT THROWS, like every other wrapper — and `classify` in `@/api/deadletter`
 * is what tells a transient throw from a permanent one.
 */
export async function sendQueuedWrite(
  kind: WriteKind,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const { data, error } = await supabase.rpc(RECORD_RPC[kind], args);
  if (error) throw reported(error);
  return data;
}

/**
 * One waiting price, sent (`8i`). ⚠️ The arguments are built by `priceArgs` in
 * `@/api/shelfPrice`, like `sendQueuedWrite`'s by `@/api/flush`; this only sends.
 */
export async function sendShelfPrice(args: Readonly<Record<string, unknown>>): Promise<unknown> {
  const { data, error } = await supabase.rpc(SET_SHELF_PRICE, args);
  if (error) throw reported(error);
  return data;
}

/**
 * One permanently rejected write, dead-lettered and the shelf downgraded with
 * it, in one transaction (5c-iii).
 *
 * ⚠️⚠️ IT IS THE ONLY CALL IN THIS APP THAT MOVES STOCK, and it moves it
 * without anybody choosing a quantity: `0024` derives every movement from a
 * payload a `record_*` function already refused, which is why §2.7's manager
 * fence on stock adjustment is NOT on this grant. The person whose write was
 * rejected is usually a cashier, and §2.6's exception exists for exactly her —
 * a fence here would refuse the report in its commonest case.
 *
 * ⚠️ IT TAKES ARGUMENTS ALREADY BUILT, like `sendQueuedWrite`. `reportArgs`
 * decides the `p_` names, hands the payload over UNTOUCHED so `0026` can replay
 * it, and reads the location out of it by name; none of those is a decision
 * this file may hold, because no node suite can load it.
 *
 * ⚠️ IT THROWS, and `createFlusher` reads a throw here as a failed REPORT — the
 * row goes back to `pending` rather than to `dead`. A row marked dead with no
 * `failed_write` row behind it is the one outcome in the whole queue that loses
 * a sale outright.
 */
export async function reportFailedWrite(
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const { data, error } = await supabase.rpc(RECORD_FAILED_WRITE, args);
  if (error) throw reported(error);
  return data;
}

/**
 * The shop's catalog, in ONE round trip: every variant, its family, and
 * whatever price is in force TODAY. Plan task 5d-i, and the first read in this
 * app that is about what a shop sells rather than who works in it.
 *
 * ⚠️⚠️ THE DATE IS THE DEVICE'S AND IT IS COMPUTED HERE RATHER THAN SENT BY
 * THE SERVER, because there is no server call in this app that knows what day
 * it is where the shop stands. `isoDay` takes the LOCAL day for the reason its
 * own comment gives; a UTC day would move a price change half an afternoon
 * early in Mexico.
 *
 * ⚠️ THE WINDOW IS TWO FILTERS ON AN EMBEDDED RESOURCE, not one on a range
 * column — `valid_period=cs.<date>` is a 400, measured. `effective_from` is
 * narrowed with `lte` and the open end with an `or`, both scoped to
 * `price_list` through `referencedTable`, so the variant rows themselves are
 * untouched: a product with no price still comes back, with an empty array,
 * which is what C3.12's dash is drawn from.
 *
 * ⚠️ THE ORDER IS THE DATABASE'S (`order=name`), and nothing re-sorts it on the
 * phone — see `catalogFrom`.
 */
export async function catalogVariants(shopId: string): Promise<VariantRow[]> {
  const today = isoDay(new Date());
  const { data, error } = await shopRows('product_variant', CATALOG_SELECT, shopId)
    .lte(`${PRICE_TABLE}.${PRICE_STARTS_COLUMN}`, today)
    .or(priceEndsAfter(today), { referencedTable: PRICE_TABLE })
    .order(CATALOG_ORDER_COLUMN);
  if (error) throw reported(error);
  return (data ?? []) as unknown as VariantRow[];
}

/**
 * The ten units, and the factors that turn one into another.
 *
 * ⚠️ `unit_read_all` IS `using (true)` (`0001`) — the table is global reference
 * data with no workspace column, because factors are physics. So this read is
 * the one in this app that is not fenced by tenancy, and that is the policy's
 * decision rather than an oversight here.
 *
 * ⚠️ IT IS A SEPARATE QUERY AND NOT AN EMBED, deliberately. `product_variant`
 * has four unit columns and PostgREST would need a hint for each; ten rows that
 * change once a migration are better cached under their own key than fetched
 * once per variant.
 */
export async function catalogUnits(): Promise<UnitRow[]> {
  const { data, error } = await supabase.from('unit').select(UNIT_COLUMNS);
  if (error) throw reported(error);
  return (data ?? []) as unknown as UnitRow[];
}

/**
 * Today's sale documents — the read §2.8's Home row has asked for since the ADR
 * was written and no line in this app has ever performed. Plan task `5d-iv-a`.
 *
 * ⚠️⚠️ THE DAY BOUNDARY IS THE DEVICE'S AND IT IS COMPUTED HERE RATHER THAN SENT
 * BY THE SERVER, exactly as `catalogVariants` above computes the price window's
 * date and for the same reason: no call in this app knows what day it is where
 * the shop stands. ⚠️ `today.ts`'s header is where the harder half of that lives
 * — `0012` put the shop's zone on `location`, and reading it would need
 * `Intl.DateTimeFormat`, which `R5` and `R10` both refuse until somebody has put
 * it on an iPhone and an Android and looked.
 *
 * ⚠️ ONE FILTER AND NO UPPER BOUND, WHICH IS THE SCHEMA'S DOING RATHER THAN AN
 * OVERSIGHT. `0003` clamps `occurred_at` to `[now() - 72h, now()]`, so no row can
 * be in the future and `gte` alone is the whole window.
 *
 * ⚠️ NO `location_id` FILTER, AND THAT IS THE POLICY'S DECISION RATHER THAN
 * THIS FILE'S. `sale_select` (`0003`) is
 * `workspace_id in (select my_workspaces()) and location_id in (select my_locations())`,
 * so a cashier already reads her own store and a manager reads every store she
 * covers — which is *"the shop's takings today"*, the reading §2.8 asks for.
 * C1.5 makes both pilot shops one location each, so today the two are the same
 * question.
 */
export async function todaySales(shopId: string): Promise<SaleRow[]> {
  const { data, error } = await shopRows('sale', SALE_COLUMNS, shopId)
    .gte(TODAY_COLUMN, dayStartISO(new Date()));
  if (error) throw reported(error);
  return (data ?? []) as unknown as SaleRow[];
}

/**
 * THE SHOP MAKING A PRODUCT — three rows, in the order `WRITE_ORDER` gives, and
 * the only write in this app that is three round trips rather than one RPC.
 * Plan task `5e-i`.
 *
 * ⚠️⚠️ IT RETURNS AN OUTCOME AND DOES NOT THROW, WHICH IS THE OPPOSITE OF EVERY
 * OTHER FUNCTION IN THIS FILE, AND THE REASON IS THAT THERE IS NO TRANSACTION.
 * This file's own header says a wrapper throws so TanStack can decide `isError`
 * from a rejected promise — true of a single call, where failure means nothing
 * happened. Here failure can mean two rows landed and one did not, and a thrown
 * error carries no room for the ids that did. `CreateOutcome` is that room, and
 * `retryDraft` is what the next attempt needs out of it.
 *
 * ⚠️ THE ARITHMETIC IS `@/api/catalogWrite`'s AND NOT THIS FILE'S (`R3`, `R13`):
 * the peso figure, the fan-out and the row shapes all arrive from the module
 * `app/test/api-catalog-write.test.ts` can load. What is left here are the three
 * lines that talk.
 *
 * ⚠️ THE TABLES ARE READ OUT OF `WRITE_ORDER` BY INDEX rather than spelled
 * three times, so the order this file posts in is the order that array claims —
 * which is what `docs/checks/5e-i-catalog-write-contract.sh` drives against a
 * real PostgREST.
 */
export async function createProduct(
  workspaceId: string,
  draft: ProductDraft,
  factors: UnitFactors,
  // ⚠️ THE BASES COME FROM THE SAME UNIT READ AS THE FACTORS, and they are what
  // `base_unit_code` is written from as of 2026-09-24. See `unitColumns`: the
  // form used to write the picked unit into all four columns, and every product
  // it made was refused by `record_sale` for it.
  bases: UnitBases,
  now: Date = new Date(),
): Promise<CreateOutcome> {
  const [FAMILY, VARIANT, PRICE] = WRITE_ORDER;

  // ⚠️⚠️ THE PRICE IS WORKED OUT BEFORE ANYTHING IS WRITTEN, AND THE ORDER OF
  // THESE LINES IS THE DIFFERENCE BETWEEN NO PRODUCT AND A PRICELESS ONE BY
  // ACCIDENT. `pricePerBase` answers null when the figure will not convert —
  // which includes the case where the `unit` read has not landed and `factors`
  // is empty — and computing it AFTER the two inserts would leave a real
  // product on Productos wearing C3.12's dash, created by a phone that never
  // had the factors to price it. That is now indistinguishable on the shelf
  // from a product the shopkeeper MEANT to leave priceless, which is exactly
  // why it has to be caught here rather than there.
  //
  // ⚠️⚠️ AN OMITTED PRICE IS NOT THAT, AND THE TWO ARE TOLD APART BY
  // `priceOmitted` RATHER THAN BY A NULL — the owner's ruling of 2026-09-22.
  // An empty box is a two-row create; a box holding something unreadable is a
  // draft `checkProduct` refuses at the form and this refuses again here,
  // reporting the FIRST step so `retryDraft` carries nothing forward and
  // nothing was written.
  const omitted = priceOmitted(draft.pricePesos);
  const centavos = omitted ? null : parsePesos(draft.pricePesos);
  const perBase =
    centavos === null ? null : pricePerBase(centavos, factors[draft.unitCode] ?? '');
  if (!omitted && perBase === null) {
    return { ok: false, failed: FAMILY, familyId: null, variantId: null, error: null };
  }

  let familyId = draft.familyId;

  if (familyId === null) {
    const { data, error } = await supabase
      .from(FAMILY)
      .insert(familyRow(workspaceId, draft.familyName))
      .select(INSERT_RETURNING)
      .single();
    if (error) {
      return { ok: false, failed: FAMILY, familyId: null, variantId: null, error: reported(error) };
    }
    familyId = (data as { id: string }).id;
  }

  const variant = await supabase
    .from(VARIANT)
    .insert(variantRow(workspaceId, familyId, draft, bases))
    .select(INSERT_RETURNING)
    .single();
  if (variant.error) {
    return {
      ok: false,
      failed: VARIANT,
      familyId,
      variantId: null,
      error: reported(variant.error),
    };
  }
  const variantId = (variant.data as { id: string }).id;

  // ⚠️⚠️ THE THIRD ROW IS NOT POSTED AT ALL WHEN THE SHOPKEEPER LEFT THE BOX
  // EMPTY, AND THAT IS THE RULING RATHER THAN AN OPTIMISATION. A `price_list`
  // row of zero is a price the owner SET and sells at; no row is a question
  // nobody has answered — C3.12 makes them render differently on purpose, and
  // posting `0.000000` here would quietly answer the question on his behalf at
  // the one moment he deliberately declined to.
  //
  // ⚠️ WHAT NO INSTRUMENT IN THIS REPOSITORY CAN SEE (`R9`), named here rather
  // than left to be discovered: that this branch posts TWO rows and not three.
  // No suite can load this file, and the contract check builds its own bodies
  // out of the column lists rather than calling this function — so *the app
  // omits the price row* is checkable only by creating a product with an empty
  // price on a real phone and seeing C3.12's dash under it. Routed to `5e-ii`,
  // where the owner has the form in his hand.
  if (perBase !== null) {
    const { error } = await supabase
      .from(PRICE)
      .insert(priceRow(workspaceId, variantId, perBase, isoDay(now)))
      .select(INSERT_RETURNING)
      .single();
    if (error) {
      return { ok: false, failed: PRICE, familyId, variantId, error: reported(error) };
    }
  }

  return { ok: true, familyId, variantId, priced: perBase !== null };
}

/** How many rows one request carries: a list of a thousand products goes in a few. */
const FILAS_POR_ENVIO = 200;

/**
 * Many new products at once, from her own list (card wera-mx/pendientes#61, `@/api/suLista`).
 *
 * ⚠️ SENDING THE SAME `altas` AGAIN IS SAFE AND IS THE RETRY: a row whose id is already there is left as it
 * is. A cut between the lists leaves aisles nobody sees or products without a price, and the second try, or
 * the same list pasted another day, completes them.
 */
export async function createProducts(altas: Altas): Promise<void> {
  const [FAMILY, VARIANT, PRICE] = WRITE_ORDER;
  const envios: readonly (readonly [string, readonly { readonly id: string }[]])[] = [
    [FAMILY, altas.familias],
    [VARIANT, altas.productos],
    [PRICE, altas.precios],
  ];
  for (const [tabla, filas] of envios) {
    for (let at = 0; at < filas.length; at += FILAS_POR_ENVIO) {
      const { error } = await supabase
        .from(tabla)
        .upsert(filas.slice(at, at + FILAS_POR_ENVIO), { onConflict: INSERT_RETURNING, ignoreDuplicates: true });
      if (error) throw reported(error);
    }
  }
}

/** The names a new product cannot take or should join: every aisle, and the products put away. */
export async function takenNames(shopId: string): Promise<TakenNames> {
  const [familias, retirados] = await Promise.all([
    shopRows('product_family', 'id,name', shopId),
    shopRows('product_variant', 'name', shopId).eq('is_active', false),
  ]);
  if (familias.error) throw reported(familias.error);
  if (retirados.error) throw reported(retirados.error);
  return {
    familias: (familias.data ?? []) as unknown as TakenNames['familias'],
    retirados: ((retirados.data ?? []) as unknown as { name: string }[]).map((row) => row.name),
  };
}

/**
 * One variant's two set-once figures, for the form that changes them. Plan task
 * `5e-iii-b`.
 *
 * ⚠️⚠️ IT EXISTS SO THE IVA BOX IS NOT BLIND. `variantSettings` sends no column
 * for a box nobody typed into, so an empty form cannot overwrite anything — but
 * a shopkeeper still has to be able to SEE what the IVA and the pack size are
 * before deciding to leave them alone, and `VARIANT_COLUMNS` in `@/api/catalog`
 * carries neither. Widening that read would pay for two columns on every load of
 * Productos, for ~100 products (C8.3), to serve one screen.
 *
 * ⚠️ `.maybeSingle()` AND NOT `.single()`, WHICH IS THE OPPOSITE CALL FROM EVERY
 * PATCH IN THIS SECTION AND FOR THE REASON THAT MAKES THOSE RIGHT. On a patch,
 * zero rows is the fence arriving through a `using` clause and must become an
 * error an app can act on; on a READ there is no fence — `product_variant_select`
 * is the whole shop — so zero rows means the catalog moved under the screen, and
 * a form that refused to open over it would be worse than one that simply shows
 * no current figures.
 */
export async function variantSettingsRow(variantId: string): Promise<VariantSettingsRow | null> {
  const { data, error } = await supabase
    .from(VARIANT_TABLE)
    .select(VARIANT_EDIT_COLUMNS)
    .eq('id', variantId)
    .maybeSingle();
  if (error) throw reported(error);
  return (data ?? null) as unknown as VariantSettingsRow | null;
}

/**
 * A rename, the two settings, or a retirement — one patch, one answer.
 *
 * ⚠️⚠️ ONE PATCH PER CALL AND NOT ONE BODY FOR ALL THREE, which is
 * `catalogEdit`'s recorded decision rather than a shape this function chose: a
 * rename can be refused `23505` while the tax rate beside it was fine, and one
 * refusal for two unrelated edits sends a shopkeeper to fix the thing that was
 * right.
 *
 * ⚠️ IT THROWS RATHER THAN ANSWERING AN OUTCOME, which is the opposite of
 * `createProduct` one function up and is the right shape here for the reason that
 * one is not: a single call either happened or did not, so there is no partial
 * state to carry and nothing for a retry to know. ⚠️ A price is not changed here
 * at all since `8i`: it waits on the phone and `sendShelfPrice` sends it, so a
 * change can no longer half-happen.
 */
export async function patchVariant(
  variantId: string,
  patch: NamePatch | SettingsPatch | ActivePatch | FamilyPatch | ImagePatch | PackPatch,
): Promise<void> {
  const { error } = await supabase
    .from(VARIANT_TABLE)
    .update(patch)
    .eq('id', variantId)
    .select(UPDATE_RETURNING)
    .single();
  if (error) throw reported(error);
}

// ============================================================================
// WHO THE SHOP BUYS FROM, AND WHAT THEY CHARGED. Plan task `5g-i`.
// ============================================================================

/**
 * The provider directory — every row, retired ones included.
 *
 * ⚠️ NO `is_active` FILTER IN THE QUERY, and that is `catalogVariants`' own
 * arrangement: `provider_select` does not filter either, so the rule belongs in
 * `providersFrom` where `app/test/api-providers.test.ts` reads it rather than in
 * this file, which no suite can load.
 *
 * ⚠️ THE ORDER IS THE DATABASE'S — `order=name`. `providersFrom` promotes the
 * generic row to the front and re-sorts nothing, for the reason `catalogFrom`
 * gives: a second sort here is a second answer to *which comes first*, decided
 * by whatever collation Hermes has rather than the one Postgres applied.
 */
export async function shopProviders(shopId: string): Promise<ProviderRow[]> {
  // ⚠️ `10.4b-ii`: THE OPEN SHOP'S ALONE. Every business has its own generic
  // supplier under the same name, so `order=name` leaves two in no order, and
  // `defaultProvider` — Comprar's default — takes the first: when it was the
  // kitchen's, `record_purchase` refused the delivery.
  const { data, error } = await shopRows('provider', PROVIDER_COLUMNS, shopId)
    .order(PROVIDER_ORDER_COLUMN);
  if (error) throw reported(error);
  return (data ?? []) as unknown as ProviderRow[];
}

/**
 * What ONE provider has charged, per variant — `0008`'s view, filtered to the
 * relationship Comprar is currently about.
 *
 * ⚠️⚠️ THE FILTER IS THE WHOLE POINT AND IT IS NOT AN OPTIMISATION. §2.8: a
 * supplier price is a fact about a relationship, so reading every provider's
 * memory and picking in TypeScript would put the other providers' prices on the
 * phone, one refactor away from prefilling with one of them. **The row that must
 * never reach this screen does not leave the database.**
 *
 * ⚠️ THE ENCARGADO'S AND THE DUEÑO'S READ. The view is `security_invoker`, so since
 * `0122` it answers an Empleado her own deliveries alone: she asks `rememberedCosts`.
 */
export async function providerMemory(providerId: string): Promise<MemoryRow[]> {
  const { data, error } = await supabase
    .from(MEMORY_TABLE)
    .select(MEMORY_COLUMNS)
    .eq(MEMORY_PROVIDER_COLUMN, providerId);
  if (error) throw reported(error);
  return (data ?? []) as unknown as MemoryRow[];
}

/**
 * The same memory for an EMPLEADO (`0122`, card wera-mx/pendientes#51): what the provider last
 * charged per product, without the deliveries behind it, so Comprar still offers her a price
 * the shop knows.
 */
export async function rememberedCosts(shopId: string, providerId: string): Promise<MemoryRow[]> {
  const { data, error } = await supabase.rpc(MEMORY_FUNCTION, memoryArgs(shopId, providerId));
  if (error) throw reported(error);
  if (!Array.isArray(data)) throw new Error(`${MEMORY_FUNCTION} answered something that is not a list`);
  return data as MemoryRow[];
}

/**
 * ⚠️ `8g`: EVERY DELIVERY LINE SINCE `since`, for Inicio's *Ahorro en compras* —
 * Costos' read over every product at once, bounded on the delivery's day
 * through the inner embed, newest first and paged, because eight weeks of lines
 * is not a screenful and PostgREST truncates at `max_rows` without saying so.
 * RLS scopes it as it scopes Costos (`0040`).
 */
export async function purchaseLinesSince(shopId: string, since: string): Promise<SavingsLineRow[]> {
  const rows: SavingsLineRow[] = [];
  for (let from = 0; ; from += SAVINGS_PAGE) {
    const { data, error } = await shopRows(COSTS_TABLE, SAVINGS_COLUMNS, shopId)
      .gte(SAVINGS_SINCE_COLUMN, since)
      .order(COSTS_ORDER, { ascending: COSTS_ORDER_ASCENDING })
      .order(SAVINGS_TIEBREAK)
      .range(from, from + SAVINGS_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as SavingsLineRow[];
    rows.push(...page);
    if (page.length < SAVINGS_PAGE) return rows;
  }
}

/**
 * Every delivery of ONE product, with the document that carries its date and its
 * counterparty — the rows `Costos` draws. Plan task `5g-iii`.
 *
 * ⚠️⚠️ ONE ROUND TRIP, AND THE JOIN IS THE DATABASE'S. `purchase_line` has no
 * date of its own, so a client that read the lines and then read their documents
 * would make two requests in a shop that is offline half the day — and the
 * second one is the one that would fail, leaving prices on screen with no dates
 * under them. `COSTS_COLUMNS` embeds `purchase!inner(…)` over a **composite**
 * foreign key, which was driven against a real PostgREST before this module was
 * written; see that constant.
 *
 * ⚠️ THE ORDER IS THE DATABASE'S TOO — `COSTS_ORDER`, on the EMBEDDED
 * `occurred_at`. `costsFrom` reverses it once for the chart's direction and
 * re-sorts nothing, the rule `catalogFrom` and `providersFrom` both wrote down:
 * a second sort in this runtime is a second answer to *which came first*,
 * decided by whatever collation Hermes has rather than the one Postgres applied.
 *
 * ⚠️ NO LOCATION FILTER, AND THAT IS §2.9's DEFAULT RATHER THAN AN OMISSION —
 * *"consolidated by default, with a location filter"*. RLS scopes the read:
 * `0040` dropped the role gate from `purchase_select` and `purchase_line_select`
 * and **kept `my_locations()`**, so a manager scoped to one store sees that
 * store's deliveries by policy and not by a setting.
 */
export async function variantCosts(variantId: string): Promise<CostLineRow[]> {
  const { data, error } = await supabase
    .from(COSTS_TABLE)
    .select(COSTS_COLUMNS)
    .eq(COSTS_VARIANT_COLUMN, variantId)
    // ⚠️ THE COLUMN-EXPRESSION SPELLING AND NEVER `{ referencedTable }` — the
    // second one sorts the embedded row inside each parent, which for a to-one
    // embed is nothing at all and leaves the parent order to the planner. See
    // `COSTS_ORDER`.
    .order(COSTS_ORDER, { ascending: COSTS_ORDER_ASCENDING });
  if (error) throw reported(error);
  return (data ?? []) as unknown as CostLineRow[];
}

/**
 * Every product's daily sales since `since`, for Números, Inicio and a product's
 * card. Plan tasks `7a` and `12.2`.
 *
 * ⚠️⚠️ ONE REQUEST, AND IT USED TO BE EIGHTEEN PAGES. It paged
 * `product_velocity_daily` because PostgREST truncates a set of rows at
 * `max_rows` without saying so — and on a shop with six months of history each
 * page took longer than the database lets a phone wait (`12.1`, measured on the
 * demo shop). `daily_sales` (`0095`) answers the same rows as ONE json value,
 * which nothing truncates. See `SALES_FUNCTION`.
 *
 * ⚠️ THE SHOP IS AN ARGUMENT, NOT A FILTER (`shopRows`' rule kept by other
 * means): the function reads only `p_workspace_id`'s rows, and
 * `app/test/api-shop-scope.test.ts` holds this read to the open shop.
 *
 * ⚠️ NO LOCATION FILTER AND NO ROLE HERE: the function answers for who asks. Since `0122` an
 * Empleado gets how many times each product sold, which is Vender's order, and only her own
 * quantities and pesos.
 *
 * ⚠️ AN ANSWER THAT IS NOT A LIST IS A FAILURE, NOT *NO SALES*: the screen says
 * the read failed and can be tried again, rather than drawing an empty six months.
 */
export async function shopSales(shopId: string, since: string): Promise<SalesRow[]> {
  const { data, error } = await supabase.rpc(SALES_FUNCTION, salesArgs(shopId, since));
  if (error) throw reported(error);
  if (!Array.isArray(data)) throw new Error(`${SALES_FUNCTION} answered something that is not a list`);
  return data as SalesRow[];
}

/**
 * Every header of one kind of document whose `occurred_at` falls in a window,
 * oldest first. Plan task `8g` — Números' *Tu mes* and *Descubre*.
 *
 * ⚠️ IT PAGES: a busy month of sales is more than `max_rows`, and PostgREST
 * truncates a set of rows without saying so. The order is total —
 * the time, then the id.
 * ⚠️ NO LOCATION FILTER AND NO ROLE: the three tables' own policies scope a
 * cashier to her stores (`0003`), and purchase headers are hers since `0040`.
 * ⚠️ `to` IS EXCLUSIVE, and `null` means *until now*.
 */
export async function documentsBetween<T>(
  shopId: string,
  table: string,
  columns: string,
  from: string,
  to: string | null,
): Promise<T[]> {
  const rows: T[] = [];
  for (let at = 0; ; at += MONTH_PAGE) {
    let query = shopRows(table, columns, shopId).gte(MONTH_TIME_COLUMN, from);
    if (to !== null) query = query.lt(MONTH_TIME_COLUMN, to);
    const { data, error } = await query
      .order(MONTH_TIME_COLUMN, { ascending: true })
      .order(MONTH_TIEBREAK, { ascending: true })
      .range(at, at + MONTH_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < MONTH_PAGE) return rows;
  }
}

/**
 * Every reversal of one kind made since `from` — which document each undoes.
 *
 * ⚠️ FROM THE WINDOW'S FIRST DAY TO NOW, NOT TO THE WINDOW'S END: a delivery of
 * September voided in October is undone, and `standing` (`@/api/month`) has to
 * see that void to leave it out of September (`8p`).
 */
export async function reversalsSince(shopId: string, table: string, from: string): Promise<ReversalRow[]> {
  const rows: ReversalRow[] = [];
  for (let at = 0; ; at += MONTH_PAGE) {
    const { data, error } = await shopRows(table, REVERSAL_COLUMN, shopId)
      .not(REVERSAL_COLUMN, 'is', null)
      .gte(MONTH_TIME_COLUMN, from)
      .order(MONTH_TIME_COLUMN, { ascending: true })
      .order(MONTH_TIEBREAK, { ascending: true })
      .range(at, at + MONTH_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as ReversalRow[];
    rows.push(...page);
    if (page.length < MONTH_PAGE) return rows;
  }
}

/**
 * One side of one product's price history — every day it traded, oldest first.
 * Plan task `7b`.
 *
 * ⚠️ IT PAGES (`max_rows` truncates a set silently), over `(day, location_id)` — the view's whole
 * grain once the variant is fixed, so the order is total. ⚠️ THE WHOLE HISTORY,
 * NOT A WINDOW: a card's baseline is the last price on or before its window
 * opened, however long ago that was (`asOfDay` in `@/api/prices`). A product
 * trades at most once a day per store, so a year is at most a page.
 *
 * ⚠️ `gt.0` ON THE QUANTITY, NOT ON `line_count`: the sale view is a spine, and a
 * day holding only a reversal nets negative and is not a price (see the header of
 * `@/api/prices`). No role and no location filter — RLS scopes both views.
 */
async function priceSide(
  view: string,
  columns: string,
  traded: string,
  variantId: string,
): Promise<PriceRow[]> {
  const rows: PriceRow[] = [];
  for (let from = 0; ; from += PRICE_PAGE) {
    let query = supabase
      .from(view)
      .select(columns)
      .eq(PRICE_VARIANT_COLUMN, variantId)
      .gt(traded, 0)
      .order(PRICE_DAY_COLUMN, { ascending: true });
    for (const column of PRICE_TIEBREAK) query = query.order(column, { ascending: true });
    const { data, error } = await query.range(from, from + PRICE_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as PriceRow[];
    rows.push(...page);
    if (page.length < PRICE_PAGE) return rows;
  }
}

/** Both sides of one product's prices, read side by side. Plan task `7b`. */
/**
 * One supplier's delivery lines since `since`, newest first — her page's *Lo que
 * te trae* (`8g`). ⚠️ Pages over a TOTAL order (the parent's time, then the
 * line's id) and stops at the first short page, `documentsBetween`'s reason.
 * ⚠️ The filters are on the EMBEDDED document, which `!inner` turns into a
 * filter on the line — a line of another supplier is never sent.
 */
export async function supplierLines(providerId: string, since: string): Promise<SupplierLine[]> {
  const rows: SupplierLine[] = [];
  for (let at = 0; ; at += MONTH_PAGE) {
    const { data, error } = await supabase
      .from(SUPPLIER_LINE_TABLE)
      .select(SUPPLIER_LINE_COLUMNS)
      .eq(SUPPLIER_LINE_PROVIDER, providerId)
      .gte(SUPPLIER_LINE_TIME, since)
      .order(SUPPLIER_LINE_ORDER, { ascending: false })
      .order(SUPPLIER_LINE_TIEBREAK, { ascending: false })
      .range(at, at + MONTH_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as SupplierLine[];
    rows.push(...page);
    if (page.length < MONTH_PAGE) return rows;
  }
}

/**
 * Every product's delivery price per day since `since` — Números' *lo que más
 * subió* (`8g`, round 3). ⚠️ Pages over a TOTAL order and stops at the first
 * short page, `documentsBetween`'s reason; ⚠️ drops a day that only cancelled a
 * delivery, `priceSide`'s filter.
 */
export async function purchasePricesSince(shopId: string, since: string, columns: string = RISE_COLUMNS): Promise<RiseRow[]> {
  const rows: RiseRow[] = [];
  for (let at = 0; ; at += MONTH_PAGE) {
    let query = shopRows(PURCHASE_PRICE_VIEW, columns, shopId)
      .gt(PURCHASE_PRICE_TRADED_COLUMN, 0)
      .gte(PRICE_DAY_COLUMN, since);
    for (const column of RISE_ORDER.split(',')) query = query.order(column, { ascending: true });
    const { data, error } = await query.range(at, at + MONTH_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as RiseRow[];
    rows.push(...page);
    if (page.length < MONTH_PAGE) return rows;
  }
}

export async function variantPriceHistory(variantId: string): Promise<PriceRows> {
  const [venta, compra] = await Promise.all([
    priceSide(SALE_PRICE_VIEW, SALE_PRICE_COLUMNS, SALE_PRICE_TRADED_COLUMN, variantId),
    priceSide(PURCHASE_PRICE_VIEW, PURCHASE_PRICE_COLUMNS, PURCHASE_PRICE_TRADED_COLUMN, variantId),
  ]);
  return { venta, compra };
}

/**
 * Every line of every sale, delivery and write-off in one month, for the file
 * Números hands over. Plan task `7d`.
 *
 * ⚠️⚠️ IT PAGES: a month is not bounded by what a screen
 * shows, and PostgREST truncates at `max_rows` without saying so. `EXPORT_PAGE`
 * over a TOTAL order, stopping at the first short page.
 *
 * ⚠️ A CASHIER GETS ZERO ROWS AND NO ERROR — `0033`'s body predicate. The screen
 * never asks on her behalf (`canExport`), so an empty answer here means the month
 * really was empty.
 */
export async function monthRows(shopId: string, month: string): Promise<ExportRow[]> {
  const { from, to } = monthRange(month);
  const rows: ExportRow[] = [];
  for (let at = 0; ; at += EXPORT_PAGE) {
    let query = shopRows(EXPORT_VIEW, EXPORT_COLUMNS, shopId)
      .gte(EXPORT_DAY_COLUMN, from)
      .lt(EXPORT_DAY_COLUMN, to)
      .order(EXPORT_DAY_COLUMN, { ascending: true });
    for (const column of EXPORT_TIEBREAK) query = query.order(column, { ascending: true });
    const { data, error } = await query.range(at, at + EXPORT_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as ExportRow[];
    rows.push(...page);
    if (page.length < EXPORT_PAGE) return rows;
  }
}

/**
 * One shop's month, added up by the database — what the PDF statement prints (`0112`).
 *
 * ⚠️ THE SHOP IS AN ARGUMENT, `shopSales`' arrangement. ⚠️ `null` IS THE FENCE: a cashier's
 * answer, or another shop's. The control is not drawn for her (`canExport`).
 */
export async function monthStatement(shopId: string, month: string): Promise<StatementAnswer | null> {
  const { data, error } = await supabase.rpc(STATEMENT_FUNCTION, statementArgs(shopId, month));
  if (error) throw reported(error);
  return data as StatementAnswer | null;
}

/**
 * The shop's most recent purchase lines, for §2.8's magnitude warning.
 *
 * ⚠️⚠️ NO FILTER AT ALL, WHICH IS THE ONE THING THAT LOOKS LIKE A MISSING
 * ARGUMENT AND IS THE DESIGN. `variantCosts` above takes a variant because
 * `Costos` is a per-product screen; this read backs a guard that fires while a
 * BASKET is being keyed, so a per-variant read would be one round trip per line
 * added — on the screen where a thumb moves fastest and, in the pilot store, the
 * signal is worst. One read, one cache key, every product's median out of it.
 *
 * ⚠️ `limit(MAGNITUDE_LIMIT)` IS WHAT MAKES *trailing* MEAN ANYTHING, and it is
 * only meaningful because of the `.order` above it: the limit slices whatever
 * order the response is in, so an unordered read would take an arbitrary 400
 * lines out of the shop's whole history and call them recent. That order is on
 * an EMBEDDED column over a composite foreign key — see `MAGNITUDE_ORDER`, and
 * `docs/checks/5f.5-magnitude-contract.sh` for the round trip that proves the
 * two compose.
 *
 * ⚠️ NO LOCATION FILTER, for `variantCosts`' reason: the policies keep
 * `my_locations()`. The Encargado's and the Dueño's read; an Empleado asks
 * `usualPurchases`.
 */
export async function shopMagnitude(shopId: string): Promise<MagnitudeRow[]> {
  const { data, error } = await shopRows(MAGNITUDE_TABLE, MAGNITUDE_COLUMNS, shopId)
    // ⚠️ THE COLUMN-EXPRESSION SPELLING AND NEVER `{ referencedTable }` — see
    // `MAGNITUDE_ORDER`, and `COSTS_ORDER` for the measurement behind it.
    .order(MAGNITUDE_ORDER, { ascending: MAGNITUDE_ORDER_ASCENDING })
    .limit(MAGNITUDE_LIMIT);
  if (error) throw reported(error);
  return (data ?? []) as unknown as MagnitudeRow[];
}

/** The same guard for an EMPLEADO: the medians, and no delivery (`0122`; `@/api/magnitude`'s header). */
export async function usualPurchases(shopId: string): Promise<UsualRow[]> {
  const { data, error } = await supabase.rpc(USUAL_FUNCTION, usualArgs(shopId));
  if (error) throw reported(error);
  if (!Array.isArray(data)) throw new Error(`${USUAL_FUNCTION} answered something that is not a list`);
  return data as UsualRow[];
}

/**
 * ONE KIND'S RECENT DOCUMENTS, WITH THEIR LINES — the list `5h-i` found the
 * owner reaching for and this app has never had. Plan task `5h-ii-a`.
 *
 * ⚠️⚠️ THE EMBED IS **TO-MANY** AND OVER A **COMPOSITE** FOREIGN KEY, WHICH IS
 * THE FIRST OF EITHER IN THIS APP. `purchase_line_header_fk` is `(purchase_id,
 * workspace_id, location_id)` → `purchase (id, workspace_id, location_id)`, read
 * from the PARENT this time rather than from the line. Driven against a real
 * PostgREST on 2026-09-26 it answers **200** with the lines as a nested array,
 * every cast field a JSON string, and the parent `limit` counting DOCUMENTS
 * rather than truncating them — `docs/checks/5h-ii-a-documents-contract.sh` is
 * the round trip, and all three of those could have gone the other way.
 *
 * ⚠️⚠️ TWO `.order` CALLS IN TWO DIFFERENT SPELLINGS, AND THAT IS NOT AN
 * INCONSISTENCY. The parent is sorted by its OWN column, so a plain
 * `.order('occurred_at')` is right and `COSTS_ORDER`'s column-expression
 * ceremony is unnecessary. The LINES are sorted with `{ referencedTable }` —
 * the spelling that constant forbids — because that is the one that sorts rows
 * *inside* each parent, which is a silent no-op on a to-one embed and is exactly
 * the job on a to-many one. **See `DOCUMENTS_LINE_ORDER` for why the lines need
 * an order at all: nothing in this schema records the order they were keyed in.**
 *
 * ⚠️ ONE FILTER AND NO UPPER BOUND, `todaySales`' reason: `0003` clamps
 * `occurred_at` to `[now() - 72h, now()]`, so no row is in the future and `gte`
 * alone is the whole window.
 *
 * ⚠️ NO `location_id` FILTER, AND THAT IS THE POLICY'S DECISION RATHER THAN THIS
 * FILE'S. `sale_select` / `sale_line_select` admit any member at their own
 * locations with no role gate (`0003`), and `0040` made the purchase pair match
 * — so a cashier reads her own store's documents and nobody else's, **by policy
 * and not by a predicate anyone here can get wrong.**
 *
 * ⚠️ THE WINDOW IS COMPUTED HERE AND NOT IN THE KEY — `documentsKey`'s
 * paragraph: `sinceISO` reads the clock, and a clock in a cache key re-fetches
 * this list on every render.
 */
export async function recentDocuments(shopId: string, kind: DocumentKind): Promise<DocumentRow[]> {
  let query = shopRows(DOCUMENTS_TABLE[kind], DOCUMENTS_COLUMNS[kind], shopId)
    .gte(DOCUMENTS_SINCE_COLUMN, sinceISO(new Date(), DOCUMENTS_DAYS))
    // ⚠️ THE PARENT'S OWN COLUMN, so the plain spelling is the correct one here.
    .order(DOCUMENTS_ORDER, { ascending: DOCUMENTS_ORDER_ASCENDING })
    // ⚠️ THE TIEBREAK, so `5h-ii-b` acts on the row a thumb actually landed on.
    .order(DOCUMENTS_TIEBREAK, { ascending: DOCUMENTS_ORDER_ASCENDING });

  // ⚠️⚠️ ONE `.order` PER KEY, AND A WRITE-OFF NEEDS TWO — `6a-ii-a`. postgrest-js
  // APPENDS to the existing `<relation>.order` parameter when the same
  // `referencedTable` is named again, so this loop produces
  // `waste_reason_line.order=variant_name.asc,reason.asc` in one request.
  // **That behaviour was driven against a real PostgREST rather than read**: the
  // `desc,desc` spelling inverted the result and heap order equalled neither, so
  // the parameter is doing the work. See `DOCUMENTS_WASTE_LINE_ORDER` for why a
  // single key is not enough on waste and is enough on the other two.
  //
  // ⚠️⚠️ `{ referencedTable }` ON PURPOSE — see this function's header and
  // `DOCUMENTS_LINE_ORDER`. This is the spelling `COSTS_ORDER` documents as a
  // trap, and it is the right one for a to-many embed.
  for (const key of lineOrderFor(kind)) {
    query = query.order(key, {
      referencedTable: DOCUMENTS_LINE_TABLE[kind],
      ascending: DOCUMENTS_LINE_ORDER_ASCENDING,
    });
  }

  const { data, error } = await query.limit(DOCUMENTS_LIMIT);
  if (error) throw reported(error);
  return (data ?? []) as unknown as DocumentRow[];
}

/**
 * The line-order keys for one kind, in the order they are applied.
 *
 * ⚠️ IT IS A FUNCTION AND NOT A FOURTH `Record`, because the two answers come
 * from two constants that are shaped differently on purpose — a single string
 * for the kinds whose order is an embedded expression, a list for the one whose
 * keys are the view's own columns. Flattening them into one `Record<…, string[]>`
 * would make `DOCUMENTS_LINE_ORDER` a one-element array everywhere and break the
 * check that reads it as a string.
 */
function lineOrderFor(kind: DocumentKind): readonly string[] {
  return kind === 'waste' ? DOCUMENTS_WASTE_LINE_ORDER : [DOCUMENTS_LINE_ORDER];
}

/**
 * Cancels a document by writing its mirror image. `5h-ii-b`.
 *
 * ⚠️⚠️ NOTHING IS EDITED AND NOTHING IS DELETED, whatever the button said.
 * `void_transaction` (`0021`) inserts a compensating document with negated
 * lines, negated totals and `reversal_of` set, plus one compensating stock
 * movement per original movement against the SAME batch. Both documents stand
 * in the ledger for ever and `documentsFrom` is what makes the pair vanish from
 * `Lo último`.
 *
 * ⚠️ IT IS `security definer` AND THE FENCE IS ITS OWN. A refusal arrives as
 * **`TD003` on an HTTP 400** — measured 2026-09-26 — and `@/api/errors` turns it
 * into *pídele a un encargado*. `mayCorrect` keeps the button off the screen in
 * the one case that needs no clock; everything else is answered here.
 *
 * ⚠️ A REPLAY IS A SUCCESS. `<kind>_one_reversal_idx` makes a document
 * reversible at most once, and a second call answers 200 with
 * `already_recorded: true` and a SHORTER body — which is why `voidedFrom` reads
 * three keys and not five.
 */
export async function voidDocument(
  kind: DocumentKind,
  id: string,
  how: Correction,
): Promise<Voided> {
  const { data, error } = await supabase.rpc(VOID_TRANSACTION, voidArgs(kind, id, how));
  if (error) throw reported(error);
  const voided = voidedFrom(data);
  if (voided === null) {
    throw new Error(`${VOID_TRANSACTION} answered a shape this app does not recognise`);
  }
  return voided;
}

/**
 * ONE supplier, with the three columns Comprar never asks for. Plan task `6b`.
 *
 * ⚠️⚠️ `maybeSingle` AND NOT `single`, WHICH IS THE OPPOSITE CHOICE FROM EVERY
 * WRITE IN THIS FILE AND IS RIGHT FOR THE OPPOSITE REASON. On a PATCH an empty
 * answer IS the fence and `.single()` is what surfaces it. On this READ an empty
 * answer is a supplier retired on another phone — `provider_select` admits every
 * member of the shop, so zero rows here cannot mean *you may not* — and a
 * `PGRST116` for that would be an error thrown at a shopkeeper for a legitimate
 * state. `detailFrom` turns the `null` into the sentence.
 *
 * ⚠️ NO `is_active` FILTER. A retired supplier is unreachable from the list, but a
 * phone holding this screen when another one retires the row must be able to see
 * that it happened rather than read an empty answer as a broken connection.
 */
export async function providerDetail(id: string): Promise<ProviderDetailRow | null> {
  const { data, error } = await supabase
    .from(DIRECTORY_TABLE)
    .select(DETAIL_COLUMNS)
    .eq(DETAIL_ID_COLUMN, id)
    .maybeSingle();
  if (error) throw reported(error);
  return (data ?? null) as unknown as ProviderDetailRow | null;
}

/**
 * A new supplier. One row, one statement — `createProduct`'s three-table dance has
 * no analogue here, because `provider` is one flat table with no price beside it.
 *
 * ⚠️ IT RETURNS THE ID BECAUSE THE LIST SCROLLS TO IT AND BLINKS IT, which is the
 * `?nuevo=` arrangement `producto/nuevo` established and the owner asked for in
 * his own words — *"an intermitent animation"*, and nothing else.
 */
export async function createProvider(row: ProviderInsert): Promise<string> {
  const { data, error } = await supabase
    .from(DIRECTORY_TABLE)
    .insert(row)
    .select(WRITE_RETURNING)
    .single();
  if (error) throw reported(error);
  return (data as { id: string }).id;
}

/**
 * A rename, the three contact columns, or a retirement — one PATCH either way.
 *
 * ⚠️⚠️ `.select().single()` IS LOAD-BEARING AND IS NOT THERE TO RETURN ANYTHING.
 * `provider_update` refuses a cashier through its `using` clause, which makes the
 * row INVISIBLE rather than forbidden: PostgREST answers **200 with `[]`** and a
 * PATCH that asked for nothing back would report success for a write that never
 * happened ([[rls-update-refusal-is-a-200]]). `.single()` turns the empty answer
 * into `PGRST116`, and `providerWriteErrorMessage` maps it. `patchVariant` above
 * carries the identical arrangement for the identical reason.
 */
export async function patchProvider(id: string, patch: ProviderPatch): Promise<void> {
  const { error } = await supabase
    .from(DIRECTORY_TABLE)
    .update(patch)
    .eq(DETAIL_ID_COLUMN, id)
    .select(WRITE_RETURNING)
    .single();
  if (error) throw reported(error);
}

/**
 * A batch of §5's readings, filed for the caller (`0043`). Plan task `5P-a`.
 * Answers how many landed — `0` for a batch the server already had.
 *
 * ⚠️ IT THROWS the PostgREST error as it came, so `@/api/pilot`'s `droppable`
 * can tell a refusal (a code) from the network (none).
 */
export async function sendPilotReadings(
  workspaceId: string,
  readings: readonly Reading[],
  deviceId: string,
  build: string,
): Promise<number> {
  const { data, error } = await supabase.rpc(
    RECORD_PILOT_READINGS,
    pilotSendArgs(workspaceId, readings, deviceId, build),
  );
  if (error) throw reported(error);
  return typeof data === 'number' ? data : 0;
}

/**
 * Every reading filed in one shop since an instant, for the owner's panel.
 * ⚠️ PAGED over a TOTAL order, `monthRows`' reason: PostgREST truncates at
 * `max_rows` and says nothing.
 */
export async function pilotReadingsSince(workspaceId: string, since: string): Promise<PilotRow[]> {
  const rows: PilotRow[] = [];
  for (let at = 0; ; at += PILOT_PAGE) {
    const { data, error } = await supabase
      .from(PILOT_TABLE)
      .select(PILOT_COLUMNS)
      .eq(PILOT_WORKSPACE_COLUMN, workspaceId)
      .gte(PILOT_TIME_COLUMN, since)
      .order(PILOT_TIME_COLUMN, { ascending: true })
      .order(PILOT_TIEBREAK, { ascending: true })
      .range(at, at + PILOT_PAGE - 1);
    if (error) throw reported(error);
    const page = (data ?? []) as unknown as PilotRow[];
    rows.push(...page);
    if (page.length < PILOT_PAGE) return rows;
  }
}

/**
 * Hands the error back, having put a developer's sentence in the console if it
 * is a developer's error.
 *
 * ⚠️ THE CONSOLE AND NEVER THE SCREEN, the rule `AuthProvider` already follows
 * for a failed OAuth round trip: a contract mismatch names a misconfiguration
 * of ours, and the only person who can act on it is not the one holding the
 * phone.
 */
function reported(error: unknown): unknown {
  if (isContractMismatch(error)) {
    const detail = (error as { message?: unknown }).message;
    console.warn(`[api] this app and the database disagree about an RPC: ${String(detail)}`);
  }
  return error;
}
