// ============================================================================
// HOW A SCREEN REACHES THE DATABASE. Plan tasks `10.5-iii-b` (her way out),
// `10.5-iv-a-i` (the kitchens close to her, and their photos), `10.5-iv-a-ii`
// (the trades' names, for a kitchen's page), `10.5b-iii-a` (her reservations),
// `10.5b-iii-b` (her stars about a kitchen), `10.9d-ii` (the kitchens she follows) and
// `10.9e-iii` (her loyalty cards, her phone's code, a scan and a claim).
//
// ⚠️ A SCREEN NEVER CALLS `@/api/calls` ITSELF — Wera's R12, as in Wera Cocina
// (`cocina/src/api/hooks.ts`, whose two deletion hooks these are, copied): a
// hook here owns the query key, when the read may run, and what it means. Every
// read waits for the stored session to be looked for and needs a login: a read
// sent with no session asks the database as nobody, and nothing is readable
// without an account (ADR-035 §2.7).
// ============================================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  OWNERS_KEY,
  PLATE_PENDING_CODE,
  businessesThatGo,
  deleteErrorMessage,
  ownersKey,
  type Business,
  type DeleteArgs,
} from '@/api/account';
import {
  APARTADOS_KEY,
  POSICION_KEY,
  apartadosFrom,
  apartadosKey,
  fallaDe,
  posicionKey,
  type Apartado,
  type Calificacion,
  type Eleccion,
  type Falla,
  type Posicion,
} from '@/api/apartados';
import {
  accountOwners,
  cancelMyReservation,
  deleteMyAccount,
  giveMyYes,
  joinMyAccount,
  kitchenGiros,
  makeJoinToken,
  myFollows,
  myReservationRows,
  myStanding,
  onOfferNow,
  photoRequest,
  plateStillPending,
  rateKitchen,
  reservePlate,
  revokeApple,
  setMyFollow,
  claimWithCode,
  myCards,
  registerMyKey,
  stampWithCode,
  myConsent,
  myNotificationKinds,
  setMyConsent,
  setNotificationSwitch,
  myWall,
} from '@/api/calls';
import {
  AVISOS_KEY,
  CONSENTIMIENTO_KEY,
  avisosKey,
  consentimientoKey,
  type Aviso,
  type Consentimiento,
} from '@/api/push';
import { juntoAlgo, type Union } from '@/api/cuenta';
import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { TARJETAS_KEY, tarjetasKey, type MyCardRow, type ScanRow } from '@/api/tarjeta';
import { guardarLlave, leerLlave, type Llave } from '@/lib/llave';
import { faseDe, guardarPide, leerPide, type Fase } from '@/lib/muro';
import { deviceStore } from '@/lib/store';
import { tarjetaErrorMessage } from '@/lib/tarjeta';
import { COCINAS_KEY, cocinasKey, girosKey, type Giro, type Kitchen } from '@/api/cocinas';
import { apartadosConCola, deLaUsuaria } from '@/api/cola';
import { hayPendientes, pendientesDe } from '@/lib/apartados';
import { guardarBoletos, leerBoletos } from '@/lib/boletos';
import { encolarRecogi, useCola } from '@/lib/cola';
import { NO_ES_COCINA, SIGUIENDO_KEY, siguiendoKey, type Cambio, type Siguiendo, type Switches } from '@/api/siguiendo';
import { FILE_OF, isPicturePath, type PhotoSize } from '@/api/fotos';
import { releaseStep } from '@/auth/apple';
import { loginGuardado, useAuth } from '@/auth/AuthProvider';
import { sinDatos } from '@/auth/sinCuenta';
import { ES } from '@/strings';
import { apuntarPendiente, guardarPendiente, olvidarPendiente, pasarFestejos, unaVez, type Pendiente } from '@/lib/union';

/**
 * ⚠️ `10.5-iv-a-i`: EVERY KITCHEN A NEIGHBOUR MAY SEE, through the one door (`0078`).
 * Keyed on the login, as every read here. Read again when she pulls the list, and
 * when the app comes back to the front once the answer is a minute old
 * (`@/api/QueryProvider`'s focus and `staleTime`). In memory only: Itacate keeps no
 * read on the phone's disk.
 */
export function useCocinas() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Kitchen[]>({
    queryKey: cocinasKey(userId),
    queryFn: onOfferNow,
    enabled: ready && userId !== null,
  });
}

