// ============================================================================
// THE TWO THINGS A SCREEN IS ALLOWED TO ASK ABOUT A SHOP. Plan task 5b-i.
//
// One read and one write, both over `@/api/calls`, both through TanStack Query.
// A screen calls these; nothing anywhere calls `calls.ts` directly, and nothing
// at all calls `supabase` (ADR-035 §2.11).
//
// ⚠️ THE READ IS ALSO A NAVIGATION INPUT, WHICH IS WHY `useMembership` EXISTS
// SEPARATELY. `guard.ts` decides where a signed-in person with no shop belongs;
// it takes `Membership` as a value and knows nothing about queries. This hook is
// the adapter between the two, and the decision it makes — "not back yet" is
// `unknown` and never `none` — is `membershipFrom`'s, in a file the suite reads.
//
// ⚠️ THE QUERY IS DISABLED WHEN THERE IS NO SESSION, and that is not an
// optimisation. `workspace_select` is `id in (select public.my_workspaces())`
// and `my_workspaces()` reads `auth.uid()`, so an anonymous read does not fail
// — IT SUCCEEDS AND RETURNS ZERO ROWS. Running it signed out would therefore
// cache a truthful-looking "belongs to no shop" against the next person to sign
// in on this phone.
// ============================================================================

import { TAKEN_NAMES_KEY } from '@/api/suLista';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { apiErrorKey, apiErrorMessage, type ApiMessageKey } from '@/api/errors';
import {
  CATALOG_KEY,
  UNITS_KEY,
  catalogFrom,
  isoDay,
  search,
  unitBasesFrom,
  unitFactorsFrom,
  type UnitBases,
  type CatalogEntry,
  type UnitFactors,
} from '@/api/catalog';
import {
  WRITE_ORDER,
  type CreateOutcome,
  type ProductDraft,
} from '@/api/catalogWrite';
import {
  SAVINGS_WEEKS_BACK,
  costsFrom,
  costsKey,
  savingsKey,
  weekSavings,
  weekStartOf,
  type Costs,
} from '@/api/costs';
import {
  DOCUMENTS_TABLE,
  documentsFrom,
  documentsKey,
  type DocumentKind,
  type Documents,
  type ShopDocument,
} from '@/api/documents';
import {
  MAGNITUDE_KEY,
  NOTHING_TYPICAL,
  typicalFrom,
  usualFrom,
  type Typicals,
} from '@/api/magnitude';
import {
  HOURS_WINDOW_DAYS,
  MONTH_PURCHASE_COLUMNS,
  MONTH_WASTE_COLUMNS,
  SALE_TIME_COLUMNS,
  dayStartOf,
  daysBefore,
  hoursOf,
  risesKey,
  risesSince,
  ticketOf,
  monthPurchases,
  monthPurchasesKey,
  monthWaste,
  monthWasteKey,
  saleHoursKey,
  type Hours,
  type Locked,
  type ReversalRow,
  type RiseRow,
  type Ticket,
  type MonthPurchases,
  type MonthWaste,
  type PurchaseHead,
  type SaleHead,
  type WasteHead,
} from '@/api/month';
import { supplierHeadsKey, supplierLinesKey, supplierSince, type SupplierLine } from '@/api/providerPage';
import { monthShift } from '@/api/monthExport';
import { salesFrom, salesKey, salesSince, type Sales } from '@/api/sales';
import { thrownProducts, type ThrownProduct } from '@/api/semana';
import { pricesFrom, pricesKey, type Prices } from '@/api/prices';
import { canRead, pilotKey, pilotSince, type PilotRow } from '@/api/pilot';
import { statementFrom, statementKey, type StatementRead } from '@/api/estado';
import {
  canExport,
  exportFrom,
  exportKey,
  type MonthExport,
} from '@/api/monthExport';
import {
  PROVIDERS_KEY,
  memoryKey,
  providersFrom,
  quotesFor,
  type MemoryRow,
  type Provider,
} from '@/api/providers';
import {
  detailFrom,
  providerKey,
  type ProviderDetail,
  type ProviderInsert,
  type ProviderPatch,
} from '@/api/providerDirectory';
import type { Quotes } from '@/cart/cart';
import {
  EDIT_ORDER,
  VARIANT_EDIT_KEY,
  type ActivePatch,
  type FamilyPatch,
  type EditOutcome,
  type EditPlan,
  type NamePatch,
  type PackPatch,
  type SettingsPatch,
  type VariantSettingsRow,
} from '@/api/catalogEdit';
import { LAST_COST_COLUMNS, costsSince, lastCostsKey, ultimosCostos } from '@/api/priceTable';
import { withWaitingPrices } from '@/api/shelfPrice';
import {
  COLLECTION_KEY,
  STORE_ADDRESS_KEY,
  POSTAL_CODE_SHAPE,
  collectionErrorMessage,
  photoPath,
  reachesKey,
  type AddressForm,
  type CollectionDraft,
  type CollectionRequest,
  type StoreAddress,
} from '@/api/collection';
import {
  cancelCollection,
  collectionReaches,
  collectionRequests,
  requestCollection,
  uploadMermaPhoto,
  uploadProductPhoto,
  photoRequest,
  setFirstStoreAddress,
  setStoreAddress,
  storeAddresses,
  deleteMyAccount,
  accountOwners,
  revokeApple,
  approveRequest,
  catalogTemplate,
  setMainGiro,
  setPricesIncludeTax,
  setMemberRole,
  catalogUnits,
  catalogVariants,
  createInvite,
  createProduct,
  createProducts,
  takenNames,
  createProvider,
  importCatalog,
  myAccessRequests,
  myWorkspaces,
  onboardWorkspace,
  patchProvider,
  patchVariant,
  pendingAccessRequests,
  pilotReadingsSince,
  providerDetail,
  providerMemory,
  rememberedCosts,
  purchaseLinesSince,
  recentDocuments,
  redeemInvite,
  requestAccess,
  setMyDisplayName,
  shopMagnitude,
  shopSales,
  usualPurchases,
  documentsBetween,
  purchasePricesSince,
  supplierLines,
  reversalsSince,
  monthRows,
  monthStatement,
  shopProviders,
  todaySales,
  variantCosts,
  variantPriceHistory,
  variantSettingsRow,
  workspaceInvites,
  workspaceLocations,
  voidDocument,
  workspaceMembers,
  askCounterNumber,
  closeCounter,
  countersOf,
  myCounter,
  openCounter,
} from '@/api/calls';
import {
  prefillOf,
  staleAfterVoid,
  type Correction,
  type Prefill,
} from '@/api/corrections';
import {
  ACCOUNT_OWNERS_KEY,
  businessesThatGo,
  deleteErrorMessage,
  type Business,
  type DeleteArgs,
} from '@/api/account';
import { releaseStep } from '@/auth/apple';
import { ES } from '@/strings';
import { nameErrorMessage } from '@/api/displayName';
import {
  PENDING_REQUESTS_KEY,
  approveErrorMessage,
  canApprove,
  pendingFrom,
  type ApprovalDraft,
  type Approved,
  type PendingRequest,
} from '@/api/approvals';
import {
  LOCATIONS_KEY,
  canInvite,
  inviteErrorMessage,
  locationsFrom,
  type InviteDraft,
  type InviteIssued,
  type LocationOption,
} from '@/api/invites';
import { redeemErrorMessage } from '@/api/redeem';
import {
  MY_REQUESTS_KEY,
  pendingRequest,
  requestErrorMessage,
  requestsFrom,
  type AccessOutcome,
  type AccessRequest,
} from '@/api/requests';
import {
  INVITES_KEY,
  MEMBERS_KEY,
  canSeeRoster,
  nameOf,
  roleOf,
  rosterFrom,
  type MemberRow,
  type Role,
  type RosterEntry,
} from '@/api/members';
import {
  MY_WORKSPACES_KEY,
  membershipFrom,
  shopKey,
  type Membership,
  type OnboardInput,
  type Workspace,
} from '@/api/workspace';
import {
  NOTHING_HELD,
  aislesFrom,
  type ShopAisles,
  TEMPLATE_KEY,
  holdingFrom,
  importArgs,
  type ImportChoice,
  type ImportResult,
  type ShopHolding,
  type Template,
} from '@/api/starterCatalog';
import { TODAY_KEY, rowsOfToday, takingsFrom, type SaleRow, type Takings } from '@/api/today';
import {
  ABIERTA_MS,
  COUNTERS_KEY,
  ESPERA_MS,
  MY_COUNTER_KEY,
  tooManyNumbers,
  withoutCounters,
  type CounterRow,
  type CounterState,
} from '@/api/counter';
import { photoBytes, type ProductPhoto, type TakenPhoto } from '@/capture/photo';
import {
  SHOP_PHOTO_BUCKET,
  imagePatch,
  newPhotoPath,
  photoKey,
  type ImagePatch,
  type Picture,
  type PhotoSize,
} from '@/api/photos';
import { online } from '@/lib/connectivityMonitor';
import { onLanded } from '@/lib/landedWrites';
import { fetchPhoto, keepPhoto, keptPhoto, mayFetch } from '@/lib/photoStore';
import { COLLECTION_SEND_KEY, SEND_ABANDONED, SEND_RETRY_MS, sendRetry } from '@/offline/teLoCompro';
import { useWaitingPrices } from '@/offline/waitingPrices';


/**
 * What the shop has taken today, and how many sales stand behind it — the two
 * numbers §2.8 puts above anything tappable on Inicio. Plan task `5d-iv-a`.
 *
 * ⚠️ THE FAILURE IS REPORTED SEPARATELY FROM `loading`, and it is not a
 * precaution — it is the defect the owner found on his own phone on 2026-09-22.
 * `loading` is `data === undefined`, which is ALSO what a failed query looks
 * like, so a read that could not happen rendered *Cargando productos…* for ever.
 * The same mistake at the top of Inicio would be a shop whose takings never
 * arrive, on the screen she opens between customers.
 *
 * ⚠️ ONE MINUTE OF STALENESS, DECIDED HERE BECAUSE `QueryProvider` says every
 * read from `5d` onwards decides its own. The catalog takes five, because a
 * catalog changes when somebody edits it; this changes on every sale, and Home
 * is the screen somebody opens BETWEEN customers — a figure a minute old is a
 * figure from before the customer she just served.
 *
 * ⚠️⚠️ AND IT WILL LAG THE TILL BY WHATEVER THE QUEUE IS HOLDING, WHICH IS NOT A
 * DEFECT AND IS WORTH SAYING BEFORE `5f` MAKES IT VISIBLE. This is a SERVER read;
 * a sale rung up offline lives in the device's outbox until the link comes back
 * (`5c`), so Inicio can honestly show less than the cashier remembers taking.
 * Reconciling the two was `5f`'s question — it is the task that creates the
 * queued sale — and `5f` closed without asking it. Since 2026-10-13 it is on
 * `8g`'s row, the owner's review. Pricing the outbox here would be a second answer to *what
 * did we take*, on the one screen that must not have two.
 */
/**
 * ⚠️ `8g`: RE-READ INICIO'S FIGURES WHEN A WRITE LANDS — today's takings, the
 * recent sales and the daily history after a sale; the recent deliveries after
 * a purchase. Without it a sale reached Inicio only when the minute's cache aged
 * out, and the total never rolled in front of anybody (`@/lib/landedWrites`).
 */
export function useFreshAfterWrites(): void {
  const queries = useQueryClient();
  useEffect(
    () =>
      onLanded((kind) => {
        if (kind === 'sale') {
          void queries.invalidateQueries({ queryKey: TODAY_KEY });
          void queries.invalidateQueries({ queryKey: documentsKey('sale') });
          void queries.invalidateQueries({ queryKey: ['sales', 'daily'] });
        } else if (kind === 'purchase') {
          void queries.invalidateQueries({ queryKey: documentsKey('purchase') });
          void queries.invalidateQueries({ queryKey: ['costs', 'savings'] });
        } else if (kind === 'waste') {
          // ⚠️ `8g`, 2026-10-20 (the report's F): a landed write-off invalidated
          // nothing, so *Lo último* kept it under *Sin enviar* — and its
          // *Corregir* said *ya se envió* — until she navigated away.
          void queries.invalidateQueries({ queryKey: documentsKey('waste') });
        }
      }),
    [queries],
  );
}

/**
 * ⚠️ `8n`: RE-READ THE PICKUPS WHEN INICIO COMES BACK INTO VIEW, once the
 * minute's cache has aged. *Rescatado* and the next pickup change when the
 * owner types in the dashboard — what Wera paid, a pickup confirmed — and no
 * write on this phone announces that, so without it Inicio would hold the
 * morning's figures until the app was closed.
 */
export function useFreshPickupsWhenShown(shown: boolean): void {
  const queries = useQueryClient();
  useEffect(() => {
    if (shown) void queries.refetchQueries({ queryKey: COLLECTION_KEY, stale: true });
  }, [shown, queries]);
}

/**
 * ⚠️ `8g`: WHAT THIS WEEK'S DELIVERIES SAVED — Inicio's *Ahorro en compras*, in
 * centavos, or `null` while the read is out. Eight weeks back is where a
 * previous price is looked for (`SAVINGS_WEEKS_BACK`).
 */
export function useWeekSavings(): number | null {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const weekStart = weekStartOf(new Date());
  const since = new Date(weekStart.getTime() - SAVINGS_WEEKS_BACK * 7 * 86_400_000).toISOString();
  const query = useQuery({
    queryKey: shopKey(savingsKey(since), shopId),
    queryFn: () => purchaseLinesSince(shopId as string, since),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 60_000,
  });
  return query.data === undefined ? null : weekSavings(query.data, weekStart);
}

export function useToday(): Takings & {
  readonly loading: boolean;
  readonly failed: ApiMessageKey | null;
  /** Today's rows, for `takingsWithUnsent` — `undefined` while unknown or not today's. */
  readonly rows: readonly SaleRow[] | undefined;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const query = useQuery({
    queryKey: shopKey(TODAY_KEY, shopId),
    queryFn: () => todaySales(shopId as string),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 60_000,
  });
  // ⚠️ `8g`, 2026-10-20: ONLY A READ MADE TODAY IS TODAY'S — see `rowsOfToday`.
  const rows = rowsOfToday(query.data, query.dataUpdatedAt, new Date());
  return {
    // ⚠️ `takingsFrom` IS HANDED `undefined` UNCHANGED, and that is the point of
    // its first two lines: a read in flight and a read that failed both withhold
    // the figure rather than reporting a confident zero.
    ...takingsFrom(rows),
    loading: rows === undefined,
    failed: query.error ? apiErrorKey(query.error) : null,
    rows,
  };
}

/** The shops this person belongs to, or nothing while there is no session. */
export function useMyWorkspaces() {
  const { session, ready } = useAuth();
  return useQuery({
    queryKey: MY_WORKSPACES_KEY,
    queryFn: myWorkspaces,
    enabled: ready && session !== null,
  });
}

/** Where a signed-in person stands. See `membershipFrom` for why `unknown` is. */
export function useMembership(): Membership {
  const { data } = useMyWorkspaces();
  return membershipFrom(data);
}

