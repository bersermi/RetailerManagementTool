// ============================================================================
// WHAT SURVIVES THE APP BEING KILLED. Plan task `6d`.
//
// ⚠️⚠️ WHAT THIS SUITE CAN SEE AND WHAT IT CANNOT, SAID FIRST. It reads
// `@/api/persist` against the key definitions in the eleven modules that own
// them, so it can prove that the allow-list still names keys this app actually
// queries, that the refused ones are refused, and that a failed read is never
// written to disk. **It cannot prove that anything reaches the phone's SQLite**
// — `createSyncStoragePersister`, `expo-sqlite` and the mount are all in
// `@/api/QueryProvider`, which no node suite can load. That half is a person
// with a phone in airplane mode, and `6d`'s row says exactly what to tap.
//
// ⚠️⚠️ THE ASSERTION THAT EARNS ITS KEEP IS THE SECOND BLOCK, AND IT IS NOT
// ABOUT PERSISTENCE AT ALL. `PERSISTED_KEYS` is six string literals. The keys
// it is meant to name are built in `@/api/catalog`, `@/api/workspace`,
// `@/api/invites` and `@/api/providers`, and **nothing connects the two**: rename
// `CATALOG_KEY` to `['catalog', 'products']` and the app compiles, the app runs,
// every test but this one passes, and the catalog silently stops being written
// to disk. Typing is no help — both sides are `readonly string[]`.
//
// ⚠️ IT REACHES NO COMPONENT (`R2`) and it is `.ts`.
// ============================================================================

import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient, dehydrate, hashKey, hydrate } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { CATALOG_KEY, UNITS_KEY } from '@/api/catalog';
import { VARIANT_EDIT_KEY } from '@/api/catalogEdit';
import { costsKey } from '@/api/costs';
import { documentsKey } from '@/api/documents';
import { LOCATIONS_KEY } from '@/api/invites';
import { MAGNITUDE_KEY } from '@/api/magnitude';
import { INVITES_KEY, MEMBERS_KEY } from '@/api/members';
import { PENDING_REQUESTS_KEY } from '@/api/approvals';
import {
  CACHE_GC_TIME,
  CACHE_KEY,
  CACHE_MAX_AGE,
  CACHE_SHAPE,
  CACHE_THROTTLE_MS,
  PERSISTED_KEYS,
  SHOP_KEYED,
  asLastGood,
  cacheMemory,
  forgetCache,
  keyedByShop,
  setMemoryForgetter,
  shouldPersistKey,
  shouldPersistQuery,
} from '@/api/persist';
import { PROVIDERS_KEY, memoryKey } from '@/api/providers';
import { MY_REQUESTS_KEY } from '@/api/requests';
import { TODAY_KEY } from '@/api/today';
import { MY_WORKSPACES_KEY, shopKey } from '@/api/workspace';
import type { DeviceStore } from '@/lib/store';

/** A `success` query on a given key — the shape `shouldDehydrateQuery` is handed. */
function resolved(queryKey: readonly unknown[]) {
  return { queryKey, state: { status: 'success' } };
}

describe('the allow-list is a decision, and its size is the part that is checked', () => {
  it('is exactly eight roots, because a ninth decides what a shopkeeper may be shown offline', () => {
    // ⚠️ A COUNT AND NOT A SNAPSHOT, which would be this file asserting itself.
    // What is load-bearing is that the SIZE is fixed: every entry here is a row
    // written to a phone's disk and read back as fact when there is no signal,
    // and `@/api/persist`'s header carries the one rule a ninth has to pass —
    // a stale answer must beat no answer, and must not be a false statement.
    // ⚠️ Eight since 2026-10-20: her role, and today's takings.
    expect(PERSISTED_KEYS).toHaveLength(8);
  });

  it('names no root twice, and no root is empty', () => {
    // ⚠️ AN EMPTY ROOT WOULD PERSIST THE ENTIRE CACHE and `every` on `[]` is
    // `true`, so it would do it silently and pass every other test in this file.
    for (const root of PERSISTED_KEYS) expect(root.length).toBeGreaterThan(0);
    const spellings = PERSISTED_KEYS.map((root) => root.join('/'));
    expect(new Set(spellings).size).toBe(PERSISTED_KEYS.length);
  });
});