/** An hour, Wera Cocina's: the trades change when the owner edits a row in the dashboard, not by the minute. */
const GIROS_STALE_MS = 60 * 60_000;

/**
 * ⚠️ `10.5-iv-a-ii`: THE KITCHENS' TRADES' NAMES (`kitchen_giros()`, `0072`) — what a
 * kitchen's page says under her name. Wera Cocina's `useKitchenGiros`, keyed on the
 * login as every read here; in memory only. `undefined` until it answers, and her
 * page then simply leaves the line out.
 */
export function useGiros() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Giro[]>({
    queryKey: girosKey(userId),
    queryFn: kitchenGiros,
    enabled: ready && userId !== null,
    staleTime: GIROS_STALE_MS,
  });
}

/**
 * The source `expo-image` draws one of a kitchen's pictures from: Storage's private
 * door with her own token — Wera Cocina's `useFotoSource`, cut to pictures already
 * saved. `null` — her default shows — with no picture, no session, or a path that
 * is not in that kitchen's own folder (`isPicturePath`, `0076`'s rule), which is
 * never asked for. ⚠️ The cache key is the path and the file, never the token: a
 * renewed session still finds the picture on disk, and a saved path never changes.
 */
export function useFotoSource(
  path: string | null,
  kitchenId: string,
  size: PhotoSize,
): { readonly uri: string; readonly headers: Record<string, string>; readonly cacheKey: string } | null {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  if (path === null || token === null || !isPicturePath(path, kitchenId)) return null;
  const request = photoRequest(path, size, token);
  return { uri: request.uri, headers: request.headers, cacheKey: `${path}/${FILE_OF[size]}` };
}

/**
 * Every business that goes with her account when it is deleted (`0073`): those
 * she is the only active owner of, kitchen or shop — none, for a neighbour.
 * `null` while the read is out, which the screen reads as *not known yet*.
 *
 * ⚠️ `staleTime: 0`: a kitchen made in Wera Cocina a minute ago must be on the
 * list the moment the deletion opens. Keyed on the login, Wera Cocina's rule.
 */
export function useBusinessesThatGo(): readonly Business[] | null {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const { data } = useQuery({
    queryKey: ownersKey(userId),
    queryFn: accountOwners,
    enabled: ready && userId !== null,
    staleTime: 0,
  });
  return businessesThatGo(data, userId);
}

/**
 * Deleting her own account — Wera Cocina's `useDeleteMyAccount`, which is Wera's
 * (`5R-c`, `5R-k`, `10.4b-i`). Returns a Spanish sentence or `null`. On success
 * the session is ended through `useAuth().signOut`, the one log-out path, and
 * the guard sends her to the way in; nothing of hers is kept on this phone
 * (Itacate caches no read to disk, and every key carries the login).
 *
 * ⚠️⚠️ A LOGIN WITH AN APPLE LINK STOPS AT APPLE'S SHEET FIRST, and
 * `releaseStep` (`@/auth/apple`) is every decision about what its answer means:
 * closing it is backing out — nothing deleted, `null`, no message. Everything
 * else ends in the deletion. ⚠️ APPLE IS TOLD BEFORE THE ACCOUNT GOES, because
 * the function reads whose Apple link it is, and after the deletion there is no
 * login to read it from.
 *
 * ⚠️ `busy` COVERS THE SHEET TOO: the mutation is not pending while Apple's
 * sheet is up, and a second tap then would open a second one.
 */
export function useDeleteMyAccount() {
  const { signOut, askAppleAgain } = useAuth();
  const queries = useQueryClient();
  const [leaving, setLeaving] = useState(false);
  const mutation = useMutation({
    mutationFn: (args: DeleteArgs) => deleteMyAccount(args),
  });

  /**
   * ⚠️ `10.5b-iv-c`: `pendientesEn` — every business that goes (`pendingIds`). THE DATABASE IS ASKED
   * FIRST whether a plate is still to hand over at one of them, so a deletion `TD014` would refuse
   * never opens Apple's sheet nor takes her off Apple's list (Wera Cocina's hook, copied). A read that
   * fails says nothing: the deletion goes on, and the database still answers last.
   */
  async function remove(args: DeleteArgs, pendientesEn: readonly string[] = []): Promise<string | null> {
    setLeaving(true);
    try {
      const pendiente = await plateStillPending(pendientesEn, new Date()).catch(() => false);
      if (pendiente) return deleteErrorMessage({ code: PLATE_PENDING_CODE });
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
        // ⚠️ A refusal can mean the list of what goes is stale
        // (`deleteErrorMessage` says so), so it is read again.
        void queries.invalidateQueries({ queryKey: OWNERS_KEY });
        return deleteErrorMessage(thrown);
      }
      await signOut();
      return null;
    } finally {
      setLeaving(false);
    }
  }

  return { remove, busy: mutation.isPending || leaving };
}