/** The shop itself, once there is one. `5b-ii` reads `code` off this. */
export function useWorkspace(): Workspace | null {
  const { data } = useMyWorkspaces();
  return data === undefined || data.length === 0 ? null : data[0];
}

/**
 * The open shop's id, or `null` until it is known — the shop every read of a
 * business's rows is scoped to and keyed on (`10.4b-ii`; `SHOP_COLUMN` and
 * `shopKey` in `@/api/workspace` say why).
 *
 * ⚠️ SUCH A READ WAITS FOR IT, so at a first sign-in it starts one round trip
 * after the shop list instead of beside it. On every later open the list is on
 * the phone (`@/api/persist`), so the shop is known on the first frame.
 */
function useShopId(): string | null {
  return useWorkspace()?.id ?? null;
}

/**
 * Creating the shop.
 *
 * ⚠️ IT INVALIDATES THE READ AND NAVIGATES NOWHERE. The screen does not know
 * where a person with a shop belongs — `guard.ts` does, and it will send them to
 * Inicio the moment the membership read comes back `member`. A `router.replace`
 * here would be a second opinion about navigation, competing with the first one
 * in the same frame.
 *
 * ⚠️ AND IT RETURNS A SPANISH SENTENCE OR `null`, the shape `AuthProvider`
 * established: the screen is never handed a PostgREST error to have an opinion
 * about, because there would then be as many opinions as there are screens.
 */
export function useOnboardWorkspace() {
  const queries = useQueryClient();
  const mutation = useMutation({
    // ⚠️⚠️ THE IMPORT RUNS INSIDE THE SAME MUTATION, BEFORE THE INVALIDATION, AND
    // THE ORDER IS THE MECHANISM (`9d`). The guard moves her to Inicio the moment
    // the membership read comes back `member`, so the products must already be
    // in the shop by then — or Inicio opens on an empty Productos and fills a
    // moment later. ⚠️ AND A FAILED IMPORT DOES NOT FAIL THE SHOP: the shop
    // exists by then, and `Agregar del catálogo` on Productos is the same import
    // with nothing lost. She is not shown an error about a step that has a
    // second door (users don't do bookkeeping).
    mutationFn: async ({
      input,
      choice,
      principal,
      address = null,
    }: {
      input: OnboardInput;
      choice: ImportChoice | null;
      principal: string | null;
      /** `8k`: the store's address, the owner's four required fields. */
      address?: AddressForm | null;
    }) => {
      const workspaceId = await onboardWorkspace(input);
      // ⚠️ `8k` (`0058`): THE STORE'S ADDRESS, written as the owner she now is,
      // and like the import and the giro it does not fail the shop: Ajustes asks
      // an existing shop for it, and Te lo compro will not go without it.
      if (address !== null) {
        try {
          await setFirstStoreAddress(workspaceId, address);
        } catch {
          // The second door is Ajustes; see above.
        }
      }
      const args = choice === null ? null : importArgs(workspaceId, choice);
      if (args !== null) {
        try {
          await importCatalog(args);
        } catch {
          // The second door is Productos; see above.
        }
      }
      // ⚠️ `8g` (`0056`): THE MAIN GIRO, THE FIRST ONE PICKED. Set as the owner
      // she now is, and like the import it does not fail the shop: Ajustes is
      // its second door, and a shop without one draws its name alone.
      if (principal !== null) {
        try {
          await setMainGiro(workspaceId, principal);
        } catch {
          // The second door is Ajustes; see above.
        }
      }
      return workspaceId;
    },
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: CATALOG_KEY });
      await queries.invalidateQueries({ queryKey: STORE_ADDRESS_KEY });
      await queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY });
    },
  });

  async function create(
    input: OnboardInput,
    choice: ImportChoice | null = null,
    principal: string | null = null,
    address: AddressForm | null = null,
  ): Promise<string | null> {
    try {
      await mutation.mutateAsync({ input, choice, principal, address });
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { create, busy: mutation.isPending };
}

// ============================================================================
// THE ROSTER. Plan task 5b-ii-a, and it is three hooks because it is two reads
// and a fence, and the fence decides whether the second read happens at all.
// ============================================================================

/**
 * Every membership of the open shop.
 *
 * ⚠️ DISABLED WITHOUT A SESSION FOR THE REASON `useMyWorkspaces` IS.
 * `workspace_member_select` reads `my_workspaces()`, which reads `auth.uid()`,
 * so an anonymous read SUCCEEDS AND RETURNS ZERO ROWS — and a cached empty
 * roster is a shop that looks like it has nobody in it.
 *
 * ⚠️⚠️ AND SCOPED TO THE OPEN SHOP (`10.4b-ii`): her role, her name and the
 * roster all ride this read, and before it a login with a shop and a kitchen
 * read both memberships — `roleOf` takes the first row that is hers, so the
 * kitchen's role could have been drawn in the shop.
 */
export function useWorkspaceMembers() {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  return useQuery({
    queryKey: shopKey(MEMBERS_KEY, shopId),
    queryFn: () => workspaceMembers(shopId as string),
    enabled: ready && session !== null && shopId !== null,
  });
}

/** The caller's own role in the shop, or `null` while the read is out. */
export function useMyRole(): Role | null {
  const { session } = useAuth();
  const { data } = useWorkspaceMembers();
  return roleOf(data, session?.user.id ?? null);
}

/**
 * The caller's own STORED name, or `null` while the read is out — and `null`
 * again when there genuinely is none, which is the state `5b.8-iii-b` exists to
 * let a person out of. Plan task `5b.8-iii-b`.
 *
 * ⚠️ IT MAKES NO READ OF ITS OWN. `useWorkspaceMembers` is already out for every
 * member of every shop — `useMyRole` rides it, and so does the roster — and
 * `display_name` has been in `MEMBER_COLUMNS` since `5b.8-ii`. A dedicated read
 * would be a second question with the same answer, asked on every open of the
 * sheet, on a connection the pilot store loses routinely.
 *
 * ⚠️ WHICH IS ALSO WHY THE INVALIDATION IN `useSetMyDisplayName` IS THE WHOLE OF
 * "the roster re-reads": one key feeds this section AND the list of people, so
 * they cannot show two different names for the same person.
 *
 * ⚠️ `null` IS "NOT KNOWN" AND "NOT SET" AT ONCE, AND THE SHEET IS ALLOWED TO
 * CONFLATE THEM — unlike `roleOf`, where the distinction fences a section. Both
 * render the same thing here: an invitation to type one. Telling a person which
 * of the two she is looking at would be reporting our internal state.
 */
export function useMyDisplayName(): string | null {
  const { session } = useAuth();
  const { data } = useWorkspaceMembers();
  return nameOf(data, session?.user.id ?? null);
}

// ============================================================================
// FIXING YOUR OWN NAME. Plan task `5b.8-iii-b`, and it is ONE hook because it is
// one write over a read that is already out.
// ============================================================================

/**
 * A person fixes her own name.
 *
 * ⚠️⚠️ IT INVALIDATES `MEMBERS_KEY` AND THAT IS A DELIVERABLE, NOT HOUSEKEEPING.
 * The plan row says it in one sentence: *"the roster must re-read after the
 * write, or a person corrects her name and the list in front of her still shows
 * the old one."* ⚠️ The list is not the only reader — `useMyDisplayName` above
 * is the same query — so without this the BOX ITSELF would still be showing what
 * she just replaced.
 *
 * ⚠️ IT DOES NOT TOUCH `INVITES_KEY`. Nothing about an invitation changed, and
 * `rosterFrom` reads the email off the invite only for a member who has no name
 * — which, one line after this call succeeds, she does.
 *
 * ⚠️⚠️ AND IT RETURNS THE STORED NAME RATHER THAN `null`-for-success, which is
 * where this hook deviates from `useOnboardWorkspace`'s shape ON PURPOSE.
 * `0035`'s decision 2 exists so the screen renders what the DATABASE wrote —
 * trimmed — instead of the contents of its own text box. A hook that swallowed
 * the return would put that divergence back.
 *
 * ⚠️ THE FAILURE IS A SPANISH SENTENCE, the shape every hook here uses — through
 * `nameErrorMessage`, because BOTH SQLSTATEs this RPC raises mean something
 * different on this call than they do app-wide. `@/api/displayName`'s header is
 * the argument.
 */
export function useSetMyDisplayName() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ workspaceId, typed }: { workspaceId: string; typed: string }) =>
      setMyDisplayName(workspaceId, typed),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: MEMBERS_KEY });
    },
  });

  async function rename(
    workspaceId: string,
    typed: string,
  ): Promise<{ stored: string | null; error: string | null }> {
    try {
      const stored = await mutation.mutateAsync({ workspaceId, typed });
      return { stored, error: null };
    } catch (thrown) {
      return { stored: null, error: nameErrorMessage(thrown) };
    }
  }

  return { rename, busy: mutation.isPending };
}

/**
 * Every business that goes with this account when it is deleted (`10.4b-i`,
 * `0073`): those she is the only active owner of, shop or kitchen. `null` while
 * the read is out, which the screen reads as *not known yet*.
 *
 * ⚠️ `staleTime: 0`: a kitchen made in Wera Cocina a minute ago must be on the
 * list the moment the deletion opens, so the read is never served from a cache
 * that predates it. Disabled without a session, `useWorkspaceMembers`' reason.
 */
export function useBusinessesThatGo(): readonly Business[] | null {
  const { session, ready } = useAuth();
  const { data } = useQuery({
    queryKey: ACCOUNT_OWNERS_KEY,
    queryFn: accountOwners,
    enabled: ready && session !== null,
    staleTime: 0,
  });
  return businessesThatGo(data, session?.user.id ?? null);
}

/**
 * Deleting one's own account (`5R-c`). On success the session is ended through
 * `useAuth().signOut`, the one log-out path — it also forgets the last screen
 * and the persisted cache, which is what this phone must not keep after the
 * person is gone. Returns a Spanish sentence or `null`, `useSetMyDisplayName`'s
 * shape.
 *
 * ⚠️ `signOut` asks the server to end a session whose user no longer exists.
 * supabase-js removes the local session whatever the server answers, so the
 * guard sends her to the sign-in screen either way.
 *
 * ⚠️⚠️ `5R-k`: A LOGIN WITH AN APPLE LINK STOPS AT APPLE'S SHEET FIRST, and
 * `releaseStep` (`@/auth/apple`) is every decision about what the sheet's
 * answer means. Closing the sheet is backing out: nothing is deleted and
 * `null` comes back, so the screen shows no message and stays as it was.
 * Everything else ends in the deletion. ⚠️ APPLE IS TOLD BEFORE THE ACCOUNT
 * GOES, because the function has to read whose Apple link it is, and after the
 * deletion there is no login to read it from.
 *
 * ⚠️ `busy` COVERS THE SHEET TOO. The mutation is not pending while Apple's
 * sheet is up, and a second tap then would open a second one.
 */
export function useDeleteMyAccount() {
  const { signOut, askAppleAgain } = useAuth();
  const queries = useQueryClient();
  const [leaving, setLeaving] = useState(false);
  const mutation = useMutation({
    mutationFn: (args: DeleteArgs) => deleteMyAccount(args),
  });

  async function remove(args: DeleteArgs): Promise<string | null> {
    setLeaving(true);
    try {
      const step = releaseStep(await askAppleAgain());
      if (step.kind === 'stop') return null;
      if (step.kind === 'revoke') {
        await revokeApple(step.code).catch((thrown: unknown) => {
          console.warn(`[api] apple was not told about a deletion: ${String(thrown)}`);
        });
      }
      try {
        await mutation.mutateAsync(args);
      } catch (thrown) {
        // ⚠️ `10.4b-i`: a refusal can mean the list of what goes is stale —
        // `deleteErrorMessage` says so — so it is read again.
        void queries.invalidateQueries({ queryKey: ACCOUNT_OWNERS_KEY });
        return deleteErrorMessage(thrown, args);
      }
      await signOut();
      return null;
    } finally {
      setLeaving(false);
    }
  }

  return { remove, busy: mutation.isPending || leaving };
}

/**
 * Who is in the shop, as the sheet renders it.
 *
 * ⚠️⚠️ THE INVITE READ IS `enabled` ON THE ROLE, AND THAT IS THE RULING OF
 * 2026-09-18 EXPRESSED AS A QUERY. A staff caller's invite read would return
 * `[]` rather than failing (`0002`'s policy hides rows, it does not refuse
 * them), so the fence cannot be an error handler — and leaving the call enabled
 * would have this app ask a question it has already been told the answer to, on
 * every open of the sheet, on a connection the pilot store loses routinely.
 *
 * ⚠️ `visible` IS RETURNED RATHER THAN AN EMPTY LIST, because "you may not see
 * this" and "there is nobody here" are different screens: the first renders no
 * section at all, the second renders `alone`. Collapsing them is how a staff
 * member is told their shop is empty.
 */
export function useRoster(): {
  readonly visible: boolean;
  readonly loading: boolean;
  readonly entries: readonly RosterEntry[];
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const members = useWorkspaceMembers();
  const role = useMyRole();
  const visible = canSeeRoster(role);

  const invites = useQuery({
    queryKey: shopKey(INVITES_KEY, shopId),
    queryFn: () => workspaceInvites(shopId as string),
    enabled: ready && session !== null && visible && shopId !== null,
  });

  const counters = useCounters();

  return {
    visible,
    // ⚠️ THE MEMBER READ BEING OUT IS THE LOADING STATE, AND THE INVITE READ IS
    // NOT, because `visible` is false until the first one lands — so a sheet
    // that waited on both would show nothing at all to the one caller who is
    // never going to issue the second.
    loading: members.data === undefined || (visible && invites.data === undefined),
    entries: rosterFrom({
      members: withoutCounters(members.data, counters),
      invites: invites.data,
      selfUserId: session?.user.id ?? null,
    }),
  };
}

// ============================================================================
// THE COUNTER'S COMPUTERS (`0139`, card wera-mx/pendientes#50). What each answer means is
// `@/api/counter`'s.
// ============================================================================

const NO_COUNTERS: readonly CounterRow[] = [];
/** While the list is on screen: what a computer has just sold is said without leaving and coming back. */
const COUNTERS_EVERY_MS = 15_000;

/** The shop's open computers, for whoever sees its people; `alDia` while they are looked at. A read that failed is none: the list of people still says them. */
export function useCounters(alDia = false): readonly CounterRow[] {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const visible = canSeeRoster(useMyRole());
  const { data } = useQuery({
    queryKey: shopKey(COUNTERS_KEY, shopId),
    queryFn: () => countersOf(shopId as string),
    enabled: ready && session !== null && visible && shopId !== null,
    refetchInterval: alDia ? COUNTERS_EVERY_MS : false,
  });
  return data ?? NO_COUNTERS;
}