describe('every persisted root still names a key this app queries', () => {
  // ⚠️⚠️ THIS IS THE BLOCK THE HEADER IS ABOUT. Each case imports the key from
  // the module that DEFINES it, so a rename over there turns this red rather
  // than turning persistence off.

  it('persists the shop itself — `draftOf` takes its id and its IVA flag', () => {
    expect(shouldPersistKey(MY_WORKSPACES_KEY)).toBe(true);
  });

  it('persists the locations, without which a basket is refused outright', () => {
    // ⚠️⚠️ THE ONE MOST LIKELY TO BE READ AS OPTIONAL AND IS NOT. `useCatalog`
    // resolves `locationId` from this read alone; `draftOf` answers a null
    // location with `no-location`, so `canCommit` is false and the commit
    // control is NOT DRAWN. Without this entry a cold start with no signal
    // cannot ring up a sale at all — see `@/api/persist`'s header.
    expect(shouldPersistKey(LOCATIONS_KEY)).toBe(true);
  });

  it('persists the catalog and the units it is priced in', () => {
    expect(shouldPersistKey(CATALOG_KEY)).toBe(true);
    expect(shouldPersistKey(UNITS_KEY)).toBe(true);
  });

  it('persists the supplier list and what each supplier last charged', () => {
    expect(shouldPersistKey(PROVIDERS_KEY)).toBe(true);
    // ⚠️ A FAMILY AND NOT A KEY — the provider's id is the segment under it, so
    // this is the assertion that the match is a PREFIX. Without the memory every
    // row on Comprar is C3.12's dash, which C3.13 blocks the commit on.
    expect(shouldPersistKey(memoryKey('a3f1'))).toBe(true);
    expect(shouldPersistKey(memoryKey(null))).toBe(true);
  });

  it('persists her role, without which an owner is nobody after an offline restart', () => {
    // ⚠️ RULED 2026-10-20 (*"Go ahead with A and B"*). `useMyRole` rides this
    // read; refused, an owner's price changes, *Editar*, *Nuevo* and *Tu
    // equipo* vanished offline with no word why. The fence is still RLS.
    expect(shouldPersistKey(MEMBERS_KEY)).toBe(true);
  });
});

describe('nothing derived from the ledger is written to disk', () => {
  // ⚠️ EACH OF THESE IS IMPORTED FROM ITS OWN MODULE for the same reason the
  // block above is: a key renamed into the persisted namespace by accident —
  // `['catalog', …]` is two words away from most of these — would start writing
  // money to disk, and nothing else in this repository would notice.

  it("keeps today's takings, because `useToday` shows them only on the day they were read", () => {
    // ⚠️⚠️ REFUSED UNTIL 2026-10-20 — *a figure labelled today restored from
    // yesterday's disk is false* — and that sentence is now false by
    // construction: `rowsOfToday` withholds a read made on any other day
    // (`app/test/api-today.test.ts`). Kept, *Hoy* still adds up after an offline
    // restart.
    expect(shouldPersistKey(TODAY_KEY)).toBe(true);
  });

  it('refuses `Lo último`, because `useUnsent` already answers it truthfully offline', () => {
    expect(shouldPersistKey(documentsKey('sale'))).toBe(false);
    expect(shouldPersistKey(documentsKey('purchase'))).toBe(false);
  });

  it('refuses the cost history and the typical quantities', () => {
    expect(shouldPersistKey(costsKey('a3f1'))).toBe(false);
    expect(shouldPersistKey(MAGNITUDE_KEY)).toBe(false);
  });

  it('refuses the invitations and requests, which nothing on a counter needs', () => {
    // ⚠️ THE REAL FENCE IS RLS, ON A SERVER THIS PHONE CANNOT REACH. The roster
    // left this list on 2026-10-20 for her role (above); these did not.
    expect(shouldPersistKey(INVITES_KEY)).toBe(false);
    expect(shouldPersistKey(PENDING_REQUESTS_KEY)).toBe(false);
    expect(shouldPersistKey(MY_REQUESTS_KEY)).toBe(false);
  });

  it("refuses `Editar`'s per-variant reads, which could not be saved offline anyway", () => {
    // ⚠️ IT SHARES A NAMESPACE WITH THE CATALOG — `['catalog', 'settings']`
    // beside `['catalog', 'variants']` — so it is the closest thing this app has
    // to a key a prefix match could swallow by mistake. (`['catalog', 'prices']`
    // was the other, until `8i` stopped reading a variant's dated price rows.)
    expect(shouldPersistKey([...VARIANT_EDIT_KEY, 'a3f1'])).toBe(false);
  });

  it('refuses a bare namespace, so an invalidation sweep is never persisted', () => {
    // ⚠️ THE MATCH IS A PREFIX IN ONE DIRECTION ONLY. `['workspace']` is what
    // `@/api/approvals` describes sweeping with; a key SHORTER than a root must
    // not match it.
    expect(shouldPersistKey(['workspace'])).toBe(false);
    expect(shouldPersistKey(['catalog'])).toBe(false);
    expect(shouldPersistKey(['providers'])).toBe(false);
    expect(shouldPersistKey([])).toBe(false);
  });
});