// ----------------------------------------------------------------------------
// Her reservations — `10.5b-iii-a`
// ----------------------------------------------------------------------------

/** While a reservation is still to collect, the tab reads hers again this often: a handover, or a window that ends. */
const PENDIENTE_CADA_MS = 60_000;

/**
 * ⚠️ `10.5b-iii-a`: HERS — every reservation still to collect and her last 30 days
 * (`my_reservations`, `0079`). Keyed on the login. Read again every minute while one is
 * pending — the fonda's *Entregar*, or a window that ends, changes it from the other phone —
 * and when the app comes back to the front.
 *
 * ⚠️⚠️ `10.9j-ii-a` — WHAT IS STILL TO COLLECT IS KEPT ON HER PHONE (J1, `@/lib/boletos`): every
 * read with signal writes it, and a launch with no signal starts from it (`initialData`, its age
 * the moment it was read — what *Sin señal. Lo que ves se leyó a las 13:40.* says). Her history
 * stays in memory. ⚠️ AND HER *YA LO TENGO* STILL ON THE PHONE IS LAID OVER EVERY READ (`select`,
 * `@/api/cola`' `apartadosConCola`): the plate she swiped is collected on every screen at once —
 * the pinned ticket, the dot, her reminder — while the swipe waits for the signal.
 *
 * ⚠️ WHEN WHAT IS STILL TO COLLECT CHANGES, HER STANDING IS READ AGAIN: a handover typed on
 * the kitchen's phone raises her limit from one to three and frees what she holds, and
 * nothing of hers was written to say so — without it a dish's foot kept *Ya tienes un
 * apartado* after she had collected it (found by the review of `10.5b-iii-a`).
 */
export function useApartados() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const queries = useQueryClient();
  const cola = useCola();
  const envios = useMemo(() => deLaUsuaria(cola, userId), [cola, userId]);
  const select = useCallback((lista: Apartado[]) => apartadosConCola(lista, envios), [envios]);
  const query = useQuery<Apartado[], Error, Apartado[]>({
    queryKey: apartadosKey(userId),
    queryFn: async () => {
      const filas = await myReservationRows();
      // ⚠️ `10.5b-vi-a`: only while the phone still holds her login — never after *Cerrar sesión* took it.
      if (userId !== null && loginGuardado() === userId) guardarBoletos(deviceStore(), userId, new Date(), filas);
      return apartadosFrom(filas);
    },
    initialData: () => {
      const guardados = leerBoletos(deviceStore(), userId, new Date());
      return guardados === null ? undefined : apartadosFrom(guardados.filas);
    },
    initialDataUpdatedAt: () => leerBoletos(deviceStore(), userId, new Date())?.leidoEn.getTime(),
    select,
    enabled: ready && userId !== null,
    refetchInterval: (q) => (hayPendientes(q.state.data) ? PENDIENTE_CADA_MS : false),
  });
  const pendientes = query.data === undefined ? null : pendientesDe(query.data);
  const antes = useRef<string | null>(null);
  useEffect(() => {
    if (pendientes === null) return;
    if (antes.current !== null && antes.current !== pendientes) void queries.invalidateQueries({ queryKey: POSICION_KEY });
    antes.current = pendientes;
  }, [pendientes, queries]);
  return query;
}

/**
 * ⚠️ `10.5b-iii-a`: HER STANDING (`my_standing`, `0080`) — her yes, her score, each label's
 * count, how many she may hold. Keyed on the login, in memory only.
 */
export function usePosicion() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Posicion>({
    queryKey: posicionKey(userId),
    queryFn: myStanding,
    enabled: ready && userId !== null,
  });
}

/**
 * After any write of hers, what it moved is read again: her reservations, her standing,
 * and the door — a plate she takes or gives back moves the kitchen's *Quedan*.
 */