/** Opens or closes one. Both answer the sentence to show, or `null` when it is done. */
export function useCounterDoor() {
  const queries = useQueryClient();
  const read = () =>
    Promise.all([
      queries.invalidateQueries({ queryKey: COUNTERS_KEY }),
      queries.invalidateQueries({ queryKey: MEMBERS_KEY }),
    ]);
  const opening = useMutation({ mutationFn: (one: { locationId: string; typed: string }) => openCounter(one.locationId, one.typed) });
  const closing = useMutation({ mutationFn: closeCounter });

  async function open(locationId: string, typed: string): Promise<string | null> {
    try {
      if (!(await opening.mutateAsync({ locationId, typed }))) return ES.members.computadoras.noValido;
      await read();
      return null;
    } catch (thrown) {
      return tooManyNumbers(thrown) ? ES.members.computadoras.esperar : apiErrorMessage(thrown);
    }
  }

  async function close(id: string): Promise<string | null> {
    try {
      await closing.mutateAsync(id);
      await read();
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { open, close, busy: opening.isPending || closing.isPending };
}

/**
 * How this computer stands, asked every few seconds while its number waits and every minute
 * while it is open. ⚠️ OPENED OR CLOSED, EVERYTHING IS READ AGAIN: the guard moves it by what
 * the shop's own reads answer. `state` is `null` for a person's own session, and until the first answer.
 */
export function useMyCounter(): { readonly state: CounterState | null; readonly failed: string | null } {
  const { session, ready } = useAuth();
  const queries = useQueryClient();
  const id = session?.user.is_anonymous === true ? session.user.id : null;
  const { data, error } = useQuery({
    queryKey: [...MY_COUNTER_KEY, id],
    queryFn: async () => {
      const now = await myCounter();
      return now.state === 'ninguna' ? askCounterNumber() : now;
    },
    enabled: ready && id !== null,
    refetchInterval: (query) => (query.state.data?.state === 'abierta' ? ABIERTA_MS : ESPERA_MS),
    // ⚠️ The number is waited for on another screen: a window behind another still asks.
    refetchIntervalInBackground: true,
    staleTime: 0,
  });
  const state = data?.state ?? null;
  const before = useRef(state);
  useEffect(() => {
    if (before.current !== state && (state === 'abierta' || state === 'cerrada')) {
      void queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY });
    }
    before.current = state;
  }, [state, queries]);
  return id === null ? { state: null, failed: null } : { state: data ?? null, failed: error === null ? null : apiErrorMessage(error) };
}

// ============================================================================
// WHO IS WAITING TO BE LET IN. Plan task `5b-iii-d-1`, and it is ONE hook
// because this half is one READ. The act is `5b-iii-d-2`.
// ============================================================================

/**
 * The queue behind the bell — and whether there is a bell at all.
 *
 * ⚠️⚠️ `visible` IS RETURNED RATHER THAN AN EMPTY LIST, WHICH IS `useRoster`'S
 * SHAPE AND MATTERS MORE HERE THAN IT DOES THERE. `0037` answers a non-owner
 * with ZERO ROWS rather than refusing — decision 2, taken so this path does not
 * acquire a THIRD meaning for `42501` — so "you may not see this" and "nobody is
 * waiting" arrive over the wire as the same answer. Only `canApprove`, asked
 * BEFORE the call, can tell them apart, and collapsing them is how a manager is
 * told her shop has no queue when what is true is that the queue is not hers.
 *
 * ⚠️ SO THE QUERY IS FENCED ON THE ROLE AS WELL AS ON THE SESSION, the
 * arrangement `useRoster` and `useLocations` already hold: below `owner` this
 * would ask the database a question whose answer the app has been told, on every
 * open of Inicio, on a connection the pilot store loses routinely.
 *
 * ⚠️ THE KEY CARRIES THE WORKSPACE ID because `0037` is workspace-scoped
 * (decision 5) and `0001:317` admits many shops per person from day one. A key
 * without it would serve one shop's queue of strangers from the other shop's
 * cache — and `PENDING_REQUESTS_KEY` is still the PREFIX, so one invalidation
 * sweeps every shop's.
 *
 * ⚠️ `loading` IS ONLY EVER TRUE FOR SOMEBODY WHO WILL SEE THE LIST. For anyone
 * else the query never runs, so `data` stays `undefined` forever — and a
 * `loading` derived from that alone would leave a manager's Inicio holding a
 * spinner for a section she is never going to be shown.
 */
export function usePendingRequests(): {
  readonly visible: boolean;
  readonly loading: boolean;
  readonly entries: readonly PendingRequest[];
  readonly count: number;
  /**
   * ⚠️ `8g`, 2026-10-20, the offline report's round 3: THE READ'S FAILURE, which
   * this hook used to swallow — so a queue that never loaded said *Un momento…*
   * for ever. `queueLine` (`@/api/approvals`) turns it into the sentence.
   */
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const workspace = useWorkspace();
  const role = useMyRole();
  const visible = canApprove(role);
  const workspaceId = workspace?.id ?? null;

  const query = useQuery({
    queryKey: [...PENDING_REQUESTS_KEY, workspaceId],
    // ⚠️ THE NON-NULL IS SAFE BECAUSE `enabled` CARRIES THE SAME CONDITION, and
    // it is written as a guard rather than as a `!` so a future edit to
    // `enabled` cannot silently send `null` down the wire as the string "null".
    queryFn: () => (workspaceId === null ? Promise.resolve([]) : pendingAccessRequests(workspaceId)),
    enabled: ready && session !== null && visible && workspaceId !== null,
  });

  const entries = pendingFrom(query.data);
  return {
    visible,
    loading: visible && query.data === undefined,
    entries,
    // ⚠️ THE BADGE COUNTS WHAT IS ON THE SCREEN, not what came back on the wire.
    // `pendingFrom` drops a row it cannot read, and a badge saying 3 over a list
    // of 2 is the app telling a shopkeeper she has missed somebody.
    count: entries.length,
    failed: query.error ? apiErrorKey(query.error) : null,
  };
}

/**
 * Letting one person in.
 *
 * ⚠️⚠️ IT INVALIDATES THE QUEUE ITSELF, AND THAT IS THE VISIBLE HALF. The row
 * she just approved no longer satisfies `0037`'s four-part definition of
 * pending — `accepted_at` is stamped — so the re-read is what makes the entry
 * LEAVE the list and the bell's badge count down. Without it an owner is
 * looking at somebody she has already admitted, and the obvious next thing to
 * do about that is tap the button again.
 *
 * ⚠️ IT INVALIDATES THE ROSTER'S TWO KEYS TOO, for `useRedeemInvite`'s reason
 * and here it is literal rather than anticipatory: a `workspace_member` row was
 * just written and the invite it came from now carries an `accepted_by`, which
 * is exactly the join `rosterFrom` makes. The next person to open Ajustes on
 * this phone reads her, rather than a shop she is absent from.
 *
 * ⚠️ IT DOES NOT INVALIDATE `MY_WORKSPACES_KEY`, WHICH THE OTHER TWO WRITES DO.
 * Those change the CALLER's own membership and therefore what `guard.ts` does
 * with her; this changes somebody else's, on a phone that is not hers. A sweep
 * here would re-read the owner's own shops to learn nothing, on a connection
 * the pilot store loses routinely.
 *
 * ⚠️⚠️ AND `already_approved` IS A SUCCESS, NOT AN ERROR — `useRedeemInvite`'s
 * rule, and the pilot store is why it is not a nicety. A tap on a bad
 * connection is tapped again; `0029:381` answers the second one with the
 * membership rather than raising, so it takes the same path as the first:
 * invalidate, and let the queue shorten.
 *
 * ⚠️ THE LOCAL REFUSAL IS THE SCREEN'S AND NOT THIS HOOK'S — `checkApproval`,
 * called before `admit`, exactly as `checkInvite` and `checkCredential` are
 * called by the screens that own them. A key that has to become a sentence is
 * rendered where the sentences are.
 */
/**
 * `8q`: a member's role, changed by the owner — in Solicitudes as she is let
 * in, and in Tu equipo afterwards. Returns a Spanish sentence, or `null`.
 */
export function useSetMemberRole() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: {
      workspaceId: string;
      who: { readonly memberId: string } | { readonly userId: string };
      role: 'manager' | 'staff';
      storeIds: readonly string[];
    }) => setMemberRole(input.workspaceId, input.who, input.role, input.storeIds),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: MEMBERS_KEY });
    },
  });

  async function change(input: {
    workspaceId: string;
    who: { readonly memberId: string } | { readonly userId: string };
    role: 'manager' | 'staff';
    storeIds: readonly string[];
  }): Promise<string | null> {
    try {
      await mutation.mutateAsync(input);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { change, busy: mutation.isPending };
}

export function useApproveRequest() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (draft: ApprovalDraft) => approveRequest(draft),
    onSuccess: async () => {
      await Promise.all([
        queries.invalidateQueries({ queryKey: PENDING_REQUESTS_KEY }),
        queries.invalidateQueries({ queryKey: MEMBERS_KEY }),
        queries.invalidateQueries({ queryKey: INVITES_KEY }),
      ]);
    },
  });

  async function admit(
    draft: ApprovalDraft,
  ): Promise<{ approved: Approved | null; error: string | null }> {
    try {
      const approved = await mutation.mutateAsync(draft);
      return { approved, error: null };
    } catch (thrown) {
      return { approved: null, error: approveErrorMessage(thrown) };
    }
  }

  return { admit, busy: mutation.isPending };
}

// ============================================================================
// ISSUING AN INVITE. Plan task 5b-ii-b-1, and it is two hooks because it is one
// read and one write — and the read is a list the write cannot be made without.
// ============================================================================

/**
 * The stores this person may put somebody in.
 *
 * ⚠️ DISABLED WITHOUT A SESSION FOR THE REASON EVERY READ HERE IS.
 * `location_select` reads `my_locations()`, which reads `auth.uid()`, so an
 * anonymous read SUCCEEDS AND RETURNS ZERO ROWS — and a cached empty list is a
 * shop that looks like it has no stores, which is the one state `checkInvite`
 * turns into a refusal.
 *
 * ⚠️ IT IS ALSO FENCED ON THE ROLE, the shape `useRoster` established: only a
 * manager and above can issue an invite at all (`0028`'s body predicate), so
 * below that this asks the database a question whose answer the app will not
 * use — on a connection the pilot store loses routinely.
 */
export function useLocations(): {
  readonly loading: boolean;
  readonly options: readonly LocationOption[];
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const role = useMyRole();
  const query = useQuery({
    queryKey: shopKey(LOCATIONS_KEY, shopId),
    queryFn: () => workspaceLocations(shopId as string),
    enabled: ready && session !== null && canInvite(role) && shopId !== null,
  });
  return { loading: query.data === undefined, options: locationsFrom(query.data) };
}

/**
 * Issuing the invite.
 *
 * ⚠️⚠️ IT RETURNS THE ISSUED INVITE AND DOES NOT CACHE IT. The token is not
 * server state — it is a value that existed once, in one response — so putting
 * it in Query would make it re-fetchable in principle and stale in fact, and
 * `invalidateQueries` would quietly blank the screen showing it. The screen
 * holds it, for as long as the screen is open. `@/api/invites`'s header is the
 * argument.
 *
 * ⚠️ IT DOES INVALIDATE THE ROSTER'S INVITE READ, because a new pending row now
 * exists and `workspace_invite` is what the roster joins against. Nothing on the
 * sheet renders a pending invite today — `rosterFrom` drops them, since
 * `accepted_by` is null until redemption — so this is invalidating for the
 * NEXT reader rather than for a visible change, which is the cheap direction.
 *
 * ⚠️ AND IT RETURNS A SPANISH SENTENCE OR `null` FOR THE FAILURE, the shape
 * `useOnboardWorkspace` established: the screen is never handed a PostgREST
 * error to have an opinion about.
 */
export function useCreateInvite() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ workspaceId, draft }: { workspaceId: string; draft: InviteDraft }) =>
      createInvite(workspaceId, draft),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: INVITES_KEY });
    },
  });

  async function issue(
    workspaceId: string,
    draft: InviteDraft,
  ): Promise<{ issued: InviteIssued | null; error: string | null }> {
    try {
      const issued = await mutation.mutateAsync({ workspaceId, draft });
      return { issued, error: null };
    } catch (thrown) {
      return { issued: null, error: inviteErrorMessage(thrown) };
    }
  }

  return { issue, busy: mutation.isPending };
}

// ============================================================================
// SPENDING ONE. Plan task 5b-ii-b-2, and it is ONE hook because it is one write
// and no read at all — the person calling it belongs to no shop, so there is
// nothing for her to have read first.
// ============================================================================

/**
 * Redeeming the invite.
 *
 * ⚠️⚠️ IT INVALIDATES THE MEMBERSHIP READ AND NAVIGATES NOWHERE, which is
 * `useOnboardWorkspace`'s rule and matters more here. `guard.ts` sends her to
 * Inicio the moment `useMyWorkspaces` comes back `member`; a `router.replace` on
 * this screen would be a second opinion about navigation competing with the
 * first one in the same frame. ⚠️ The invalidation is not a refresh — it is the
 * only thing that turns `membership: 'none'` into `'member'`, so WITHOUT IT she
 * sits on the landing looking at a shop she has already joined.
 *
 * ⚠️ IT ALSO INVALIDATES THE ROSTER'S TWO KEYS. She is a new row in
 * `workspace_member` and the invite she just spent now carries an `accepted_by`,
 * which is exactly the join `rosterFrom` makes — so the next person to open
 * Ajustes on this phone reads her, rather than a cached shop she is absent from.
 *
 * ⚠️⚠️ AND `already_redeemed` IS A SUCCESS, NOT AN ERROR. `0028` answers it when
 * the same caller taps twice — the ordinary case on a bad connection, and the
 * pilot store is offline a lot — so it takes the same path as a first
 * redemption: invalidate, and let the guard move her. ⚠️ THERE IS NO SUCCESS
 * SENTENCE ON EITHER PATH, deliberately: the screen it would be rendered on is
 * gone by the next frame, and a message nobody can finish reading is a message
 * that was written for us.
 *
 * ⚠️ THE LOCAL REFUSAL IS THE SCREEN'S AND NOT THIS HOOK'S — `checkCredential`,
 * called before `redeem`, exactly as `checkShopName` and `checkInvite` are called
 * by the two screens that own them. A key that has to become a sentence is
 * rendered where the sentences are, and a hook that returned one would be the
 * second place in this app that decides what a refusal READS like.
 *
 * ⚠️ AND IT RETURNS A SPANISH SENTENCE OR `null` FOR THE FAILURE, the shape
 * `useOnboardWorkspace` established — here through `redeemErrorMessage`, because
 * `42501` means something different on this screen than it does anywhere else in
 * this app. That module's `REDEEM_REFUSALS` is where the difference is argued.
 */
export function useRedeemInvite() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: redeemInvite,
    onSuccess: async () => {
      await Promise.all([
        queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY }),
        queries.invalidateQueries({ queryKey: MEMBERS_KEY }),
        queries.invalidateQueries({ queryKey: INVITES_KEY }),
      ]);
    },
  });

  async function redeem(typed: string): Promise<string | null> {
    try {
      await mutation.mutateAsync(typed);
      return null;
    } catch (thrown) {
      return redeemErrorMessage(thrown);
    }
  }

  return { redeem, busy: mutation.isPending };
}