describe('a read is written when it holds data, whatever its last attempt said', () => {
  // ⚠️⚠️ BOTH HALVES ARE THE SAME FAILURE, ARRIVING FROM OPPOSITE SIDES. Writing
  // a read that NEVER resolved hydrates the empty screen `6d` exists to prevent.
  // Leaving out a read whose REFRESH failed — the rule until 2026-10-20 — threw
  // away the catalog it still held: measured on the Android emulator, the second
  // offline restart opened Vender on *Cargando productos…*.

  it('writes a resolved catalog', () => {
    expect(shouldPersistQuery(resolved(CATALOG_KEY))).toBe(true);
  });

  it('refuses a catalog read that is still out', () => {
    expect(shouldPersistQuery({ queryKey: CATALOG_KEY, state: { status: 'pending' } })).toBe(false);
  });

  it('refuses a catalog read that failed with nothing in it', () => {
    expect(shouldPersistQuery({ queryKey: CATALOG_KEY, state: { status: 'error' } })).toBe(false);
    expect(
      shouldPersistQuery({ queryKey: CATALOG_KEY, state: { status: 'error', data: undefined } }),
    ).toBe(false);
  });

  it('writes a catalog whose refresh failed, with the rows it still holds', () => {
    // ⚠️⚠️ THE MEASURED ONE. Offline, the restored catalog's refetch fails and
    // the query turns `error` with its data intact; this is what keeps it.
    expect(
      shouldPersistQuery({ queryKey: CATALOG_KEY, state: { status: 'error', data: [{ id: 'v1' }] } }),
    ).toBe(true);
    // ⚠️ An EMPTY catalog is still a catalog — `[]` is data, `undefined` is not.
    expect(shouldPersistQuery({ queryKey: CATALOG_KEY, state: { status: 'error', data: [] } })).toBe(
      true,
    );
  });

  it('still refuses a failed refresh of a read that is not on the list', () => {
    expect(
      shouldPersistQuery({ queryKey: documentsKey('sale'), state: { status: 'error', data: [] } }),
    ).toBe(false);
  });

  it('refuses a resolved read that is not on the list', () => {
    expect(shouldPersistQuery(resolved(MAGNITUDE_KEY))).toBe(false);
  });
});