function useLeerOtraVez() {
  const queries = useQueryClient();
  return () =>
    Promise.all([
      queries.invalidateQueries({ queryKey: APARTADOS_KEY }),
      queries.invalidateQueries({ queryKey: POSICION_KEY }),
      queries.invalidateQueries({ queryKey: COCINAS_KEY }),
    ]).then(() => undefined);
}

/** What a write answers a screen: done, or why not — a key of `ES.apartar.fallas`. */
export type Resultado<T> = { readonly ok: true; readonly valor: T } | { readonly ok: false; readonly falla: Falla };

/**
 * ⚠️ `10.5b-iii-a`: RESERVING — one plate, at her hour, by her method (`reserve_plate`).
 * The choice carries the phone's id, so a second tap after a lost answer is the same
 * reservation. Whatever the answer, what it moved is read again — a refusal too, since
 * it can mean the list or her standing was stale (`TD015`, `TD016`).
 */
export function useApartar() {
  const leerOtraVez = useLeerOtraVez();
  const mutation = useMutation({ mutationFn: (eleccion: Eleccion) => reservePlate(eleccion) });
  async function apartar(eleccion: Eleccion): Promise<Resultado<{ readonly id: string; readonly codigo: string }>> {
    try {
      const valor = await mutation.mutateAsync(eleccion);
      return { ok: true, valor };
    } catch (thrown) {
      return { ok: false, falla: fallaDe(thrown) };
    } finally {
      void leerOtraVez();
    }
  }
  return { apartar, busy: mutation.isPending };
}

/**
 * ⚠️ `10.5b-iii-a`: HER EXPRESS YES, once, before her first reservation (`give_my_yes`,
 * `0080`). Her standing is read again, so the sheet moves on to her hour.
 */
export function useDarMiSi() {
  const queries = useQueryClient();
  const mutation = useMutation({ mutationFn: giveMyYes });
  async function darSi(): Promise<Resultado<null>> {
    try {
      await mutation.mutateAsync();
      await queries.invalidateQueries({ queryKey: POSICION_KEY });
      return { ok: true, valor: null };
    } catch (thrown) {
      return { ok: false, falla: fallaDe(thrown) };
    }
  }
  return { darSi, busy: mutation.isPending };
}

/** ⚠️ `10.5b-iii-a`: *Cancelar* or *No voy a poder ir* — the plate goes back to the kitchen's offer (`0079`). */
export function useCancelarApartado() {
  const leerOtraVez = useLeerOtraVez();
  const mutation = useMutation({ mutationFn: (id: string) => cancelMyReservation(id) });
  async function cancelar(id: string): Promise<Resultado<null>> {
    try {
      await mutation.mutateAsync(id);
      return { ok: true, valor: null };
    } catch (thrown) {
      return { ok: false, falla: fallaDe(thrown) };
    } finally {
      void leerOtraVez();
    }
  }
  return { cancelar, busy: mutation.isPending };
}

/**
 * ⚠️ `10.5b-iii-a`: *Ya lo tengo* — her side of *Recogí* (`confirm_my_pickup`, `0079`).
 * ⚠️⚠️ `10.9j-ii-a` (J4): ALWAYS QUEUED, WITH SIGNAL OR WITHOUT (`@/lib/cola`) — written to her phone
 * with the minute she swiped before this returns, and sent now or when the signal returns; the
 * screen draws what waits, and a refusal that comes back later is drawn on its ticket (`rechazoDe`).
 * One path, Wera's C10.3, as Wera Cocina's *Entregar*.
 */
export function useYaLoTengo() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  function confirmar(id: string): boolean {
    if (userId === null) return false;
    encolarRecogi({ tipo: 'recogi', usuario: userId, reserva: id, en: new Date() });
    return true;
  }
  return { confirmar };
}

/**
 * ⚠️ `10.5b-iii-b`: HER STARS ABOUT THE KITCHEN (`rate_kitchen`, `0080`) — one tap of the
 * stars is sent at once, so a rating is never lost to a closed screen; her tags and her
 * note are sent with them again when she taps *Listo* (each call sets all three). Her
 * reservations are read again, so *Anteriores* shows her stars. Nothing else moves: a
 * kitchen's stars are counted the day after.
 */