// ============================================================================
// ASKING TO JOIN ONE. Plan task 5b-iii-b, and it is two hooks because it is one
// write and one read — and unlike the push path, the read is the POINT: what a
// person gets for asking is a row she can see, and `S3` says no policy can ever
// show it to her.
// ============================================================================

/**
 * What this account has asked for, and what became of it.
 *
 * ⚠️ DISABLED WITHOUT A SESSION FOR THE REASON EVERY READ HERE IS, and here the
 * trap is sharper than elsewhere. `my_access_requests` is keyed on `auth.uid()`
 * INSIDE the function, so an anonymous call does not fail — IT SUCCEEDS AND
 * RETURNS ZERO ROWS. Running it signed out would cache a truthful-looking "you
 * have asked for nothing" against the next person to sign in on this phone, who
 * may well be the one who asked.
 *
 * ⚠️ IT IS NOT FENCED ON A ROLE, and it is the only read in this file that is
 * not. Every other one asks about a shop the caller is in; this one is asked BY
 * somebody who is in no shop at all, which is the whole pull path. `0029`'s
 * grants say the same thing — `authenticated`, deliberately, because RLS can say
 * nothing about a person with no membership.
 *
 * ⚠️ `pending` IS `null` WHILE THE READ IS OUT AND `null` AGAIN WHEN THERE IS
 * GENUINELY NOTHING, and the landing is allowed to conflate them — `useMyDisplayName`'s
 * rule. Both render the same thing: no pending block at all. Showing a spinner
 * where a sentence might go would put a flicker on the screen of every founding
 * owner, who is the common case here and has never asked anybody for anything.
 */
export function useMyAccessRequests(): {
  readonly loading: boolean;
  readonly requests: readonly AccessRequest[];
  readonly pending: AccessRequest | null;
} {
  const { session, ready } = useAuth();
  const query = useQuery({
    queryKey: MY_REQUESTS_KEY,
    queryFn: myAccessRequests,
    enabled: ready && session !== null,
  });
  const requests = requestsFrom(query.data);
  return {
    loading: query.data === undefined,
    requests,
    pending: pendingRequest(requests),
  };
}

/** How often the landing asks again while she waits to be let in. */
export const APPROVAL_POLL_MS = 5_000;

/**
 * ⚠️ `8g`, 2026-10-21: WHILE SHE WAITS, ASK AGAIN — so *"Cuando te acepten, tu
 * tienda se abre aquí sola"* is true. Nothing else re-read the membership while
 * a request was pending: approved at 18:55:26, Pepe's screen had not moved 2½
 * minutes later and opened 6 s after he left Wera and came back (the emulator).
 * Re-reading the membership is what moves her (the guard does); her requests
 * are re-read with it, so a refusal or an expiry shows too. It stops the moment
 * she has nothing pending, and a re-read that fails is simply the next one.
 */
export function useWaitForApproval(waiting: boolean): void {
  const queries = useQueryClient();
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      void queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY });
      void queries.invalidateQueries({ queryKey: MY_REQUESTS_KEY });
    }, APPROVAL_POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, queries]);
}

/**
 * Asking to join.
 *
 * ⚠️⚠️ IT INVALIDATES THE MEMBERSHIP READ ON EVERY SUCCESS, INCLUDING THE ONES
 * THAT ARE ONLY AN ASK — and that is not defensive, it is `D7`. `0029` absorbs a
 * pending invite: a person who was already invited by email and types the SHOP's
 * code instead of her token is let straight in and the answer is `joined`, not
 * `requested`. So this hook cannot know from the outside whether a membership
 * was just written, and the read is what settles it. ⚠️ `already_member` is the
 * same shape from the other end: she was in the shop before she typed anything,
 * and the guard has to be told.
 *
 * ⚠️ AND IT NAVIGATES NOWHERE, which is `useRedeemInvite`'s rule and matters
 * identically. `guard.ts` moves her to Inicio the moment `useMyWorkspaces` comes
 * back `member`; a `router.replace` here would be a second opinion about
 * navigation competing with the first one in the same frame.
 *
 * ⚠️ IT INVALIDATES `MY_REQUESTS_KEY` TOO, AND THAT IS THE VISIBLE HALF. On the
 * ordinary path — `requested` — no membership changed and nothing about the
 * guard fires; what changes is that she now has a pending row, and this
 * invalidation is the only thing that puts it on the screen she is looking at.
 *
 * ⚠️ IT ALSO INVALIDATES THE ROSTER'S TWO KEYS, for `useRedeemInvite`'s reason
 * and only on the paths that write: `joined` makes her a `workspace_member` row
 * and stamps `accepted_by` on the invite she never redeemed, which is exactly
 * the join `rosterFrom` makes. Invalidating them on a plain `requested` costs
 * two reads that were already empty for her, which is cheaper than a branch that
 * can be wrong.
 *
 * ⚠️⚠️ AND `already_requested` IS A SUCCESS, NOT AN ERROR. `0029`'s decision 5
 * hands back her own live row rather than refusing — she taps twice on a bad
 * connection, or asks again the next morning because nothing has happened — so
 * it takes the same path as a first ask. The pilot store is offline a lot and
 * this is the ordinary case, not the edge one.
 *
 * ⚠️ THE LOCAL REFUSAL IS THE SCREEN'S AND NOT THIS HOOK'S — `checkCredential`
 * and `classifyCredential`, called before `ask`, exactly as `checkShopName` and
 * `checkInvite` are called by the screens that own them.
 *
 * ⚠️ AND IT RETURNS A SPANISH SENTENCE OR `null` FOR THE FAILURE, the shape
 * `useOnboardWorkspace` established — here through `requestErrorMessage`,
 * because `42501` means something different on this screen than it does anywhere
 * else in this app. That module's `UNKNOWN_CODE` is where the difference is
 * argued and where the check that measures it is named.
 */
export function useRequestAccess() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: requestAccess,
    onSuccess: async () => {
      await Promise.all([
        queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY }),
        queries.invalidateQueries({ queryKey: MY_REQUESTS_KEY }),
        queries.invalidateQueries({ queryKey: MEMBERS_KEY }),
        queries.invalidateQueries({ queryKey: INVITES_KEY }),
      ]);
    },
  });

  async function ask(
    typed: string,
  ): Promise<{ outcome: AccessOutcome | null; error: string | null }> {
    try {
      const outcome = await mutation.mutateAsync(typed);
      return { outcome, error: null };
    } catch (thrown) {
      return { outcome: null, error: requestErrorMessage(thrown) };
    }
  }

  return { ask, busy: mutation.isPending };
}

// ============================================================================
// THE CATALOG. Plan task 5d-i, and it is the first read in this app about what
// a shop SELLS. `5d-ii` draws the list and `5d-iii` opens a family from it;
// neither of them knows a column name.
// ============================================================================

/**
 * Everything this shop sells, priced for today, in the database's own order.
 *
 * ⚠️ THREE READS AND ONE OF THEM IS SHARED. The variants and the ten units are
 * this hook's; the locations are `LOCATIONS_KEY`, the same cache entry
 * `useLocations` fills — and they are read here WITHOUT that hook, because its
 * `enabled` carries the invite screen's manager fence and the catalog has no
 * fence at all. `location_select` is `my_locations()`, so a cashier reads the
 * store she is assigned to and a manager reads them all.
 *
 * ⚠️⚠️ ONE LOCATION MEANS THAT STORE'S PRICES; ANY OTHER NUMBER MEANS THE
 * SHOP-WIDE ONE, AND THE LIMIT IS WRITTEN DOWN RATHER THAN HIDDEN. C1.5 says
 * both pilot shops are one location each, so this is exact for every shop that
 * exists today. A workspace with two stores that prices them differently would
 * need this phone to know which store it is standing in — and ADR-035 §3 STRUCK
 * *"how the client resolves its location_id"* on 2026-09-13 rather than
 * deferring it, because the premise it rested on (a shared till) is false. So
 * there is no task to route this to: the day a second location appears, the
 * question comes back, and the fallback until then is the price every store
 * shares rather than one store's guess.
 *
 * ⚠️ THE STALE TIME IS THIS SCREEN'S, which is what `QueryProvider` says every
 * read from `5d` onwards must decide for itself. A catalog changes when
 * somebody edits it — `5e` invalidates `CATALOG_KEY` when it does — so five
 * minutes is a cheap read on a connection this shop loses half the day. The ten
 * units change only in a migration, so they are never stale.
 */
export function useCatalog(typed: string = ''): {
  readonly loading: boolean;
  readonly entries: readonly CatalogEntry[];
  readonly failed: ApiMessageKey | null;
  /**
   * The store whose prices these entries were resolved at, or `null` for the
   * shop-wide ones.
   *
   * ⚠️⚠️ IT IS RETURNED RATHER THAN RE-DERIVED BY `Editar`, AND THAT IS ONE
   * ANSWER TO ONE QUESTION. `priceChange` needs the scope the READ used, because
   * a change must edit the row the shopkeeper is looking at; a screen that
   * resolved it a second time out of `LOCATIONS_KEY` would be a second opinion
   * about which store this phone is standing in, and the two would disagree the
   * first time a shop opened its second location.
   */
  readonly locationId: string | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const enabled = ready && session !== null;

  const variants = useQuery({
    queryKey: shopKey(CATALOG_KEY, shopId),
    queryFn: () => catalogVariants(shopId as string),
    enabled: enabled && shopId !== null,
    staleTime: 5 * 60_000,
  });
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    enabled,
    staleTime: Infinity,
  });
  const locations = useQuery({
    queryKey: shopKey(LOCATIONS_KEY, shopId),
    queryFn: () => workspaceLocations(shopId as string),
    enabled: enabled && shopId !== null,
  });

  // ⚠️⚠️ ONE STORE OR NONE, AND THE STORES ARE THE OPEN SHOP'S SINCE `10.4b-ii`:
  // a kitchen's store in this list made two, `locationId` was `null`, and with
  // it the slider on Vender, Comprar and Merma (`draftOf`'s `no-location`).
  const stores = locationsFrom(locations.data);
  const locationId = stores.length === 1 ? stores[0].id : null;
  // ⚠️ `8i`: A PRICE SHE SET IS THE PRICE ON SCREEN FROM THE MOMENT SHE TYPED IT,
  // signal or not — the waiting ones are laid over the read (`withWaitingPrices`)
  // until the shop has them. Every screen reads its prices from here, so Vender,
  // the Carrito and Productos cannot disagree about one.
  const waiting = useWaitingPrices();
  // ⚠️ THE BASES MAP COMES FROM THE SAME READ AS THE FACTORS, AND IT IS WHY
  // `UNIT_COLUMNS` GAINED `base_code` ON 2026-09-24. `product_variant.
  // base_unit_code` disagrees with the unit table on every product `Agregar`
  // has ever made, and the quantity box on Vender was counting `1, 2, 3` for a
  // product priced per 250 g because of it. See `catalogFrom`.
  const entries = catalogFrom(
    withWaitingPrices(variants.data, waiting, shopId),
    unitFactorsFrom(units.data),
    locationId,
    unitBasesFrom(units.data),
  );

  // ⚠️⚠️ THE FAILURE IS REPORTED SEPARATELY FROM *loading*, AND UNTIL 2026-09-22
  // IT WAS NOT. `loading` is `data === undefined`, which is ALSO what a failed
  // query looks like — TanStack leaves `data` undefined on an error — so a read
  // that could not happen rendered as *Cargando productos…* for ever. The owner
  // found it on his own phone, on a project whose schema had never been
  // deployed, and no check in this repository could have: §2.11 keeps rendering
  // out of scope and the suite's fixtures are hand-written rows that never fail.
  //
  // ⚠️ THE VARIANTS' FAILURE IS READ FIRST because it is the one that empties
  // the screen; a units failure alone would leave every row showing C3.12's dash,
  // which is also worth saying out loud rather than rendering as a priceless shop.
  const thrown = variants.error ?? units.error;

  return {
    // ⚠️ THE UNITS COUNT TOWARDS *loading* AND THE LOCATIONS DO NOT. Without the
    // factors every row would render C3.12's dash — a screen saying this shop
    // has priced nothing — where the locations only decide WHICH of two prices
    // wins, and the shop-wide one is a correct answer while they are in flight.
    loading: variants.data === undefined || units.data === undefined,
    entries: search(entries, typed),
    failed: thrown ? apiErrorKey(thrown) : null,
    locationId,
  };
}

// ============================================================================
// THE STARTER CATALOG. Plan task `9d`, and `@/api/starterCatalog` decides all of
// it: these two hooks only fetch and send.
// ============================================================================

/**
 * The template, and what this shop already holds of it.
 *
 * ⚠️ THE HOLDING IS READ FROM THE SAME `CATALOG_KEY` QUERY PRODUCTOS USES, so
 * the picker and the list can never disagree about what is in the shop, and an
 * import's invalidation updates both. It is the WHOLE read, retired rows
 * included — `holdingFrom` says why.
 *
 * ⚠️ `offline` IS ITS OWN FIELD. The template is not persisted (see
 * `TEMPLATE_KEY`), so with no signal there is nothing to draw and nothing the
 * import could do — and *Cargando* for ever is the 2026-09-22 defect again.
 */
export function useStarterCatalog(): {
  readonly loading: boolean;
  readonly failed: ApiMessageKey | null;
  readonly template: Template | null;
  readonly holding: ShopHolding;
  readonly aisles: ShopAisles;
} {
  const { session, ready } = useAuth();
  const enabled = ready && session !== null;
  const template = useQuery({
    queryKey: TEMPLATE_KEY,
    queryFn: catalogTemplate,
    enabled,
    staleTime: 60 * 60_000,
  });
  // ⚠️⚠️ `8g`, 2026-10-21: THE SHOP'S CATALOG IS READ ONLY ONCE THERE IS A SHOP.
  // On the landing she belongs to none, so the read answered `[]` — and that
  // `[]` WAS the shop's catalog, cached five minutes under the key Vender reads.
  // Measured on the emulator: Rosa and Pepe each joined a shop of 841 products
  // and opened on *Todavía no hay productos.* until a return to the app past
  // the five minutes. A shop being opened holds nothing yet either way.
  // ⚠️ Since `10.4b-ii` that is the open shop's id being known — the read is
  // scoped to it, and keyed on it as `useCatalog` keys it, so both are one entry.
  const shopId = useShopId();
  const variants = useQuery({
    queryKey: shopKey(CATALOG_KEY, shopId),
    queryFn: () => catalogVariants(shopId as string),
    enabled: enabled && shopId !== null,
    staleTime: 5 * 60_000,
  });
  const holding = useMemo(
    () => (variants.data === undefined ? NOTHING_HELD : holdingFrom(variants.data)),
    [variants.data],
  );
  // ⚠️ `8g`, 2026-10-21: WHAT EACH OF THE SHOP'S AISLES HOLDS, so *Agregar del
  // catálogo* can say why a product did not arrive (`notAddedOf`). The units are
  // the read the app already keeps (`UNITS_KEY`, on the phone for ever).
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    enabled,
    staleTime: Infinity,
  });
  const aisles = useMemo(
    () => aislesFrom(variants.data, new Map((units.data ?? []).map((u) => [u.code, u.dimension]))),
    [variants.data, units.data],
  );
  return {
    loading: template.data === undefined && template.error === null,
    failed: template.error ? apiErrorKey(template.error) : null,
    template: template.data ?? null,
    holding,
    aisles,
  };
}