describe('what is written is the last good copy', () => {
  /** A dehydrated client holding the given query states, as the persister hands it over. */
  function client(...states: { status: string; [field: string]: unknown }[]) {
    return {
      timestamp: 1,
      buster: 'v2',
      clientState: {
        mutations: [],
        queries: states.map((state, at) => ({ queryHash: `q${at}`, queryKey: ['q', at], state })),
      },
    };
  }

  it('writes a failed refresh as the success it last was', () => {
    // ⚠️⚠️ BECAUSE `hydrate` KEEPS AN `error` STATUS VERBATIM: restored as it
    // was, the catalog would come back `isError` with its rows in it.
    const failed = {
      status: 'error',
      data: [{ id: 'v1' }],
      dataUpdatedAt: 1_700_000_000_000,
      error: new Error('Network request failed'),
      errorUpdatedAt: 1_700_000_500_000,
      fetchFailureCount: 3,
      fetchFailureReason: new Error('Network request failed'),
      fetchStatus: 'idle',
    };
    const [written] = asLastGood(client(failed)).clientState.queries;
    expect(written.state).toMatchObject({
      status: 'success',
      data: [{ id: 'v1' }],
      error: null,
      fetchFailureCount: 0,
      fetchFailureReason: null,
    });
  });

  it('keeps how old the copy is, so the first read that can reach the server replaces it', () => {
    const [written] = asLastGood(
      client({ status: 'error', data: [], dataUpdatedAt: 1_700_000_000_000 }),
    ).clientState.queries;
    expect(written.state.dataUpdatedAt).toBe(1_700_000_000_000);
  });

  it('leaves a success, and a failure with nothing in it, exactly as they are', () => {
    const ok = { status: 'success', data: [{ id: 'v1' }], dataUpdatedAt: 5 };
    const empty = { status: 'error', error: new Error('x') };
    const input = client(ok, empty);
    const [first, second] = asLastGood(input).clientState.queries;
    expect(first).toBe(input.clientState.queries[0]);
    expect(second).toBe(input.clientState.queries[1]);
  });

  it('does not touch what it was handed — the live cache is the same objects', () => {
    const input = client({ status: 'error', data: [{ id: 'v1' }] });
    asLastGood(input);
    expect(input.clientState.queries[0].state.status).toBe('error');
  });
});

describe('the two durations, and the relationship between them', () => {
  it('trusts a restored cache for ever, which is a decision and not the default', () => {
    // ⚠️⚠️ THE LIBRARY'S OWN DEFAULT IS 86_400_000 — TWENTY-FOUR HOURS — and
    // taking it would empty the catalog of a shop that spent a weekend without
    // signal, which is the condition this row was written for. ✅ Ruled by the
    // owner 2026-09-28 (the thirty-third ruling); reversing it is this constant.
    expect(CACHE_MAX_AGE).toBe(Infinity);
    expect(CACHE_MAX_AGE).not.toBe(86_400_000);
  });

  it('keeps a persisted query in memory for at least as long as it trusts it', () => {
    // ⚠️⚠️ THE INVARIANT THAT WOULD OTHERWISE SHIP BROKEN AND INVISIBLE.
    // Dehydration walks the LIVE cache, so a query collected by `gcTime` is a
    // query the next save omits — the catalog would be written once and then
    // silently written back out. `gcTime` BELOW `maxAge` is a cache that
    // promises more than it keeps.
    expect(CACHE_GC_TIME).toBeGreaterThanOrEqual(CACHE_MAX_AGE);
  });

  it('throttles the disk harder than the library does, because the write is on the JS thread', () => {
    expect(CACHE_THROTTLE_MS).toBeGreaterThan(1_000);
  });
});