export function useCalificar() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, calificacion }: { id: string; calificacion: Calificacion }) => rateKitchen(id, calificacion),
  });
  async function calificar(id: string, calificacion: Calificacion): Promise<Resultado<null>> {
    try {
      await mutation.mutateAsync({ id, calificacion });
      return { ok: true, valor: null };
    } catch (thrown) {
      return { ok: false, falla: fallaDe(thrown) };
    } finally {
      void queries.invalidateQueries({ queryKey: APARTADOS_KEY });
    }
  }
  return { calificar, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// The kitchens she follows — `10.9d-ii`
// ----------------------------------------------------------------------------

/**
 * ⚠️ `10.9d-ii`: HER KITCHENS (`my_follows`, `0084`) — *Mis cocinas*, *Seguir*'s state on a kitchen's
 * page and *¿Seguir a …?*. Keyed on the login, in memory only, as every read here; read again when the
 * app comes back to the front once a minute old (`@/api/QueryProvider`), and after each of her taps.
 */
export function useSiguiendo() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Siguiendo>({
    queryKey: siguiendoKey(userId),
    queryFn: myFollows,
    enabled: ready && userId !== null,
  });
}

/** Why a tap on *Seguir* or the bell did not land: the kitchen left (`TD026`), or anything else. */
export type FallaDeSeguir = 'yaNoEsta' | 'otra';

/**
 * ⚠️ `10.9d-ii`: *SEGUIR* AND THE BELL (`set_my_follow`, `0084`). ⚠️ DRAWN ONLY ONCE IT LANDS: the
 * button waits busy and then shows the database's answer, written into her list at once
 * (`setQueryData`) — so *La sigues* is never shown for a follow that failed — and her list is read
 * again, for *Mis cocinas*' order and *publicó hoy*. ONE TAP AT A TIME.
 */