/**
 * Changing the shop's main giro from Ajustes — the owner's, `0056`.
 *
 * Returns `null` or a Spanish sentence, never a PostgREST error (`R12`). It
 * invalidates the shop read, which is what redraws the band's drawing.
 */
export function useSetMainGiro() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ workspaceId, giro }: { workspaceId: string; giro: string | null }) =>
      setMainGiro(workspaceId, giro),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY });
    },
  });

  async function save(workspaceId: string, giro: string | null): Promise<string | null> {
    try {
      await mutation.mutateAsync({ workspaceId, giro });
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * `8g`, 2026-10-21: the IVA answer, changed in Ajustes — the owner's. It
 * invalidates the shop read, which every counter takes the answer from.
 */
export function useSetPricesIncludeTax() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ workspaceId, included }: { workspaceId: string; included: boolean }) =>
      setPricesIncludeTax(workspaceId, included),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: MY_WORKSPACES_KEY });
    },
  });

  async function save(workspaceId: string, included: boolean): Promise<string | null> {
    try {
      await mutation.mutateAsync({ workspaceId, included });
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * `8k` (`0058`): the open shop's stores and their addresses. The first is the
 * shop's first store — the pilot's only one. ⚠️ Scoped since `10.4b-ii`: the
 * first of every store she may see could be a kitchen's, and Ajustes would have
 * shown — and saved — its address as the shop's.
 */
export function useStoreAddresses() {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  return useQuery<StoreAddress[]>({
    queryKey: shopKey(STORE_ADDRESS_KEY, shopId),
    queryFn: () => storeAddresses(shopId as string),
    enabled: ready && session !== null && shopId !== null,
  });
}

/** The shop's first store's address, or `null` while unknown or when there is none. */
export function useStoreAddress(): StoreAddress | null {
  const { data } = useStoreAddresses();
  return data === undefined || data.length === 0 ? null : data[0];
}

/** Writing it — the owner's. Returns a Spanish sentence, or `null` when saved. */
export function useSetStoreAddress() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ locationId, form }: { locationId: string; form: AddressForm }) =>
      setStoreAddress(locationId, form),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: STORE_ADDRESS_KEY });
    },
  });

  async function save(locationId: string, form: AddressForm): Promise<string | null> {
    try {
      await mutation.mutateAsync({ locationId, form });
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * Does Te lo compro reach this código postal? `undefined` while asking, and not
 * asked at all for a code that is not five digits.
 */
export function useCollectionReaches(postalCode: string): boolean | undefined {
  const { session, ready } = useAuth();
  const code = postalCode.trim();
  const { data } = useQuery({
    queryKey: reachesKey(code),
    queryFn: () => collectionReaches(code),
    enabled: ready && session !== null && POSTAL_CODE_SHAPE.test(code),
  });
  return POSTAL_CODE_SHAPE.test(code) ? data : false;
}

/** The shop's requests, newest first — owners and managers only, by `0059`'s RLS. */
export function useCollectionRequests() {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  return useQuery<CollectionRequest[]>({
    queryKey: shopKey(COLLECTION_KEY, shopId),
    queryFn: () => collectionRequests(shopId as string),
    enabled: ready && session !== null && shopId !== null,
  });
}

/**
 * Sending one. Returns a Spanish sentence, or `null` when it is recorded.
 *
 * ⚠️⚠️ `8g`, 2026-10-20, THE OFFLINE REPORT'S ROUND 3 (the owner's *"Do all the
 * fixes"*): WITH NO SIGNAL THE SEND WAITS INSTEAD OF FAILING, and goes by
 * itself when the signal returns — `send` simply resolves later, and the screen
 * goes on to *Solicitud guardada* as if it had been quick. Three settings do it,
 * and every rule behind them is `@/offline/teLoCompro`'s:
 *
 *   * `networkMode: 'online'` — THE ONE WRITE THAT OVERRIDES `QueryProvider`'s
 *     `always`. Tapped offline, the library holds the send (`paused`) before
 *     anything leaves the phone, and starts it on the reconnect.
 *   * `retry` — a send whose LINK was lost mid-way (a photo half up, the RPC in
 *     the air) tries again; offline, the library holds that retry too. Only a
 *     lost link: a refusal is said at once, as before (`afterSendFailure`).
 *   * `retryDelay` — longer than the signal takes to believe a drop, so the
 *     retry is held rather than spent on a dead link (`SEND_RETRY_MS`).
 *
 * ⚠️⚠️ A SEND THAT TRIES AGAIN CANNOT MAKE TWO REQUESTS: the photos go to paths
 * named when they were taken, and `request_collection` answers a draft id it
 * already holds with that request (`already_recorded`). And one send is one
 * retryer — a reconnect and a return to the app both resuming it start it once.
 *
 * ⚠️⚠️ THE FORM GOING AWAY TAKES ITS SEND WITH IT. She is asked first
 * (*¿Salir sin enviar la solicitud?*, the screen's leave-guard), so a send still
 * waiting when the form unmounts is one she chose not to send: its next step
 * throws `SEND_ABANDONED` instead of reaching the network, and it is dropped from
 * the library's cache so no reconnect resumes it. ⚠️ CLOSING THE APP LOSES A
 * WAITING REQUEST, as it already loses a draft: nothing here is the outbox.
 * The library does write a held send to the phone with the cache, but a
 * restored one has no `mutationFn` and is never sent (`COLLECTION_SEND_KEY`).
 */
export function useRequestCollection() {
  const queries = useQueryClient();
  const here = useRef(true);
  const strikes = useRef(0);
  const mutation = useMutation({
    mutationKey: COLLECTION_SEND_KEY,
    networkMode: 'online',
    retry: sendRetry(strikes, online),
    retryDelay: SEND_RETRY_MS,
    // ⚠️ `8m`: THE PHOTOS GO UP FIRST, under the request's own id, and the
    // request carries their paths — `0060` refuses any other shape. A photo that
    // fails stops the request: it is not sent without what she photographed.
    mutationFn: async ({ draft, photos, workspaceId }: CollectionSend) => {
      const paths: string[] = [];
      for (const photo of photos) {
        if (!here.current) throw { code: SEND_ABANDONED };
        const path = photoPath(workspaceId, draft.id, photo.fileId);
        await uploadMermaPhoto(path, await photoBytes(photo));
        paths.push(path);
      }
      if (!here.current) throw { code: SEND_ABANDONED };
      await requestCollection({ ...draft, photos: paths });
    },
    // ⚠️⚠️ THE LIST IS RE-READ AND NOT WAITED FOR — measured on the Android
    // emulator, 2026-10-20. A send held for the signal landed on the reconnect
    // (one row, `request_collection` 200) and the screen never reached
    // *Solicitud guardada*: the list's own read had started on a link that died
    // under it, Android's requests have no timeout, and for a query with no
    // data yet `invalidateQueries` hands back THAT fetch rather than a new one —
    // so awaiting it awaited a request that would never answer. The request is
    // recorded the moment the call above returns; the list catches up when it
    // can.
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: COLLECTION_KEY });
    },
  });

  // ⚠️ A HELD SEND STARTS ITS COUNT OVER: the tries that remain are for the
  // signal that comes back, not the one that went.
  useEffect(() => {
    if (mutation.isPaused) strikes.current = 0;
  }, [mutation.isPaused]);

  // ⚠️ `here` IS SET IN THE EFFECT AND NOT ONLY AT INIT, so the development
  // build's mount–unmount–mount leaves it `true`. At most one form is mounted,
  // so a pending send under this key on the way out is this form's.
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      const sends = queries.getMutationCache();
      for (const m of sends.findAll({ mutationKey: COLLECTION_SEND_KEY })) {
        if (m.state.status === 'pending') sends.remove(m);
      }
    };
  }, [queries]);

  async function send(draft: CollectionDraft, photos: readonly LocalPhoto[], workspaceId: string): Promise<string | null> {
    strikes.current = 0;
    try {
      await mutation.mutateAsync({ draft, photos, workspaceId });
      return null;
    } catch (thrown) {
      return collectionErrorMessage(thrown);
    }
  }

  return { send, busy: mutation.isPending, paused: mutation.isPaused };
}

/** A photo on the phone, named once when it is taken (`photoPath`'s `<file>`). */
export interface LocalPhoto extends TakenPhoto {
  readonly fileId: string;
}

interface CollectionSend {
  readonly draft: CollectionDraft;
  readonly photos: readonly LocalPhoto[];
  readonly workspaceId: string;
}

/** Calling one off while it is `enviada`. A sentence, or `null` when done. */
export function useCancelCollection() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (id: string) => cancelCollection(id),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: COLLECTION_KEY });
    },
  });

  async function cancel(id: string): Promise<string | null> {
    try {
      await mutation.mutateAsync(id);
      return null;
    } catch (thrown) {
      return collectionErrorMessage(thrown);
    }
  }

  return { cancel, busy: mutation.isPending };
}

/**
 * Importing more, from Productos.
 *
 * Returns what arrived, or a Spanish sentence, never a PostgREST error (`R12`).
 * ⚠️ It invalidates `CATALOG_KEY`, which is what refreshes Productos AND this
 * picker's holding — the products just imported stop being offered.
 */
export function useImportCatalog() {
  const queries = useQueryClient();
  const workspace = useWorkspace();
  const mutation = useMutation({
    mutationFn: importCatalog,
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: CATALOG_KEY });
    },
  });

  async function add(choice: ImportChoice): Promise<{ result: ImportResult | null; error: string | null }> {
    const args = workspace === null ? null : importArgs(workspace.id, choice);
    if (args === null) return { result: null, error: null };
    try {
      return { result: await mutation.mutateAsync(args), error: null };
    } catch (thrown) {
      return { result: null, error: apiErrorMessage(thrown) };
    }
  }

  return { add, busy: mutation.isPending };
}

// ============================================================================
// WHO THE SHOP BUYS FROM, AND WHAT THEY CHARGED LAST TIME. Plan task `5g-i`.
//
// ⚠️ TWO READS AND ONE HOOK (`R12`), and the second is DISABLED until a provider
// is chosen — not as an optimisation but because *"the memory of no provider"*
// is not a question. `providerMemory` takes an id and there is nothing sensible
// to pass it, and a query fired with an empty string would cache a truthful
// -looking *nothing remembered* under a key the real provider then reads.
// ============================================================================

/**
 * The header's picker and the prices behind it, out of two reads.
 *
 * ⚠️⚠️ `quotes` IS `@/cart/cart`'s OWN MAP AND GOES STRAIGHT INTO `draftOf`.
 * It is per BASE unit, exactly as Postgres sent it, because that is the
 * denomination `record_purchase` is told — see `@/api/providers`' header for why
 * nothing converts on the way through.
 *
 * ⚠️ THE FAILURE OF THE MEMORY READ IS REPORTED SEPARATELY FROM THE LIST'S, for
 * `useCatalog`'s reason as amended on 2026-09-22: a failed read whose `data` is
 * undefined looks exactly like one still in flight, and the screen that cannot
 * tell them apart shows a spinner that never ends. ⚠️ **Here the second one is
 * worse than a spinner**: an unreadable memory renders as §2.8's *new pairing*,
 * which is a legitimate state, so the screen would silently ask her to re-type
 * every price the shop already knows.
 */
export function useProviders(providerId: string | null = null): {
  readonly loading: boolean;
  readonly providers: readonly Provider[];
  /** What this provider charged, per variant, per base. `draftOf`'s `quotes`. */
  readonly quotes: Quotes;
  /** The rows themselves, for `memoryFor` and `memoryState`. */
  readonly memory: readonly MemoryRow[] | null;
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const enabled = ready && session !== null;

  const role = useMyRole();
  const empleado = role === 'staff';

  const list = useQuery({
    queryKey: shopKey(PROVIDERS_KEY, shopId),
    queryFn: () => shopProviders(shopId as string),
    enabled: enabled && shopId !== null,
    staleTime: 5 * 60_000,
  });
  const memory = useQuery({
    // ⚠️ AN EMPLEADO ASKS A FUNCTION AND NOT THE VIEW (`0122`): the deliveries are not hers to
    // read. The role goes last in the key, so every sweep of `memoryKey(id)` still finds it, and
    // the read waits for the role rather than caching her own few rows as the shop's memory.
    queryKey: [...memoryKey(providerId), ...(empleado ? ['staff'] : [])],
    queryFn: () =>
      empleado
        ? rememberedCosts(shopId as string, providerId as string)
        : providerMemory(providerId as string),
    enabled: enabled && role !== null && shopId !== null && providerId !== null && providerId !== '',
    staleTime: 60_000,
  });

  const thrown = list.error ?? memory.error;
  return {
    // ⚠️ THE MEMORY DOES NOT COUNT TOWARDS *loading* AND THE LIST DOES. Without
    // the list there is no provider to choose and no screen at all; without the
    // memory every row is C3.12's dash, which C3.13 already blocks the commit on
    // — loud and correct rather than a screen that will not draw.
    loading: list.data === undefined,
    providers: providersFrom(list.data),
    quotes: quotesFor(memory.data, providerId),
    memory: memory.data ?? null,
    failed: thrown ? apiErrorKey(thrown) : null,
  };
}

// ============================================================================
// PROVEEDORES — ONE SUPPLIER, AND THE TWO THINGS THAT CHANGE HER. Plan task
// `6b`, and the hooks `proveedor/nuevo.tsx` and `proveedor/[id].tsx` call.
//
// ⚠️⚠️ THERE IS NO `useProviderDirectory` AND THAT IS THE ONE STRUCTURAL
// DECISION HERE. The list screen calls `useProviders(null)` — the read Comprar
// already makes and TanStack already holds — because a directory with a filter of
// its own would be a second answer to *which suppliers exist*. See
// `@/api/providerDirectory`'s header; the consequence is that opening Proveedores
// costs no round trip at all when Comprar has been opened in the last five minutes.
// ============================================================================

/**
 * ONE supplier, for the detail screen.
 *
 * ⚠️⚠️ `null` MEANS TWO DIFFERENT THINGS AND `loading` IS WHAT PARTS THEM. A read
 * in flight and a supplier that is gone are the same `null` here, and
 * `ES.providers.errors.missing` on the first of those is a screen accusing the
 * shop of having deleted something while the request is still open.
 *
 * ⚠️ IT IS NOT `staleTime`d LIKE THE LIST. `PROVIDERS_KEY` holds for five minutes
 * because a picker's contents rarely move mid-delivery; this row is the subject of
 * a form somebody is about to save into, and a stale `name` is what
 * `providerPatch` compares against to decide whether anything changed.
 */
export function useProviderDetail(id: string | null): {
  readonly loading: boolean;
  readonly provider: ProviderDetail | null;
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const enabled = ready && session !== null && id !== null && id !== '';

  const detail = useQuery({
    queryKey: providerKey(id),
    queryFn: () => providerDetail(id as string),
    enabled,
  });

  return {
    loading: enabled && detail.data === undefined && detail.error === null,
    provider: detailFrom(detail.data),
    failed: detail.error ? apiErrorKey(detail.error) : null,
  };
}