describe('the key it is stored under, and forgetting it', () => {
  it('is namespaced, because this store also holds the session', () => {
    // ⚠️ THE LIBRARY'S DEFAULT IS `REACT_QUERY_OFFLINE_CACHE`, which says
    // nothing about which app wrote it and sits in the same SQLite table the
    // Supabase session does.
    expect(CACHE_KEY).toBe('wera.query-cache');
    expect(CACHE_KEY).not.toBe('REACT_QUERY_OFFLINE_CACHE');
  });

  it('carries a shape version, so a phone holding the old shape discards it', () => {
    expect(CACHE_SHAPE).not.toBe('');
  });

  it('forgets the cache and leaves the session alone', () => {
    // ⚠️⚠️ THE ASSERTION IS THE SECOND HALF. `forgetCache` reaches into the
    // store that holds the Supabase session and the remembered route; removing
    // one key too many here signs a shopkeeper out of a shop she is standing in.
    const held: Record<string, string> = {
      'wera.query-cache': '{"buster":"v1"}',
      'sb-hweutzjhzvioswnjzqki-auth-token': '{"access_token":"…"}',
      'wera.last-screen': '/productos',
    };
    const store: DeviceStore = {
      getItem: (key) => held[key] ?? null,
      setItem: (key, value) => {
        held[key] = value;
      },
      removeItem: (key) => {
        delete held[key];
      },
    };

    forgetCache(store);

    expect(held['wera.query-cache']).toBeUndefined();
    expect(Object.keys(held).sort()).toEqual([
      'sb-hweutzjhzvioswnjzqki-auth-token',
      'wera.last-screen',
    ]);
  });

  it('empties the live cache first, because removing the key alone never worked', () => {
    // ⚠️⚠️ MEASURED 2026-10-20: after *Cerrar sesión* the store held the cache
    // again within seconds — the next save wrote the whole shop back from
    // memory, and the aviso's *"se borra la copia"* was false.
    const order: string[] = [];
    const store: DeviceStore = {
      getItem: () => null,
      setItem: () => {},
      removeItem: (key) => order.push(`removed ${key}`),
    };
    setMemoryForgetter(() => order.push('cleared'));
    try {
      forgetCache(store);
    } finally {
      setMemoryForgetter(null);
    }
    expect(order).toEqual(['cleared', 'removed wera.query-cache']);
  });

  it('still removes the key when no client is mounted to clear', () => {
    const removed: string[] = [];
    forgetCache({ getItem: () => null, setItem: () => {}, removeItem: (key) => removed.push(key) });
    expect(removed).toEqual(['wera.query-cache']);
  });

  it('survives a phone with no store at all', () => {
    // ⚠️ `undefined` IS A LEGITIMATE VALUE OF `cacheMemory()` — it is what node
    // sees, and it is what the first frames of a web build see. A log-out that
    // threw here would be a person unable to sign out of a device with a full
    // disk.
    expect(cacheMemory()).toBeUndefined();
    expect(() => forgetCache(undefined)).not.toThrow();
  });
});

// ============================================================================
// ⚠️⚠️ THE WIRING, READ AS TEXT — AND IT IS HERE BECAUSE NOTHING ELSE IN THIS
// REPOSITORY CAN SEE IT.
//
// Every block above proves the POLICY: which keys, which statuses, which
// durations. None of them proves that `@/api/QueryProvider` actually asks. That
// file imports `expo-sqlite` transitively and is a component, so `R2` and
// `vitest.config.ts` both keep it out of this suite — and the failure mode is
// the quiet one: reimplement the predicate inline, or drop the `gcTime` loop,
// and every assertion above stays green while nothing is written to the phone.
//
// ⚠️ SO IT ASSERTS THE CONSEQUENCE IT CAN REACH — that the binding names the
// policy rather than restating it — and leaves the behaviour to a phone in
// airplane mode. That is the same trade `auth-errors.test.ts`'s *"the library
// has exactly one caller"* block makes, and the same limit.
//
// ⚠️⚠️ COMMENTS ARE STRIPPED FIRST, AND THAT IS NOT A DETAIL. `QueryProvider`'s
// own header discusses `forgetCache` in prose; a matcher that read it would
// report the sign-out path as wired from a file that does not call it. It is
// the defect `conventions-gate.sh` spends a paragraph on.
// ============================================================================