export function useSeguir() {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: ({ kitchenId, cambio }: { kitchenId: string; cambio: Cambio }) => setMyFollow(kitchenId, cambio),
  });
  async function cambiar(kitchenId: string, cambio: Cambio): Promise<{ readonly ok: true; readonly valor: Switches } | { readonly ok: false; readonly falla: FallaDeSeguir }> {
    try {
      const valor = await mutation.mutateAsync({ kitchenId, cambio });
      queries.setQueryData<Siguiendo>(siguiendoKey(userId), (antes) => {
        if (antes === undefined) return antes;
        const cocinas = antes.cocinas.map((c) => (c.id === kitchenId ? { ...c, ...valor } : c));
        return { ...antes, cocinas };
      });
      return { ok: true, valor };
    } catch (thrown) {
      const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
      return { ok: false, falla: code === NO_ES_COCINA ? 'yaNoEsta' : 'otra' };
    } finally {
      void queries.invalidateQueries({ queryKey: SIGUIENDO_KEY });
    }
  }
  return { cambiar, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// Her loyalty cards — `10.9e-iii`
// ----------------------------------------------------------------------------

/** While *Mi código* is on the screen her cards are read this often: the kitchen's scan of it tells her phone nothing. */
const MI_CODIGO_CADA_MS = 5_000;

/**
 * ⚠️ `10.9e-iii`: HER CARDS (`my_cards`, `0085`) — *Mis cocinas*, her card on a kitchen's page, *Cerca*'s mark,
 * the celebration. Keyed on the login, in memory only, as every read here; read again when the app comes back
 * to the front once a minute old (`@/api/QueryProvider`) — which is how *¡Ganaste!* shows at her next open —
 * and after every scan. `vivo`: every five seconds, while *Mi código* is in front.
 */
export function useTarjetas({ vivo = false }: { vivo?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<MyCardRow[]>({
    queryKey: tarjetasKey(userId),
    queryFn: myCards,
    enabled: ready && userId !== null,
    refetchInterval: vivo ? MI_CODIGO_CADA_MS : false,
  });
}

/** Where her phone's code stands: ready, being asked, waiting for signal, or why not. */
export type EstadoDeLlave =
  | { readonly tipo: 'lista'; readonly llave: Llave }
  | { readonly tipo: 'preparando' }
  | { readonly tipo: 'sinSenal' }
  | { readonly tipo: 'fallo'; readonly problema: string };

const SIN_SENAL = 'sinSenal';

/**
 * ⚠️ `10.9e-iii`: HER PHONE'S KEY FOR *MI CÓDIGO* (`register_my_key`, `0085`) — Wera Cocina's `useLlaveSellar`,
 * cut to one key per login. Kept on the phone (`@/lib/llave`) and ASKED ONCE: the first time *Mi código* opens
 * with signal; from then on her code is worked out with none. A call that fails for want of signal says so, and
 * *Intentar otra vez* asks again. `renovar` asks for a new key — the way back when the database dropped this
 * phone's (her fourth phone drops her oldest).
 */
export function useMiLlave(): {
  estado: EstadoDeLlave;
  reintentar: () => void;
  renovar: () => void;
  renovando: boolean;
  /** Why *Pide uno nuevo* did not land — `'sinSenal'`, or a sentence — while the kept key still draws her code. */
  renovarFallo: string | null;
} {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [llave, setLlave] = useState<Llave | null>(() => (userId === null ? null : leerLlave(deviceStore(), userId)));
  const [problema, setProblema] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [renovando, setRenovando] = useState(false);
  const pidiendo = useRef(false);
  const aqui = useRef(true);
  useEffect(() => {
    aqui.current = true;
    return () => {
      aqui.current = false;
    };
  }, []);

  const pedir = useCallback(
    (nueva: boolean) => {
      if (userId === null || pidiendo.current) return;
      pidiendo.current = true;
      setProblema(null);
      if (nueva) setRenovando(true);
      void registerMyKey()
        .then((row) => {
          const guardada = guardarLlave(deviceStore(), userId, row);
          if (aqui.current) setLlave(guardada);
        })
        .catch((thrown: unknown) => {
          if (aqui.current) setProblema(apiErrorKey(thrown) === 'offline' ? SIN_SENAL : tarjetaErrorMessage(thrown));
        })
        .finally(() => {
          pidiendo.current = false;
          if (aqui.current) setRenovando(false);
        });
    },
    [userId],
  );

  useEffect(() => {
    if (userId === null) return;
    const kept = leerLlave(deviceStore(), userId);
    if (kept !== null) {
      setLlave(kept);
      return;
    }
    pedir(false);
  }, [userId, intento, pedir]);

  const estado: EstadoDeLlave =
    llave !== null
      ? { tipo: 'lista', llave }
      : problema === SIN_SENAL
        ? { tipo: 'sinSenal' }
        : problema !== null
          ? { tipo: 'fallo', problema }
          : { tipo: 'preparando' };
  return {
    estado,
    reintentar: () => setIntento((n) => n + 1),
    renovar: () => pedir(true),
    renovando,
    renovarFallo: llave !== null ? problema : null,
  };
}

/** What a scan came back with: the database's answer, or a refusal in words. */
export type Escaneo = { readonly ok: true; readonly scan: ScanRow } | { readonly ok: false; readonly problema: string };

/**
 * ⚠️ `10.9e-iii`: *ESCANEAR* AND *COBRAR* WITH THE KITCHEN'S CODE (`stamp_with_code`, `claim_with_code`, `0085`).
 * Her phone needs signal for this — the kitchen's does not (G16). The screen waits for the answer: what it says is
 * what she reads at the counter. Her cards are read again after every answer, so *Mis cocinas*, her page and the
 * celebration (`@/lib/Festejos`) follow. One call at a time.
 */
export function useEscanearCodigo() {
  const queries = useQueryClient();
  const sello = useMutation({
    mutationFn: ({ code, kitchenId, key }: { code: string; kitchenId: string | null; key: string | null }) => stampWithCode(code, kitchenId, key),
  });
  const cobro = useMutation({
    mutationFn: ({ rewardId, code, key }: { rewardId: string; code: string; key: string | null }) => claimWithCode(rewardId, code, key),
  });
  const ocupado = sello.isPending || cobro.isPending;

  async function sellar(code: string, kitchenId: string | null, key: string | null): Promise<Escaneo> {
    try {
      return { ok: true, scan: await sello.mutateAsync({ code, kitchenId, key }) };
    } catch (thrown) {
      return { ok: false, problema: tarjetaErrorMessage(thrown) };
    } finally {
      void queries.invalidateQueries({ queryKey: TARJETAS_KEY });
    }
  }

  async function cobrar(rewardId: string, code: string, key: string | null): Promise<Escaneo> {
    try {
      return { ok: true, scan: await cobro.mutateAsync({ rewardId, code, key }) };
    } catch (thrown) {
      return { ok: false, problema: tarjetaErrorMessage(thrown) };
    } finally {
      void queries.invalidateQueries({ queryKey: TARJETAS_KEY });
    }
  }

  return { sellar, cobrar, busy: ocupado };
}

// ----------------------------------------------------------------------------
// `10.5c-iii` — her phone's messages from the server (`0092`, `0093`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ THE KINDS OF MESSAGE AND HER SWITCH FOR EACH (`my_notification_kinds`, `0092`): what the phone makes its
 * channels from (`@/lib/AvisosDelTelefono`) and *Notificaciones* draws its switches from. Keyed on the login — her
 * switch is hers on every phone. ⚠️ NOT on the phone's disk: with no signal nothing is drawn and no channel made.
 */
export function useAvisos() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: avisosKey(userId),
    queryFn: () => myNotificationKinds(),
    enabled: ready && userId !== null,
    staleTime: 60 * 60_000,
  });
}