/**
 * Making a supplier. One row, one round trip — so it THROWS rather than returning
 * an outcome, which is `useCreateInvite`'s shape and not `useCreateProduct`'s.
 *
 * ⚠️ THE DIFFERENCE IS THE MISSING TRANSACTION, AND HERE THERE IS NOTHING FOR IT
 * TO GO WRONG WITH. `createProduct` returns an outcome because it writes three
 * rows over three calls and can half-happen; `provider` is one flat table, so the
 * call either landed or did not, and an outcome shape would be ceremony around a
 * boolean.
 *
 * ⚠️⚠️ IT INVALIDATES `PROVIDERS_KEY`, WHICH IS **COMPRAR'S** CACHE AS WELL AS THE
 * DIRECTORY'S — and that is the point of sharing the read rather than a cost of
 * it. A supplier created here is in the delivery picker on the next tap, with no
 * five-minute `staleTime` between making her and buying from her.
 */
export function useCreateProvider() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (row: ProviderInsert) => createProvider(row),
  });

  async function create(row: ProviderInsert): Promise<string> {
    const id = await mutation.mutateAsync(row);
    await queries.invalidateQueries({ queryKey: PROVIDERS_KEY });
    return id;
  }

  return { create, busy: mutation.isPending };
}

/**
 * Saving a supplier, or retiring her. One PATCH either way.
 *
 * ⚠️ ONE FUNCTION AND NOT TWO, WHICH IS THE OPPOSITE OF `useEditProduct`'s three
 * patches and is right for the opposite reason: those are three TABLES, and a
 * `23505` on a product's name must not be shown to somebody who changed the IVA.
 * All four columns and the retirement are on `provider`, so the caller's choice of
 * `providerPatch` or `retirePatch` is the whole difference and the transport is
 * identical.
 *
 * ⚠️⚠️ BOTH CACHES ARE INVALIDATED AND THE ORDER DOES NOT MATTER, BUT MISSING
 * EITHER ONE DOES. `providerKey(id)` is this form's own subject — without it a
 * second save compares the new draft against the OLD name and reports *no
 * cambiaste nada*. `PROVIDERS_KEY` is the list and Comprar's picker — without it a
 * renamed supplier keeps her old name in the delivery picker for five minutes, and
 * a RETIRED one stays offered there entirely.
 */
export function useEditProvider(id: string | null) {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (patch: ProviderPatch) => patchProvider(id as string, patch),
  });

  async function save(patch: ProviderPatch): Promise<void> {
    if (id === null) return;
    await mutation.mutateAsync(patch);
    await queries.invalidateQueries({ queryKey: providerKey(id) });
    await queries.invalidateQueries({ queryKey: PROVIDERS_KEY });
  }

  return { save, busy: mutation.isPending };
}

// ============================================================================
// THE SHOP MAKING A PRODUCT. Plan task `5e-i`, and the hook `5e-ii`'s form
// calls — one write, over three round trips, through `@/api/calls`.
// ============================================================================

/**
 * Creating a product: a family when one is being made, the variant, the price.
 *
 * ⚠️⚠️ IT RETURNS THE OUTCOME RATHER THAN THROWING, WHICH IS NOT THE SHAPE
 * `useCreateInvite` ESTABLISHED, AND THE DIFFERENCE IS THE MISSING
 * TRANSACTION. Those hooks answer `{ issued, error }` because the call either
 * happened or did not; here it can half-happen, and a shopkeeper whose product
 * saved without its price must be told something different from one whose
 * product did not save at all. `createLine` is what says which, and
 * `retryDraft` is what the next attempt needs.
 *
 * ⚠️⚠️ IT INVALIDATES `CATALOG_KEY` ON EVERY PATH THAT WROTE A VARIANT,
 * SUCCESS OR NOT — which is the one line that would be easy to put under
 * `onSuccess` and be wrong. A create that failed at the PRICE still put a
 * product in the catalog; leaving the cached list alone would hide the product
 * she just made behind a five-minute `staleTime`, on the screen she would go to
 * next to price it.
 *
 * ⚠️ `UNITS_KEY` IS NOT INVALIDATED. The ten units change only in a migration
 * (`0001`: *"users pick from this list; they never define their own factors"*),
 * so a refetch here would be a round trip for an answer that cannot have moved.
 *
 * ⚠️ THE FACTORS COME FROM THE SAME READ `useCatalog` USES, not from a second
 * one: `pricePerBase` needs what one price unit weighs, and two homes for *how
 * many grams in a kilo* is one home too many — the refusal `5c-iv-b` recorded
 * and `@/api/catalog` repeats.
 */
export function useCreateProduct() {
  const queries = useQueryClient();
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    staleTime: Infinity,
  });
  const factors = unitFactorsFrom(units.data);

  const mutation = useMutation({
    mutationFn: ({ workspaceId, draft }: { workspaceId: string; draft: ProductDraft }) =>
      createProduct(workspaceId, draft, factors, unitBasesFrom(units.data)),
  });

  async function create(workspaceId: string, draft: ProductDraft): Promise<CreateOutcome> {
    let outcome: CreateOutcome;
    try {
      outcome = await mutation.mutateAsync({ workspaceId, draft });
    } catch (thrown) {
      // ⚠️ THE ONLY WAY HERE IS A THROW THAT IS NOT A REFUSAL — the fetch dying
      // mid-flight. Nothing is known to have landed, so it is reported as a
      // failure at the FIRST step, which is the one `retryDraft` treats as
      // "carry nothing forward".
      outcome = {
        ok: false,
        failed: WRITE_ORDER[0],
        familyId: null,
        variantId: null,
        error: thrown,
      };
    }
    if (outcome.ok || outcome.variantId !== null) {
      await queries.invalidateQueries({ queryKey: CATALOG_KEY });
    }
    return outcome;
  }

  // ⚠️ THE ROWS AND NOT ONLY THE FACTORS, AS OF `5e-ii`. `pricePerBase` needs
  // what one price unit weighs; `unitOptions` needs each unit's DIMENSION and
  // `0001`'s own `display_order`, because C8.5 holds a family to one dimension
  // and nothing in the database compares a new variant against its siblings.
  // Both come off the one `UNITS_KEY` read — a second query for the same ten
  // rows would be two answers to *how many grams in a kilo*, which is the
  // refusal `@/api/catalog` records.
  return { create, busy: mutation.isPending, factors, units: units.data ?? [] };
}

/**
 * `Editar`, as the one thing a screen is allowed to reach for (`R12`). Plan task
 * `5e-iii-a`; `5e-iii-b` is the screen that calls it.
 *
 * ⚠️ NO PRICE SINCE `8i`. A price is set on the price sheet and waits on the
 * phone until the shop has it (`@/api/shelfPrice`), so this hook no longer reads
 * a variant's dated price rows nor writes one.
 *
 * ⚠️ THE PATCHES THROW, BECAUSE A SINGLE CALL CANNOT HALF-HAPPEN. They are
 * separate calls and not one body for `catalogEdit`'s recorded reason: a `23505`
 * on the name must not be shown to somebody who changed the IVA.
 *
 * ⚠️⚠️ IT INVALIDATES `CATALOG_KEY` ON EVERY PATH THAT TOUCHED THE DATABASE —
 * `useCreateProduct`'s one easy-to-get-wrong line: a rename the cached list did
 * not hear about would show the old name on the screen she goes to next.
 */
export function useEditProduct(variantId: string | null) {
  const queries = useQueryClient();
  const { session, ready } = useAuth();
  const enabled = ready && session !== null && variantId !== null;

  // ⚠️⚠️ THE TWO SET-ONCE FIGURES, AND THEY ARE A READ RATHER THAN A DEFAULT.
  // `variantSettings` sends no column for a box nobody typed into, so the form
  // cannot overwrite an IVA by accident — but a shopkeeper still has to see what
  // it is before leaving it alone, and the catalog read carries neither column.
  const settings = useQuery({
    queryKey: [...VARIANT_EDIT_KEY, variantId],
    queryFn: () => variantSettingsRow(variantId as string),
    enabled,
  });

  // ⚠️ THE SAME `UNITS_KEY` READ `useCatalog` AND `useCreateProduct` USE, never a
  // second one: two homes for *how many grams in a kilo* is one home too many.
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    staleTime: Infinity,
  });

  async function refresh(): Promise<void> {
    await queries.invalidateQueries({ queryKey: CATALOG_KEY });
    await queries.invalidateQueries({ queryKey: VARIANT_EDIT_KEY });
  }

  async function edit(patch: NamePatch | SettingsPatch | ActivePatch | FamilyPatch | ImagePatch | PackPatch): Promise<void> {
    if (variantId === null) return;
    await patchVariant(variantId, patch);
    await refresh();
  }

  /**
   * One tap of *Guardar*, in `EDIT_ORDER` and stopping at the first failure.
   *
   * ⚠️ THE ORDER AND THE STOP ARE `@/api/catalogEdit`'s AND NOT THIS
   * FUNCTION'S (`R3`) — this walks the list that module exports. What IS here is
   * the awaiting, which is the half no node suite can hold.
   */
  async function save(plan: EditPlan): Promise<EditOutcome> {
    let changed = false;
    for (const step of EDIT_ORDER) {
      const patch = step === 'name' ? plan.name : plan.settings;
      if (patch === null) continue;
      try {
        await edit(patch);
      } catch (error) {
        return { ok: false, failed: step, error };
      }
      changed = true;
    }
    return { ok: true, changed };
  }

  return {
    settings: (settings.data ?? null) as VariantSettingsRow | null,
    factors: unitFactorsFrom(units.data),
    /** ⚠️ `8g`: the rows too, for each unit's dimension — `aislesFor`'s C8.5 fence. */
    units: units.data ?? [],
    edit,
    save,
  };
}

// ============================================================================
// THE UNIT FACTORS, ON THEIR OWN. Plan task `5f-i`.
// ============================================================================

/** Her own list, on the computer (card wera-mx/pendientes#61): what it is checked against, and the send. */
export function useSuLista() {
  const queries = useQueryClient();
  const shopId = useShopId();
  const factors = useUnitFactors();
  const bases = useUnitBases();
  const taken = useQuery({
    queryKey: shopKey(TAKEN_NAMES_KEY, shopId),
    queryFn: () => takenNames(shopId as string),
    enabled: shopId !== null,
    staleTime: 0,
  });
  const crear = useMutation({ mutationFn: createProducts });
  const refrescar = useCallback(
    () => Promise.all([CATALOG_KEY, TAKEN_NAMES_KEY].map((queryKey) => queries.invalidateQueries({ queryKey }))),
    [queries],
  );
  // ⚠️ THE CATALOG IS READ AGAIN AS THE SHEET OPENS: one up to five minutes old does not have what another phone just added, and a
  // name written without its accent would make a second product the database takes.
  useEffect(() => {
    void queries.invalidateQueries({ queryKey: CATALOG_KEY });
  }, [queries]);
  return { shopId, factors, bases, taken: taken.data ?? null, failed: taken.error, crear: crear.mutateAsync, busy: crear.isPending, refrescar };
}

/**
 * `unit.factor_to_base` keyed by code — the map `@/offline/deadLetters` has
 * taken as an ARGUMENT since 2026-09-22 with nothing to hand it.
 *
 * ⚠️⚠️ THIS IS THE SECOND LINE `5f` OWED AND NOTHING COULD SEE UNTIL IT WAS
 * WRITTEN. `5c-iv-b` refused to hard-code `0001`'s ten rows into the dead-letter
 * banner, precisely so this app never grows a second answer to *how many grams
 * in a kilo* — and shipped `NO_UNIT_FACTORS`, an empty map, because the screen
 * that holds the real one did not exist. ⚠️ **Until it was passed, the banner
 * priced only a line quoted in its variant's own base unit** (factor exactly
 * `1`, by `0001`'s `unit_base_is_identity`) and withheld the peso figure for
 * every other one rather than understating it — `QueueValue.complete`. The count
 * was always right; the figure was simply absent.
 *
 * ⚠️ THE SAME `UNITS_KEY` READ, and that is the entire point of the hook
 * existing rather than the banner querying for itself. `staleTime: Infinity`
 * because the ten rows change only in a migration (`0001`: *"users pick from
 * this list; they never define their own factors"*).
 *
 * ⚠️ IT RETURNS AN EMPTY MAP WHILE THE READ IS IN FLIGHT OR FAILED, which is
 * exactly `NO_UNIT_FACTORS` and is the state the banner already handles. A hook
 * that threw would take down Inicio to price a banner nobody asked for.
 */
export function useUnitFactors(): UnitFactors {
  const { session, ready } = useAuth();
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    enabled: ready && session !== null,
    staleTime: Infinity,
  });
  return unitFactorsFrom(units.data);
}

/** What each unit is counted in (*kg* → *g*), off the same read as `useUnitFactors`. */
function useUnitBases(): UnitBases {
  const { session, ready } = useAuth();
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    enabled: ready && session !== null,
    staleTime: Infinity,
  });
  return unitBasesFrom(units.data);
}

// ============================================================================
// WHAT ONE PRODUCT HAS COST, PER PROVIDER, THROUGH TIME. Plan task `5g-iii`.
// ============================================================================

/**
 * `Costos`' single read, already turned into everything the screen draws.
 *
 * ⚠️⚠️ THE PRICE UNIT AND THE FACTORS COME FROM THE CATALOG READ THIS PHONE
 * ALREADY HOLDS, NOT FROM A SECOND ONE. `useCatalog()` is the round trip
 * Productos and La Familia both made, and TanStack has it cached — so opening
 * `Costos` from a family costs exactly ONE new request. ⚠️ That matters for the
 * reason `familia/[id].tsx` gives about its own read: the pilot store is offline
 * half the day, and a screen that needed the catalog again would work at the
 * counter and spin in the stockroom.
 *
 * ⚠️ THE FAILURE OF THE COST READ IS REPORTED SEPARATELY, `useProviders`'
 * arrangement of 2026-09-22: `data === undefined` after a FAILED read looks
 * exactly like one still in flight, and `costsFrom` answers `unknown` for both —
 * which is correct for the state and useless for the sentence. The screen needs
 * to know which one so it does not sit on a spinner for ever.
 *
 * ⚠️⚠️ AND THE PROVIDER LIST IS FETCHED WITH NO PROVIDER, WHICH IS DELIBERATE
 * AND IS THE WHOLE `useProviders` CONTRACT READ BACKWARDS. `useProviders(null)`
 * reads the directory and **skips the memory query entirely** (`enabled` is
 * false on a null provider), so this screen never touches
 * `provider_price_memory` — it does not need last-price-paid, it needs every
 * price paid, which is `purchase_line`. ⚠️ **Nothing here writes `memoryKey`'s
 * cache**, so `Costos` cannot poison the prefill Comprar reads.
 */