describe('the binding names the policy rather than restating it', () => {
  const SRC = fileURLToPath(new URL('../src', import.meta.url));

  /** One source file with its comments removed. */
  function code(rel: string): string {
    return readFileSync(`${SRC}/${rel}`, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
  }

  const provider = code('api/QueryProvider.tsx');
  const auth = code('auth/AuthProvider.tsx');

  it('reads two real files, so nothing below can pass vacuously', () => {
    // ⚠️ RULE 4. A typo in either path throws, but a comment stripper that ate
    // the whole file would leave every `not.toMatch` below green.
    expect(provider.length).toBeGreaterThan(400);
    expect(auth.length).toBeGreaterThan(400);
    expect(provider).toMatch(/QueryClient/);
  });

  it('mounts the persisting provider and no longer mounts a bare one', () => {
    expect(provider).toMatch(/<PersistQueryClientProvider/);
    expect(provider).not.toMatch(/<QueryClientProvider/);
  });

  it('hands the dehydrate step this module’s predicate, not one of its own', () => {
    expect(provider).toMatch(/shouldDehydrateQuery:\s*shouldPersistQuery/);
    // ⚠️ `8g`, 2026-10-20: and no mutation — a held send is a draft on disk
    // with no function to run after a restart.
    expect(provider).toMatch(/shouldDehydrateMutation:\s*\(\)\s*=>\s*false/);
  });

  it('writes the last good copy through this module’s rewrite', () => {
    expect(provider).toMatch(/serialize:\s*\(client\)\s*=>\s*JSON\.stringify\(asLastGood\(client\)\)/);
  });

  it('reads an older update’s blob back through this module’s re-key (`10.4b-ii`)', () => {
    // ⚠️⚠️ WITHOUT IT THE FIRST OPEN WITH NO SIGNAL AFTER THE UPDATE FINDS NO
    // CATALOG — the block above this one measures it with the library's own
    // `hydrate`; this is the half that says the phone asks.
    expect(provider).toMatch(/deserialize:\s*\(stored: string\)\s*=>\s*keyedByShop\(JSON\.parse\(stored\)/);
  });

  it('tells the library the signal, from the app’s one signal and not a library', () => {
    // ⚠️ WITHOUT IT AN OFFLINE READ FAILS INSTEAD OF WAITING, AND NOTHING READS
    // AGAIN ON THE RECONNECT — measured 2026-10-20: Números kept *Sin dato*.
    expect(provider).toMatch(/from '@\/lib\/connectivityMonitor'/);
    expect(provider).toMatch(/subscribe\(\(next\)\s*=>\s*onlineManager\.setOnline\(next !== false\)\)/);
    expect(provider).not.toMatch(/expo-network/);
  });

  it('refreshes on the return to the app, and on nothing an `inactive` glance does', () => {
    expect(provider).toMatch(/refetchOnWindowFocus:\s*true/);
    expect(provider).toMatch(/state === 'active'\) focusManager\.setFocused\(true\)/);
    expect(provider).toMatch(/state === 'background'\) focusManager\.setFocused\(false\)/);
  });

  it('sends a write whatever the signal says, so none is held in memory and lost', () => {
    // ⚠️⚠️ THE DEFAULT `online` MODE PAUSES A MUTATION THE MOMENT THE LIBRARY
    // KNOWS THE PHONE IS OFFLINE — a *Guardar* that spins with no word.
    expect(provider).toMatch(/mutations:\s*\{\s*retry:\s*0,\s*networkMode:\s*'always'\s*\}/);
  });

  it('takes both durations from here, so neither can be inlined at the mount', () => {
    expect(provider).toMatch(/maxAge:\s*CACHE_MAX_AGE/);
    expect(provider).toMatch(/buster:\s*CACHE_SHAPE/);
    expect(provider).toMatch(/key:\s*CACHE_KEY/);
  });

  it('sets the keep-in-memory default from the same list it persists', () => {
    // ⚠️⚠️ THE ONE THAT FAILS SILENTLY IF IT GOES. Drop this loop and the
    // default `gcTime` of five minutes collects the catalog out of the cache
    // between two saves — persisted once, then silently un-persisted, with no
    // error anywhere. See `@/api/persist`'s header.
    expect(provider).toMatch(/of\s+PERSISTED_KEYS[\s\S]{0,120}gcTime:\s*CACHE_GC_TIME/);
  });

  it('forgets the cache on the log-out and on nothing else', () => {
    // ⚠️⚠️ THE DESIGN DECISION THIS PINS IS THE ONE THAT WOULD DESTROY THE ROW
    // IF IT MOVED. `onAuthStateChange` nulls the session on a failed token
    // refresh as well as on a log-out, and a failed refresh is what a shop with
    // no signal has all day — so a `forgetCache` reached from a session effect
    // would wipe the offline catalog at the one moment it is the only catalog
    // there is. `signOut` is the one deliberate "I am done" act in this app.
    const callers = globSync('**/*.{ts,tsx}', { cwd: SRC })
      .sort()
      .filter((rel) => rel !== 'api/persist.ts' && /forgetCache\s*\(/.test(code(rel)));
    expect(callers).toEqual(['auth/AuthProvider.tsx']);
    expect(auth).toMatch(/signOut\s*=\s*useCallback[\s\S]{0,900}forgetCache\(cacheMemory\(\)\)/);
  });

  it('forgets only after the session is gone, so no open screen reads the shop back in', () => {
    expect(auth).toMatch(/await supabase\.auth\.signOut\(\{ scope: 'local' \}\);[\s\S]{0,300}forgetCache\(cacheMemory\(\)\)/);
  });

  it('hands `forgetCache` the live client to empty, and takes it back on unmount', () => {
    expect(provider).toMatch(/setMemoryForgetter\(\(\) => client\.clear\(\)\)/);
    expect(provider).toMatch(/return \(\) => setMemoryForgetter\(null\)/);
  });
});

// ============================================================================
// ⚠️⚠️ `10.4b-ii`: WHAT AN OLDER UPDATE WROTE IS FOUND UNDER THE SHOP. Five of the
// eight are keyed `[...root, shopId]` since that row, and a phone that takes the
// update holds them under the old keys. This block builds that phone's blob with
// the library's own `dehydrate`, passes it through `keyedByShop` and the
// library's own `hydrate`, and reads it back by the key the hooks now ask — the
// round trip a phone makes on its first open after the update. ⚠️ It cannot
// prove the phone runs `deserialize`: the binding block pins that, and his open
// in airplane mode is the rest.
// ============================================================================

describe('what an older update wrote is found under the shop', () => {
  const SHOP = 'b7e5c1d0-0000-4000-8000-000000000001';
  const OTHER = 'b7e5c1d0-0000-4000-8000-000000000002';
  const MOVED: readonly (readonly string[])[] = [LOCATIONS_KEY, CATALOG_KEY, PROVIDERS_KEY, MEMBERS_KEY, TODAY_KEY];
  const KEPT: readonly (readonly unknown[])[] = [MY_WORKSPACES_KEY, UNITS_KEY, memoryKey('p1')];

  /** What each old entry held, and when it was read. */
  const HELD: readonly { readonly key: readonly unknown[]; readonly data: unknown; readonly at: number }[] = [
    { key: LOCATIONS_KEY, data: [{ id: 'l1', name: 'La tienda' }], at: 2_000 },
    { key: CATALOG_KEY, data: [{ id: 'v1', name: 'Queso fresco' }], at: 3_000 },
    { key: UNITS_KEY, data: [{ code: 'kg' }], at: 4_000 },
    { key: PROVIDERS_KEY, data: [{ id: 'p1', name: 'compra directa' }], at: 5_000 },
    { key: memoryKey('p1'), data: [{ variant_id: 'v1' }], at: 6_000 },
    { key: MEMBERS_KEY, data: [{ user_id: 'u1', role: 'owner' }], at: 7_000 },
    { key: TODAY_KEY, data: [{ id: 's1' }], at: 8_000 },
  ];

  /** A phone's store as the update before this one wrote it, through JSON as the store holds it. */
  function oldBlob(shops: readonly { readonly id: string }[] = [{ id: SHOP }]) {
    const client = new QueryClient();
    client.setQueryData(MY_WORKSPACES_KEY, shops, { updatedAt: 1_000 });
    for (const held of HELD) client.setQueryData(held.key, held.data, { updatedAt: held.at });
    return JSON.parse(JSON.stringify({ timestamp: 9_000, buster: CACHE_SHAPE, clientState: dehydrate(client) }));
  }

  /** The blob restored into a fresh client by the library itself. */
  function restored(blob: { clientState: Parameters<typeof hydrate>[1] }): QueryClient {
    const client = new QueryClient();
    hydrate(client, blob.clientState);
    return client;
  }

  it('names the five old keys as the modules that own them spell them', () => {
    expect(SHOP_KEYED.map((root) => [...root])).toEqual(MOVED.map((root) => [...root]));
  });

  it('keeps every one of the five on the phone under the shop', () => {
    for (const root of SHOP_KEYED) expect(shouldPersistKey(shopKey(root, SHOP))).toBe(true);
  });

  it('measures what it prevents: restored as written, nothing is where the hooks now look', () => {
    // ⚠️⚠️ THE FAILURE, ON THE LIBRARY'S OWN HYDRATE: no stores, so no slider.
    const client = restored(oldBlob());
    for (const root of SHOP_KEYED) expect(client.getQueryData(shopKey(root, SHOP))).toBeUndefined();
  });

  it('finds all five under the shop, their rows and their age untouched, and no copy left behind', () => {
    const client = restored(keyedByShop(oldBlob()));
    for (const held of HELD.filter((h) => MOVED.includes(h.key as readonly string[]))) {
      expect(client.getQueryData(shopKey(held.key, SHOP))).toEqual(held.data);
      expect(client.getQueryState(shopKey(held.key, SHOP))?.dataUpdatedAt).toBe(held.at);
      expect(client.getQueryData(held.key)).toBeUndefined();
    }
  });

  it('leaves the shop list, the units and each supplier’s memory where they were', () => {
    const client = restored(keyedByShop(oldBlob()));
    for (const key of KEPT) expect(client.getQueryData(key)).toBeDefined();
    expect(client.getQueryCache().getAll()).toHaveLength(HELD.length + 1);
  });

  it('hashes every moved key as the library does, because `hydrate` finds a query by its hash', () => {
    for (const query of keyedByShop(oldBlob()).clientState.queries) {
      expect(query.queryHash).toBe(hashKey(query.queryKey));
    }
  });

  it('opens the first shop of the restored list, as `useWorkspace` does', () => {
    const client = restored(keyedByShop(oldBlob([{ id: SHOP }, { id: OTHER }])));
    expect(client.getQueryData(shopKey(CATALOG_KEY, SHOP))).toBeDefined();
    expect(client.getQueryData(shopKey(CATALOG_KEY, OTHER))).toBeUndefined();
  });

  it('drops the five when no shop was restored — they were read for a business Wera does not open', () => {
    const blob = keyedByShop(oldBlob([]));
    const keys = blob.clientState.queries.map((query: { queryKey: readonly unknown[] }) => query.queryKey);
    for (const root of SHOP_KEYED) {
      expect(keys.some((key: readonly unknown[]) => key[0] === root[0] && key[1] === root[1])).toBe(false);
    }
    expect(keys).toHaveLength(KEPT.length);
  });

  it('changes nothing in a blob written since the update', () => {
    const once = keyedByShop(oldBlob());
    expect(keyedByShop(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it('never throws, because a throw while restoring discards the whole cache', () => {
    // ⚠️ `persistQueryClientRestore` answers a throw by removing the stored client.
    const junk: unknown[] = [null, {}, { clientState: {} }, { clientState: { queries: 'x' } },
      { clientState: { queries: [null, {}, { queryKey: 'x' }, { queryKey: ['workspace', 'mine'], state: null }] } }];
    for (const blob of junk) expect(() => keyedByShop(blob as never)).not.toThrow();
  });
});