/** Her switch for one service or on-request kind (`set_notification_switch`): the answer is her kinds as now held. */
export function useCambiarAviso() {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: ({ kind, on }: { readonly kind: string; readonly on: boolean }) => setNotificationSwitch(kind, on),
    onSuccess: (avisos: readonly Aviso[]) => {
      queries.setQueryData<readonly Aviso[]>(avisosKey(userId), avisos);
    },
    onError: () => {
      void queries.invalidateQueries({ queryKey: AVISOS_KEY });
    },
  });

  /** `true` once saved; `false` when it could not be — her switch is drawn as the database holds it. */
  async function cambiar(kind: string, on: boolean): Promise<boolean> {
    if (mutation.isPending) return false;
    try {
      await mutation.mutateAsync({ kind, on });
      return true;
    } catch {
      return false;
    }
  }

  return { cambiar, busy: mutation.isPending };
}

/**
 * ⚠️ HER ANSWERS TO OFFERS (`my_consent`, `0093`): whether the sheet is still to ask, and *Dijiste que sí el …* on her
 * switch. Keyed on the login, in memory only.
 */
export function useConsentimiento() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: consentimientoKey(userId),
    queryFn: () => myConsent(),
    enabled: ready && userId !== null,
    staleTime: 60 * 60_000,
  });
}

/**
 * ⚠️ HER YES OR NO TO OFFERS ON THE SHEET'S WORDS (`set_my_consent`, `0093`). The answer is written into her answers at
 * once, and her kinds are read again — a promotion kind's switch is her answer. `false` when it was not kept: no
 * signal, or words the analyst has not approved (22023 — only his test accounts are shown the sheet before then).
 */