export function useCosts(variantId: string | null): Costs & {
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const { entries } = useCatalog();
  const factors = useUnitFactors();
  const { providers } = useProviders(null);

  const rows = useQuery({
    queryKey: costsKey(variantId),
    queryFn: () => variantCosts(variantId as string),
    enabled: ready && session !== null && variantId !== null && variantId !== '',
    // ⚠️ A MINUTE, LIKE THE MEMORY READ AND UNLIKE THE CATALOG'S FIVE. A
    // delivery recorded on this phone minutes ago should appear here — this is
    // the screen somebody opens BECAUSE they just bought something and want to
    // see where it sits.
    staleTime: 60_000,
  });

  // ⚠️ THE VARIANT'S OWN PRICE UNIT, out of the catalog — `null` while the read
  // is out, and `costsFrom` then finds no factor and answers `unknown` rather
  // than drawing a chart of prices it cannot denominate. See `CostsState`.
  const entry = entries.find((one) => one.id === variantId);
  const priceUnit = entry?.priceUnit ?? '';

  return {
    ...costsFrom(rows.data, providers, priceUnit, factors),
    failed: rows.error ? apiErrorKey(rows.error) : null,
  };
}

// ============================================================================
// ADR-035 §2.8's THIRD GUARD — WHAT THIS SHOP USUALLY BUYS. Plan task `5f.5`.
// ============================================================================

/**
 * The typical delivered quantity and cost of every product this shop has bought
 * lately, for the magnitude warning on the two capture screens.
 *
 * ⚠️⚠️ IT TAKES NO ARGUMENT AND FIRES ONCE PER SCREEN, WHICH IS THE DIFFERENCE
 * FROM `useCosts` AND THE REASON THIS ROW WAS SIZED BEFORE IT WAS BUILT. The
 * warning fires while a basket is being keyed; a per-variant read would add a
 * round trip per line. See `@/api/magnitude`'s header.
 *
 * ⚠️ FIVE MINUTES, LIKE THE CATALOG AND UNLIKE `useCosts`' ONE. A median over
 * four hundred deliveries does not move because one more landed — and this read
 * is fired by opening Vender, which is the screen a shopkeeper opens twenty
 * times an hour. `useCosts` takes a minute because somebody opens `Costos`
 * BECAUSE they just bought something.
 *
 * ⚠️⚠️ A FAILED READ IS `NOTHING_TYPICAL` AND THE SCREEN IS TOLD NOTHING, which
 * is the opposite of `useCatalog`'s and `useProviders`' arrangement and is
 * deliberate. Those two report their failure because a screen that cannot tell
 * *failed* from *in flight* shows a spinner that never ends. **Nothing here ever
 * spins**: a guard with no history is silent, and a guard whose read failed is
 * silent, and those are the same thing on screen. Telling a shopkeeper that the
 * check she never asked for could not run is exactly the book-keeping C3.18
 * refuses — and it would be on screen on every till in the pilot store, half of
 * whose day has no signal.
 */
export function useMagnitude(): Typicals {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  // An Empleado asks for the medians themselves, since the deliveries are not hers (`0122`).
  const role = useMyRole();
  const empleado = role === 'staff';
  const typical = useQuery({
    queryKey: shopKey(empleado ? [...MAGNITUDE_KEY, 'staff'] : MAGNITUDE_KEY, shopId),
    queryFn: async () =>
      empleado
        ? usualFrom(await usualPurchases(shopId as string))
        : typicalFrom(await shopMagnitude(shopId as string)),
    enabled: ready && session !== null && shopId !== null && role !== null,
    staleTime: 5 * 60_000,
  });
  return typical.data ?? NOTHING_TYPICAL;
}

// ============================================================================
// NÚMEROS — WHAT AM I SELLING, AND WHAT DID IT BRING IN. Plan task `7a`.
// ============================================================================

/**
 * The month's purchases and write-offs, for Números' *Tu mes*. Plan task `8g`.
 *
 * ⚠️ TWO READS PER KIND — the month's headers and every reversal since its
 * first day — because a void can land after the month it undoes (`8p`), and
 * `standing` needs it to leave the voided document out.
 * ⚠️ NOT PERSISTED and fresh for a minute: a month is looked at with a signal,
 * and `Lo último` is where the offline record lives.
 * ⚠️ EACH READ REPORTS ITS OWN FAILURE (`8g`, 2026-10-20, round 3): one failure
 * for both put *Sin dato* over a block whose read had answered, or was still out.
 */
export function useMonthReport(month: string): {
  readonly purchases: MonthPurchases | null;
  readonly waste: MonthWaste | null;
  /** The same write-offs, product by product (`7c`); `null` until they are read. */
  readonly products: readonly ThrownProduct[] | null;
  readonly purchasesFailed: ApiMessageKey | null;
  readonly wasteFailed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const enabled = ready && session !== null && shopId !== null;
  const shop = shopId as string;
  const { entries } = useCatalog();
  const { providers } = useProviders();
  const factors = useUnitFactors();
  const bases = useUnitBases();
  const from = dayStartOf(month);
  const to = dayStartOf(monthShift(month, 1));
  const bought = useQuery({
    queryKey: shopKey(monthPurchasesKey(month), shopId),
    queryFn: async () => ({
      rows: await documentsBetween<PurchaseHead>(shop, DOCUMENTS_TABLE.purchase, MONTH_PURCHASE_COLUMNS, from, to),
      reversals: await reversalsSince(shop, DOCUMENTS_TABLE.purchase, from),
    }),
    enabled,
    staleTime: 60_000,
  });
  const thrown = useQuery({
    queryKey: shopKey(monthWasteKey(month), shopId),
    queryFn: async () => ({
      rows: await documentsBetween<WasteHead>(shop, DOCUMENTS_TABLE.waste, MONTH_WASTE_COLUMNS, from, to),
      reversals: await reversalsSince(shop, DOCUMENTS_TABLE.waste, from),
    }),
    enabled,
    staleTime: 60_000,
  });
  // ⚠️ The generic supplier is stored lower-case (*compra directa*); it heads a
  // line here, so it gets a capital — `rowTitle`'s rule in `@/api/documents`.
  const nameOf = (id: string | null): string | null => {
    const name = providers.find((p) => p.id === id)?.name ?? null;
    return name === null || name === '' ? name : name.charAt(0).toUpperCase() + name.slice(1);
  };
  const baseOf = (id: string): string | null => entries.find((e) => e.id === id)?.baseUnit ?? null;
  return {
    purchases: bought.data ? monthPurchases(bought.data.rows, bought.data.reversals, nameOf) : null,
    waste: thrown.data ? monthWaste(thrown.data.rows, thrown.data.reversals, baseOf, bases) : null,
    products: thrown.data ? thrownProducts(thrown.data, entries, factors) : null,
    purchasesFailed: bought.error ? apiErrorKey(bought.error) : null,
    wasteFailed: thrown.error ? apiErrorKey(thrown.error) : null,
  };
}

/**
 * The last four weeks of sales, by the hour — Números' first discovery. `8g`.
 * Round 2 reads what each customer leaves off the same rows, so that card costs
 * no request.
 *
 * ⚠️ HEADERS ONLY: the hour and the money, never the lines.
 */
export function useSaleHours(): {
  readonly rows: readonly SaleHead[] | null;
  readonly hours: Hours | Locked | null;
  readonly ticket: Ticket | Locked | null;
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const today = isoDay(new Date());
  const since = dayStartOf(daysBefore(today, HOURS_WINDOW_DAYS));
  const rows = useQuery({
    queryKey: shopKey(saleHoursKey(since), shopId),
    queryFn: () => documentsBetween<SaleHead>(shopId as string, DOCUMENTS_TABLE.sale, SALE_TIME_COLUMNS, since, null),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 5 * 60_000,
  });
  return {
    rows: rows.data ?? null,
    hours: hoursOf(rows.data),
    ticket: ticketOf(rows.data, today),
    failed: rows.error ? apiErrorKey(rows.error) : null,
  };
}

/**
 * Every delivery header of the last `SUPPLIER_DAYS`, and every void since — the
 * supplier list's line and her page's *Este mes* (`8g`). ⚠️ Spelled as Números'
 * month is (`MONTH_PURCHASE_COLUMNS`), so the Números contract covers it; only
 * the window differs.
 */
export function useSupplierHeads(): {
  readonly heads: readonly PurchaseHead[] | null;
  readonly reversals: readonly ReversalRow[] | null;
  readonly today: string;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const shop = shopId as string;
  const today = isoDay(new Date());
  const since = supplierSince(today);
  const start = dayStartOf(since);
  const read = useQuery({
    queryKey: shopKey(supplierHeadsKey(since), shopId),
    queryFn: async () => ({
      rows: await documentsBetween<PurchaseHead>(shop, DOCUMENTS_TABLE.purchase, MONTH_PURCHASE_COLUMNS, start, null),
      reversals: await reversalsSince(shop, DOCUMENTS_TABLE.purchase, start),
    }),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 60_000,
  });
  return { heads: read.data?.rows ?? null, reversals: read.data?.reversals ?? null, today };
}

/** One supplier's delivery lines of the last `SUPPLIER_DAYS` — her *Lo que te trae*. */
export function useSupplierLines(providerId: string | null): {
  readonly lines: readonly SupplierLine[] | null;
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const since = dayStartOf(supplierSince(isoDay(new Date())));
  const read = useQuery({
    queryKey: supplierLinesKey(providerId, since),
    queryFn: () => supplierLines(providerId ?? '', since),
    enabled: ready && session !== null && providerId !== null,
    staleTime: 60_000,
  });
  return { lines: read.data ?? null, failed: read.error ? apiErrorKey(read.error) : null };
}

/**
 * Last week's write-offs, for *Tu semana*'s fourth card (`8g`, round 4) —
 * spelled exactly as the month's, so the Números contract covers the read; only
 * the window differs. `null` until both reads land.
 */
export function useWeekWaste(
  from: string,
  to: string,
): { readonly rows: readonly WasteHead[]; readonly reversals: readonly ReversalRow[] } | null {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const shop = shopId as string;
  const start = dayStartOf(from);
  const end = dayStartOf(daysBefore(to, -1));
  const thrown = useQuery({
    queryKey: shopKey(['month', 'waste-week', from], shopId),
    queryFn: async () => ({
      rows: await documentsBetween<WasteHead>(shop, DOCUMENTS_TABLE.waste, MONTH_WASTE_COLUMNS, start, end),
      reversals: await reversalsSince(shop, DOCUMENTS_TABLE.waste, start),
    }),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 5 * 60_000,
  });
  return thrown.data ?? null;
}

/**
 * Every product's delivery prices, six months back — Números' *lo que más
 * subió* (`8g`, round 3). ⚠️ The ROWS, not the card: the price unit and its
 * factor are the catalog's and the units', which the screen already holds from
 * `useSales`, so this costs one request and decides nothing.
 */
export function usePurchasePrices(): {
  readonly rows: readonly RiseRow[] | null;
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const since = risesSince(isoDay(new Date()));
  const rows = useQuery({
    queryKey: shopKey(risesKey(since), shopId),
    queryFn: () => purchasePricesSince(shopId as string, since),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 5 * 60_000,
  });
  return { rows: rows.data ?? null, failed: rows.error ? apiErrorKey(rows.error) : null };
}

/** What each product cost at its last delivery, for the computer's table of prices (`@/api/priceTable`). */
export function useLastCosts(): ReadonlyMap<string, number> {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const { entries } = useCatalog();
  const factors = useUnitFactors();
  const since = costsSince(isoDay(new Date()));
  const rows = useQuery({
    queryKey: shopKey(lastCostsKey(since), shopId),
    queryFn: () => purchasePricesSince(shopId as string, since, LAST_COST_COLUMNS),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 60_000,
  });
  return ultimosCostos(rows.data, entries, factors);
}

/**
 * Six months of daily sales, parsed, with everything the screen needs to say
 * each quantity in its own unit.
 *
 * ⚠️ `today` IS READ HERE, ONCE PER RENDER, AND HANDED DOWN. The pure functions
 * in `@/api/sales` take it as an argument (`R3`) so the suite can stand on a
 * month boundary; this is the one place the clock is looked at. It is the
 * phone's local date, which `isoDay` records is the shop's own day.
 *
 * ⚠️ A MINUTE OF STALENESS, `useToday`'s figure and its reason: a sale rung up
 * a minute ago belongs in *Hoy*. Switching period or grouping never re-fetches —
 * one read covers every bar (see `@/api/sales`).
 *
 * ⚠️ THE UNITS ARE `UNITS_KEY`'s CACHED READ, the one Vender already made, so
 * opening Números costs ONE new request — `useCosts`' arrangement. The catalog
 * is `useCatalog()`'s, for the same reason.
 *
 * ⚠️ NOT PERSISTED TO THE PHONE'S DISK. `@/api/persist` admits the reads a
 * shop needs to SELL with no signal; a report is something you look at when
 * you have one, and six months of rows is the largest thing this app reads.
 *
 * ⚠️ `enabled` IS VENDER'S (`14.2`): its order is set from these rows once a
 * day, so it asks only while today's is not set (`@/cart/useOrdenDelDia`) —
 * a cashier's phone, whose Inicio never reads them, then reads them once a day
 * rather than at every visit to the counter. Rows another screen already holds
 * are answered either way.
 */
export function useSales(options: { readonly enabled?: boolean } = {}): {
  readonly sales: Sales;
  readonly failed: ApiMessageKey | null;
  readonly today: string;
  readonly entries: readonly CatalogEntry[];
  readonly factors: UnitFactors;
} {
  const { session, ready } = useAuth();
  const { entries } = useCatalog();
  const units = useQuery({
    queryKey: UNITS_KEY,
    queryFn: catalogUnits,
    enabled: ready && session !== null,
    staleTime: Infinity,
  });
  const shopId = useShopId();
  const today = isoDay(new Date());
  const since = salesSince(today);
  const rows = useQuery({
    queryKey: shopKey(salesKey(since), shopId),
    queryFn: () => shopSales(shopId as string, since),
    enabled: ready && session !== null && shopId !== null && (options.enabled ?? true),
    staleTime: 60_000,
  });
  return {
    sales: salesFrom(rows.data, unitBasesFrom(units.data)),
    failed: rows.error ? apiErrorKey(rows.error) : null,
    today,
    entries,
    factors: unitFactorsFrom(units.data),
  };
}

/**
 * One product's prices on both sides, ready to draw. Plan task `7b`.
 *
 * ⚠️ `useCosts`' arrangement: the price unit and the factors come off the
 * catalog and units reads this phone already holds, so opening `Precios` from
 * Números costs ONE new query (two requests, side by side). ⚠️ The failure is
 * reported separately so a failed read does not spin for ever.
 *
 * ⚠️ `today` IS READ HERE, ONCE PER RENDER — the pure functions take it as an
 * argument so the suite can stand on a month boundary (`R3`).
 *
 * ⚠️ NOT PERSISTED — `pricesKey` is not in `PERSISTED_KEYS`; a report is looked
 * at with a signal, `useSales`' reason.
 */
export function usePrices(variantId: string | null): Prices & {
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const { entries } = useCatalog();
  const factors = useUnitFactors();
  const rows = useQuery({
    queryKey: pricesKey(variantId),
    queryFn: () => variantPriceHistory(variantId as string),
    enabled: ready && session !== null && variantId !== null && variantId !== '',
    staleTime: 60_000,
  });
  const entry = entries.find((one) => one.id === variantId);
  return {
    ...pricesFrom(rows.data, entry?.priceUnit ?? '', factors, isoDay(new Date())),
    failed: rows.error ? apiErrorKey(rows.error) : null,
  };
}

/**
 * The month download on Números. Plan task `7d`.
 *
 * ⚠️ `allowed` IS `canExport` OVER THE CALLER'S ROLE, and the screen draws
 * nothing when it is false — `0033` gives a cashier zero rows (ruled 2026-09-28).
 *
 * ⚠️⚠️ NOTHING IS READ UNTIL A TAP. `fetch` goes through the query cache so a
 * second tap on the same month inside a minute re-uses the answer, but a month
 * of the ledger is never read on the way into Números — the screen is opened
 * for its chart, and most visits never download anything. ⚠️ `exportKey` is not
 * in `PERSISTED_KEYS`, so none of it reaches the phone's disk.
 *
 * ⚠️ `members` RIDES `useWorkspaceMembers`, which `useMyRole` already has out —
 * the names the file resolves `created_by` to cost no read of their own.
 */
export function useMonthExport(): {
  readonly allowed: boolean;
  readonly members: readonly MemberRow[] | null;
  readonly fetch: (month: string) => Promise<MonthExport & { readonly failed: ApiMessageKey | null }>;
  /** The same month added up, for the PDF: one answer in place of a page per 500 lines. */
  readonly fetchStatement: (month: string, today: string) => Promise<StatementRead & { readonly failed: ApiMessageKey | null }>;
} {
  const queries = useQueryClient();
  const shopId = useShopId();
  const role = useMyRole();
  const { data } = useWorkspaceMembers();
  return {
    allowed: canExport(role),
    members: data ?? null,
    fetch: async (month: string) => {
      try {
        const rows = await queries.fetchQuery({
          queryKey: shopKey(exportKey(month), shopId),
          // ⚠️ A TAP, SO NO `enabled` GUARDS IT: the button is drawn only once her
          // role is known, which needs the shop — and if it ever were not, this
          // fails and says so rather than asking for `workspace_id=eq.null`.
          queryFn: () => (shopId === null ? Promise.reject(new Error('no shop open')) : monthRows(shopId, month)),
          staleTime: 60_000,
          // ⚠️⚠️ `always`, `8g`, 2026-10-20 (the offline report's round 3): since
          // `QueryProvider` tells the library the signal, a `fetchQuery` offline
          // is PAUSED — the button sat on *Preparando…* until the signal came back
          // and then opened the share sheet by itself, minutes later. This is a
          // tap, not a read on screen, so it is sent, fails, and says *Sin
          // conexión* as it did before the signal was wired — the mutations' rule.
          networkMode: 'always',
        });
        return { ...exportFrom(rows), failed: null };
      } catch (error) {
        return { ...exportFrom(null), failed: apiErrorKey(error) };
      }
    },
    fetchStatement: async (month: string, today: string) => {
      try {
        const answer = await queries.fetchQuery({
          queryKey: shopKey(statementKey(month), shopId),
          queryFn: () => (shopId === null ? Promise.reject(new Error('no shop open')) : monthStatement(shopId, month)),
          staleTime: 60_000,
          // ⚠️ `always`, the rows' reason above: a tap fails now, it does not wait for signal.
          networkMode: 'always',
        });
        return { ...statementFrom(answer, month, today), failed: null };
      } catch (error) {
        return { state: 'unreadable', failed: apiErrorKey(error) };
      }
    },
  };
}

// ============================================================================
// WHAT THE SHOP BOUGHT AND SOLD LATELY — the list every correction is reached
// from. Plan task `5h-ii-a`.
// ============================================================================

/**
 * One kind's recent documents, with their lines, newest first.
 *
 * ⚠️⚠️ IT TAKES A KIND AND FIRES ONE QUERY, WHICH IS WHY A SCREEN SHOWING BOTH
 * CALLS IT TWICE AND CACHES THEM SEPARATELY. PostgREST reads one table per
 * request and there is no union over `purchase` and `sale`; `documentsKey` puts
 * the kind in the key so the two answers can never be served for each other —
 * which on this screen would be a wrong list under a correction button.
 *
 * ⚠️ THE PROVIDERS COME FROM `useProviders(null)`, `useCosts`' arrangement: the
 * directory read alone, with the memory query skipped entirely on a null
 * provider, so nothing here can poison the prefill Comprar reads. A purchase's
 * counterparty is resolved from it rather than embedded — see `ShopDocument`.
 *
 * ⚠️ A MINUTE, LIKE `useCosts` AND UNLIKE THE CATALOG'S FIVE. This is the screen
 * somebody opens BECAUSE they just keyed something and want to look at it, and
 * `5h-ii-b` will invalidate this key the moment it voids a document.
 *
 * ⚠️⚠️ IT REPORTS ITS FAILURE, WHICH IS THE OPPOSITE OF `useMagnitude` AND IS
 * DELIBERATE. That guard is silent because a screen cannot tell a warning it
 * withheld from one it had no reason to give. **This screen is nothing but the
 * read**: a list that cannot say *this phone could not ask* would show *no hay
 * compras* to a shopkeeper who keyed one an hour ago, which is the one sentence
 * on this screen that must never be wrong.
 */
export function useDocuments(kind: DocumentKind): Documents & {
  readonly failed: ApiMessageKey | null;
} {
  const { session, ready } = useAuth();
  const shopId = useShopId();
  const { providers } = useProviders(null);

  const rows = useQuery({
    queryKey: shopKey(documentsKey(kind), shopId),
    queryFn: () => recentDocuments(shopId as string, kind),
    enabled: ready && session !== null && shopId !== null,
    staleTime: 60_000,
  });

  return {
    // ⚠️ `documentsFrom` IS HANDED `undefined` UNCHANGED, and that is the point
    // of its first line: a read in flight and a read that failed are both
    // `unknown` rather than a confident empty list.
    ...documentsFrom(kind, rows.data, providers),
    failed: rows.error ? apiErrorKey(rows.error) : null,
  };
}

// ============================================================================
// PUTTING A DOCUMENT RIGHT — `Corregir` and `Eliminar`. Plan task `5h-ii-b`.
// ============================================================================

/** What a correction ended in. */
export interface Corrected {
  /** ⚠️ `null` FOR AN `Eliminar`, and the cart for a `Corregir`. */
  readonly prefill: Prefill | null;
}

/**
 * Cancels a document, and — for a `Corregir` — hands back the cart to re-key it
 * into.
 *
 * ⚠️⚠️ THE VOID HAPPENS FIRST AND THE CART IS TOUCHED ONLY ON SUCCESS, which is
 * the whole of the ordering. A screen that loaded the cart and voided on commit
 * would have two writes to keep together, the second of them through the OUTBOX
 * — so a correction keyed with no signal would queue a fresh delivery while the
 * wrong one still stood, which is a DUPLICATE rather than a correction. That is
 * `5h-ii-c`'s territory, and this ordering is what keeps it out of this row.
 *
 * ⚠️ AND IT MEANS AN ABANDONED CORRECTION LEAVES THE DOCUMENT GONE. She voided
 * it, which is what she asked for and what the question said would happen; if
 * she then walks away from the capture screen, `Lo último` shows the delivery
 * removed and she can key it again. **Nothing is silently wrong** — the ledger
 * says exactly what she asserted.
 *
 * ⚠️ THE CACHES ARE INVALIDATED BEFORE THE PROMISE RESOLVES, so the list the
 * screen is standing on cannot serve a row for a document that no longer
 * stands. Which caches is `staleAfterVoid`'s answer, not this hook's.
 *
 * ⚠️⚠️ `failed` IS THE SENTENCE AND NOT THE KEY, WHICH IS THE OPPOSITE OF EVERY
 * READ HOOK IN THIS FILE AND IS `R12` RATHER THAN A PREFERENCE. A route may not
 * import `@/api/errors` — the conventions gate reads `src/app/**` for exactly
 * that — and the reads get away with a key because `documentsLine`,
 * `costsLine` and their kin turn it into words inside `src/api/`. There is no
 * such pure renderer on a write path, so the hook does what
 * `useSetMyDisplayName` does: `apiErrorMessage` chooses, and the screen prints.
 * ⚠️ WHICH sentence is still a decision `app/test/api-errors.test.ts` pins —
 * `TD003` is `notAllowed`, the one API error here that means *you may not*.
 */
export function useCorrectDocument(): {
  readonly correct: (document: ShopDocument, how: Correction) => Promise<Corrected | null>;
  readonly working: boolean;
  readonly failed: string | null;
  readonly forget: () => void;
} {
  const queries = useQueryClient();
  // ⚠️ `8g`: whether a typed sale price includes IVA, so a corrected sale comes
  // back at its own price in the shop's own terms (`prefillOf`).
  const workspace = useWorkspace();
  const mutation = useMutation({
    mutationFn: async ({
      document,
      how,
    }: {
      document: ShopDocument;
      how: Correction;
    }): Promise<Corrected> => {
      await voidDocument(document.kind, document.id, how);
      await Promise.all(
        staleAfterVoid(document).map((queryKey) => queries.invalidateQueries({ queryKey })),
      );
      return {
        prefill: how === 'corregir' ? prefillOf(document, undefined, workspace?.pricesIncludeTax ?? true) : null,
      };
    },
  });

  return {
    // ⚠️ IT RESOLVES `null` ON A FAILURE RATHER THAN REJECTING, so the screen
    // has one branch and no `.catch` — `useSetMyDisplayName`'s arrangement. The
    // sentence is in `failed`.
    correct: async (document, how) => {
      try {
        return await mutation.mutateAsync({ document, how });
      } catch {
        return null;
      }
    },
    working: mutation.isPending,
    failed: mutation.error ? apiErrorMessage(mutation.error) : null,
    // ⚠️⚠️ THE SCREEN MUST CALL THIS WHENEVER IT OPENS OR CLOSES THE QUESTION, and
    // it is exported rather than handled here because only the screen knows when
    // the question changed. **TanStack keeps `error` until the NEXT `mutate`**, so
    // without it a refusal on one document is still on screen when she asks about
    // the next one — and the box would show *pídele a un encargado* where the
    // question should be, about a document nobody had refused her.
    forget: mutation.reset,
  };
}

/**
 * §5's readings, read back for the owner's panel. Plan task `5P-a`.
 *
 * ⚠️ ASKED ONLY WHILE THE PANEL IS OPEN AND ONLY FOR THE OWNER — ruling 45,
 * and `@/api/pilot`'s `canRead`. `pilot_reading_select` answers anybody else
 * with zero rows and no error, which a panel would draw as *no readings yet*.
 *
 * ⚠️ `since` IS FIXED WHEN THE PANEL OPENS, not per render: a key that moved
 * every render would refetch in a loop. Not persisted — `pilotKey` is not in
 * `PERSISTED_KEYS`, and this is looked at with a signal.
 */
export function usePilotReadings(open: boolean): {
  readonly rows: readonly PilotRow[] | null;
  readonly failed: ApiMessageKey | null;
  readonly allowed: boolean;
} {
  const { session, ready } = useAuth();
  const workspace = useWorkspace();
  const role = useMyRole();
  const allowed = canRead(role);
  const since = useMemo(() => pilotSince(new Date()), [open]);
  const workspaceId = workspace?.id ?? null;
  const rows = useQuery({
    queryKey: pilotKey(workspaceId, since),
    queryFn: () => pilotReadingsSince(workspaceId as string, since),
    enabled: open && ready && session !== null && allowed && workspaceId !== null,
    staleTime: 0,
  });
  return {
    rows: rows.data ?? null,
    failed: rows.error ? apiErrorKey(rows.error) : null,
    allowed,
  };
}


/**
 * ⚠️ `8o`: THE FILE A PICTURE IS DRAWN FROM, ON THIS PHONE — or `null`, and the
 * row wears its initials (C8.14). The owner's canvas: *"Cada foto se baja una
 * vez y se queda en el teléfono … Sin señal se ve la que ya tienes; si nunca la
 * viste, sus iniciales. Nunca una foto rota."*
 *
 * ⚠️ NOT A QUERY. The answer is a FILE on the phone, which `@/lib/photoStore`
 * already keeps for ever under a name that never goes stale; a second copy of it
 * in TanStack's cache would be one more thing to persist and one more answer to
 * *is it there?*. A row that mounts asks once; a failure waits a minute.
 */
export function usePhoto(picture: Picture | null, size: PhotoSize): string | null {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  const key = picture === null ? null : photoKey(picture, size);
  const [uri, setUri] = useState<string | null>(() => (key === null ? null : keptPhoto(key)));
  useEffect(() => {
    if (key === null || picture === null) {
      setUri(null);
      return;
    }
    const kept = keptPhoto(key);
    setUri(kept);
    if (kept !== null || token === null || !mayFetch(key)) return;
    let live = true;
    const request = photoRequest(picture, size, token);
    void fetchPhoto(key, request.url, request.headers).then((got) => {
      if (live && got !== null) setUri(got);
    });
    return () => {
      live = false;
    };
    // ⚠️ THE KEY IS THE PICTURE: its bucket, path and size — a new `picture`
    // object for the same path must not ask again. And whether anyone is signed
    // in: a cold open renders before the stored session is read.
  }, [key, token === null]);
  return uri;
}

/**
 * ⚠️ `8o`: PUTS THE SHOP'S OWN PHOTO ON A PRODUCT IT MADE — both files into
 * `producto`, then the one-column patch, then both files into this phone's
 * store so it never downloads what it just took. `true` when the row carries it.
 *
 * ⚠️ THE PATH IS NAMED BY THE CALLER, ONCE, WHEN THE PHOTO IS TAKEN (`fileId`):
 * a retry after a weak signal uploads to the same path and finds it already
 * there, which is Te lo compro's arrangement (`useRequestCollection`).
 *
 * ⚠️ THE PRODUCT IS SAVED FIRST, ALWAYS, BY WHOEVER CALLS THIS. A photo that
 * cannot go up leaves a product with its initials, which is a finished product
 * (C8.14) — never one that could not be created.
 *
 * ⚠️ `CATALOG_KEY` IS INVALIDATED LAST, after the files are on the phone, so
 * the row that comes back with its new path finds its picture already there.
 */
export function useProductPhotoSave() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function save(workspaceId: string, variantId: string, photo: ProductPhoto, fileId: string): Promise<boolean> {
    const path = newPhotoPath(workspaceId, fileId);
    setBusy(true);
    try {
      await uploadProductPhoto(path, 'large', await photoBytes(photo.large));
      await uploadProductPhoto(path, 'thumb', await photoBytes(photo.thumb));
      await patchVariant(variantId, imagePatch(path));
      const picture: Picture = { bucket: SHOP_PHOTO_BUCKET, path };
      await keepPhoto(photoKey(picture, 'large'), photo.large.uri);
      await keepPhoto(photoKey(picture, 'thumb'), photo.thumb.uri);
      return true;
    } catch {
      return false;
    } finally {
      await queries.invalidateQueries({ queryKey: CATALOG_KEY });
      setBusy(false);
    }
  }

  return { save, busy };
}