export function useResponderOfertas() {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (si: boolean) => setMyConsent(si),
    onSuccess: (respuesta: Consentimiento) => {
      queries.setQueryData<Consentimiento>(consentimientoKey(userId), respuesta);
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: AVISOS_KEY });
      void queries.invalidateQueries({ queryKey: CONSENTIMIENTO_KEY });
    },
  });

  async function responder(si: boolean): Promise<boolean> {
    if (mutation.isPending) return false;
    try {
      await mutation.mutateAsync(si);
      return true;
    } catch {
      return false;
    }
  }

  return { responder, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// `10.9p-ii-b` — *Ya tengo cuenta*, from a phone with something on it and nothing saved
// ----------------------------------------------------------------------------

/** What signing into her account did, and what was joined into it (`union` null: there was nothing of this phone's). */
export type Entrado =
  | { readonly kind: 'cancelada' }
  | { readonly kind: 'problema'; readonly mensaje: string }
  /** She is in; the join has had no answer yet, and is asked again (`useJuntarPendiente`). */
  | { readonly kind: 'porJuntar' }
  | { readonly kind: 'dentro'; readonly union: Union | null }
  /** She is in, and the database will not join what this phone had: said, never passed over. */
  | { readonly kind: 'sinJuntar' }
  /** Nothing to go into: the login she has was saved already, and this phone had not heard. */
  | { readonly kind: 'guardada' };

/** The join, asked and answered: what the phone kept for it goes, and what it moved is read again. */
function useJuntar() {
  const queries = useQueryClient();
  return useCallback(
    (pendiente: Pendiente, usuario: string): Promise<Union> =>
      unaVez(pendiente.token, async () => {
        const union = await joinMyAccount(pendiente.token);
        const store = deviceStore();
        pasarFestejos(store, pendiente.de, usuario);
        olvidarPendiente(store);
        await Promise.all([
          queries.invalidateQueries({ queryKey: TARJETAS_KEY }),
          queries.invalidateQueries({ queryKey: SIGUIENDO_KEY }),
        ]);
        return union;
      }),
    [queries],
  );
}

/**
 * ⚠️ HER SAVED ACCOUNT, WITH WHAT THIS PHONE HAS (`0110`). In this order and no other: the token is asked and KEPT
 * ON THE PHONE, then she signs in, then it is spent. ⚠️ WITH NO TOKEN SHE IS NOT SIGNED IN: leaving the login with no
 * data without one would lose its stamps for good. ⚠️ `entrar` ANSWERS `null` FOR A CLOSED BROWSER TOO
 * (`@/auth/AuthProvider`), so who the phone holds afterwards says whether she is in.
 */
export function useEntrarConLoMio() {
  const { session, releer } = useAuth();
  const juntar = useJuntar();
  const de = sinDatos(session?.user) ? (session?.user.id ?? null) : null;
  return useCallback(
    async (entrar: () => Promise<string | null>): Promise<Entrado> => {
      const store = deviceStore();
      if (de === null) return { kind: 'cancelada' };
      let token: string;
      try {
        token = await makeJoinToken();
      } catch (thrown) {
        // `22023`: the login is saved — Google was linked and its answer lost. Read again, it says so everywhere.
        if ((thrown as { code?: unknown } | null)?.code === YA_GUARDADA && (await releer())) return { kind: 'guardada' };
        return { kind: 'problema', mensaje: apiErrorMessage(thrown) };
      }
      if (!guardarPendiente(store, { token, de, a: null })) return { kind: 'problema', mensaje: ES.guardar.sinLugar };
      const mensaje = await entrar();
      const usuario = loginGuardado();
      if (usuario === de) {
        olvidarPendiente(store);
        return mensaje === null ? { kind: 'cancelada' } : { kind: 'problema', mensaje };
      }
      // ⚠️ NOBODY READ IS NOT NOBODY IN: a store that would not answer keeps the token, asked with the next open.
      if (usuario === null) return mensaje === null ? { kind: 'porJuntar' } : { kind: 'problema', mensaje };
      const pendiente: Pendiente = { token, de, a: usuario };
      guardarPendiente(store, pendiente);
      try {
        const union = await juntar(pendiente, usuario);
        if (union.result === 'no_valido') return { kind: 'sinJuntar' };
        return { kind: 'dentro', union: juntoAlgo(union) ? union : null };
      } catch {
        return { kind: 'porJuntar' };
      }
    },
    [de, juntar, releer],
  );
}

/** What `make_join_token` says to a login that is saved. */
const YA_GUARDADA = '22023';

/** A join whose answer never came, asked again when `cuando` changes: she signs in, the signal is back, the app opens. */
export function useJuntarPendiente(cuando: unknown, puede: boolean, noSePudo: () => void): void {
  const { session, ready } = useAuth();
  const juntar = useJuntar();
  const usuario = session?.user.id ?? null;
  const vacia = sinDatos(session?.user);
  const dilo = useRef(noSePudo);
  useEffect(() => {
    dilo.current = noSePudo;
  }, [noSePudo]);
  useEffect(() => {
    if (!ready) return;
    // ⚠️ Written down before the signal is asked about: the app may have closed right after she signed in.
    const pendiente = apuntarPendiente(deviceStore(), usuario, vacia);
    if (!puede || pendiente === null || usuario === null) return;
    juntar(pendiente, usuario)
      .then((union) => {
        if (union.result === 'no_valido') dilo.current();
      })
      .catch(() => {});
  }, [ready, puede, usuario, vacia, cuando, juntar]);
}

// ----------------------------------------------------------------------------
// `10.9p-iii` — the countdown to an account (`0110`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ WHERE SHE IS IN THE COUNT (`@/lib/muro`), worked out from the day `my_wall` said and this phone kept, so it holds
 * with no signal. Asked only for a login with no data: once saved there is nothing to count, at once.
 */
export function useFase(ahora: Date): Fase {
  const { session, ready, releer } = useAuth();
  const userId = session?.user.id ?? null;
  const vacia = sinDatos(session?.user);
  const { data } = useQuery({
    queryKey: ['muro', userId],
    queryFn: async () => {
      const pide = await myWall();
      if (userId !== null) guardarPide(deviceStore(), userId, pide);
      // Saved, and this phone had not heard (its answer was lost): the login is read again, so every screen says so.
      if (pide === null) await releer();
      return pide;
    },
    enabled: ready && vacia && userId !== null,
  });
  if (!vacia || userId === null) return { kind: 'nada' };
  return faseDe(data === undefined ? leerPide(deviceStore(), userId) : data, ahora);
}
