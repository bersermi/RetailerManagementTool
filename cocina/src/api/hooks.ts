// ============================================================================
// HOW A SCREEN REACHES THE DATABASE. Plan tasks `10.4b-iii-a` (her kitchens),
// `10.4b-iii-b` (making one; her trade, her address and her pin),
// `10.4b-iii-c` (her way out), `10.4b-iv-a` (what she publishes), `10.4h`
// (address first: her address screen's writes, and her trade's door of its own),
// `10.5-ii` (her page in Itacate, and a photo per dish), `10.5-iii-c` (her
// kitchen deleted alone), `10.5-i-b-ii` (Google's point for her address, kept
// again when its 30-day copy is a week old), `10.5b-iv-a` (her kitchen's
// reservations, the handover and the fonda's thumb), `10.5b-iv-b` (those
// reads kept on the phone, and the handover and the thumb queued), `10.5b-iv-c`
// (her settings, her stars, − and +, and the database asked before Apple), `10.9a-i`
// (what her kitchen uses), `10.9a-ii` (her choices and *Cuéntanos*, written), `10.9b-ii`
// (her role, who works at her kitchen, *Quitar a …* and *Salir de esta cocina*) and `10.9e-ii`
// (the loyalty card: its terms, closing it, its counts, this phone's key and a scan).
//
// ⚠️ A SCREEN NEVER CALLS `@/api/calls` ITSELF — Wera's R12: a hook here owns
// the query key, when the read may run, and what it means. Every read waits for
// the stored session to be looked for and needs a login: a read sent with no
// session asks the database as nobody, and nothing is readable without an
// account (ADR-035 §2.7).
//
// ⚠️ A WRITE NEVER WAITS ON THE RE-READ IT TRIGGERS (`void invalidateQueries`):
// for a query with no data, TanStack hands back the in-flight fetch, and a write
// that landed would look stuck for as long as that read takes (Wera, `8g`).
// ============================================================================

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { AJUSTES_KEY, ajustesCon, ajustesKey, type Ajustes, type AjustesPatch } from '@/api/ajustes';
import {
  OWNERS_KEY,
  PLATE_PENDING_CODE,
  businessesThatGo,
  deleteErrorMessage,
  deleteKitchenErrorMessage,
  ownersKey,
  type Business,
  type DeleteArgs,
  type DeleteBusinessArgs,
} from '@/api/account';
import {
  HISTORIAL_FRESCO_MS,
  NO_SE_PRESENTO,
  apartadosKey,
  conListo,
  desdeDeHoy,
  desdeDia,
  diaTexto,
  fallaDe,
  listosKey,
  type Falla,
  type Listo,
  type Listos,
  type Reserva,
  type SobreElVecino,
} from '@/api/apartados';
import {
  ABIERTA_MS,
  COMPUTADORAS_CADA_MS,
  COMPUTADORAS_KEY,
  abreComputadoras,
  ESPERA_MS,
  MI_MOSTRADOR_KEY,
  noAbreMessage,
  type ComputadoraRow,
  type EstadoMostrador,
} from '@/api/computadoras';
import type { Turno } from '@/api/turno';
import { CALIFICACIONES_FRESCAS_MS, calificacionesKey } from '@/api/calificaciones';
import { HISTORIAL_KEY, historialKey, historyArgs, type HastaDonde, type Pagina } from '@/api/historial';
import {
  EQUIPO_KEY,
  ROL_KEY,
  equipoKey,
  esDuena,
  quitarErrorMessage,
  rolKey,
  salirErrorMessage,
  sinPersona,
  type MemberRow,
  type Rol,
} from '@/api/equipo';
import { comandasConCola, comandasKey, estacionesErrorMessage, type Comandas } from '@/api/comandas';
import { conDomicilio, domicilioErrorMessage, domicilioKey, type Domicilios } from '@/api/domicilio';
import type { Estacion, Marca } from '@/lib/comandas';
import type { Domicilio } from '@/lib/domicilio';
import { conPlano, mesasConCola, mesasKey, planoErrorMessage, type Mesas } from '@/api/mesas';
import type { Plano } from '@/lib/plano';
import {
  PERSONAS_KEY,
  conMiembro,
  personaErrorMessage,
  personasKey,
  reglasKey,
  sinMiembro,
  type Equipo,
  type Miembro,
  type Regla,
  type Reglas,
} from '@/api/personas';
import { PODERES_KEY, TODO_SI, llevaDe, mientrasSeLeen, permisoErrorMessage, poderesDePersonaKey, poderesKey, sePuede, veLosPedidos, type Lleva, type Permiso, type Poderes, type RespuestaDePermiso } from '@/api/poderes';
import { codigoErrorMessage, codigoKey, esRechazoDelCodigo } from '@/api/invitar';
import { ELECCIONES_KEY, eleccionesKey, type Elecciones } from '@/api/guisados';
import { NO_SE_OFRECE, SERVICIOS_KEY, serviciosKey, type Estado, type LoQueUsa, type Servicio } from '@/api/servicios';
import { menuKey, seOfrece, type Menu } from '@/api/menu';
import { dishesKey, type MenuDePlatillos } from '@/vecinos/dishes';
import {
  COMISIONES_KEY,
  PROMOS_KEY,
  appFeesArgs,
  comisionesKey,
  correctAppFeeArgs,
  endPromoArgs,
  kitchenPromosArgs,
  promosKey,
  savePromoArgs,
  setAppCommissionArgs,
  type Promo,
  type Promos,
} from '@/api/promos';
import { RECETAS_KEY, YA_NO_ESTA_EN_EL_MENU, recetasKey, saveRecipesArgs, type RecetaNueva, type Recetas } from '@/api/recetas';
import { COMPRAS_KEY, YA_HAY_PROVEEDOR, cancelPurchaseArgs, comprasDe, comprasKey, kitchenPurchasesArgs, saveSupplierArgs, type Compra, type CompraNueva, type PaginaDeCompras, type Proveedor } from '@/api/compras';
import { COSTOS_KEY, NO_VE_LOS_NUMEROS, kitchenMarginArgs, margenKey, preciosKey } from '@/api/costos';
import { cancelWasteArgs, kitchenWasteArgs, MERMA_KEY, mermaDe, mermaKey, type MermaNueva, type PaginaDeMerma } from '@/api/merma';
import { ANOTADO_KEY, INSUMOS_KEY, YA_HAY_UNO, anotadoKey, insumosKey, saveSuppliesArgs, supplyMarksArgs, type CambiosDeInsumos, type Dicho, type Insumos, type PaginaDeAnotado } from '@/api/insumos';
import { CAJA_KEY, cajaKey, hojaDeCajaKey, joinTillsArgs, juntasKey, splitTillsArgs, salesArgs, sheetArgs, sinLoQueDebe, soloCuales, ventasKey, detalleDeVentasKey, type Caja, type Cajas, type ConteoNuevo, type MovimientoNuevo } from '@/api/caja';
import { POR_COBRAR, pedidosKey, type CambioDePedido, type DescuentoNuevo, type DevolucionNueva, type EnvioDePedido, type EstadoDePedido, type PagoNuevo, type Pedidos, type MesaDePedido } from '@/api/pedidos';
import { CAMBIO_EN_OTRO, platillosKey, type Guardado, type Platillos, type PrecioDeLugar, type QueNoHay } from '@/api/platillos';
import { seguidoresKey } from '@/api/seguidores';
import { NUMEROS_KEY, numerosKey } from '@/api/numeros';
import {
  PROMOCIONES_KEY,
  avisoOfrecidoKey,
  promocionesKey,
  promotionArgs,
  type CreateArgs,
  type PromotionsRow,
} from '@/api/promociones';
import {
  TARJETA_KEY,
  codeArgs,
  rewardArgs,
  stampArgs,
  tarjetaKey,
  termsArgs,
  type CardRow,
  type DiasSinVenir,
  type KitchenCardRow,
} from '@/api/tarjeta';
import { selloKey } from '@/api/sello';
import { AVISOS_KEY, CONSENTIMIENTO_KEY, avisosKey, consentimientoKey, type Aviso, type Consentimiento } from '@/api/push';
import {
  accountOwners,
  deleteMyAccount,
  deleteMyBusiness,
  direccionCalls,
  allPlaces,
  firstPlace,
  kitchenPlaces,
  savePlace,
  savePlacePrices,
  kitchenAjustes,
  kitchenGiros,
  kitchenCalls,
  kitchenTeam,
  setPersonPin,
  setManagerRule,
  allowOnce,
  myPowers,
  kitchenDelivery,
  kitchenTables,
  kitchenTickets,
  saveDelivery,
  saveStations,
  savePerson,
  saveTables,
  removePerson,
  managerRules,
  kitchenPeople,
  inviteHelper,
  joinWithCode,
  kitchenOfCode,
  leaveKitchen,
  myRole,
  setMemberActive,
  kitchenPage,
  myKitchenFeatures,
  myKitchenRatings,
  myKitchens,
  myListings,
  myReservations,
  photoRequest,
  plateStillPending,
  publishListing,
  markReservationReady,
  reservationNeighbours,
  reservationsReady,
  revokeApple,
  sendMenuRequest,
  setKitchenAjustes,
  setKitchenFeatures,
  setKitchenGiro,
  setKitchenPage,
  setListingQuantity,
  setPlaceGooglePoint,
  setPlacePin,
  uploadPictures,
  deletePictures,
  kitchenDishes,
  kitchenHistory,
  kitchenSales,
  kitchenSalesDetail,
  tillSheet,
  offerDishes,
  joinTills,
  splitTills,
  appFees,
  correctAppFee,
  endPromo,
  kitchenPromos,
  savePromo,
  setAppCommission,
  myTills,
  kitchenRecipes,
  cancelPurchaseYa,
  cancelWasteYa,
  kitchenPurchases,
  kitchenMargin,
  kitchenWaste,
  supplyPrices,
  kitchenSupplies,
  saveRecipes,
  saveSupplier,
  saveSupplies,
  supplyMarks,
  kitchenOrders,
  kitchenOrdersOwed,
  saveDishes,
  withdrawListing,
  kitchenFollowers,
  kitchenNumbers,
  cardOfCode,
  closeCard,
  giveReward,
  giveStamp,
  kitchenCard,
  kitchenSealKeys,
  registerKitchenKey,
  setCardTerms,
  createPromotion,
  endPromotion,
  kitchenPromotions,
  undoPromotion,
  promotionAlertOffered,
  alertPromotion,
  myNotificationKinds,
  setNotificationSwitch,
  myConsent,
  setMyConsent,
  dishesOf,
  kitchenMenu,
  setKitchenMenu,
  kitchenChoices,
  askCounterNumber,
  closeCounter,
  countersOf,
  devicesOffered,
  myCounter,
  openCounter,
} from '@/api/calls';
import { agotadosEnCola, cajaEnCola, comandasEnCola, comprasEnCola, deLaCocina, insumosEnCola, mermaEnCola, mesasEnCola, pedidosEnCola, rechazoDe, rechazoDeMesas, reservaDePaso, reservasConCola, vecinosConCola, type Envio } from '@/api/cola';
import { guardarSuDireccion, type Escritura } from '@/api/direccion';
import { apiErrorMessage } from '@/api/errors';
import { FILE_OF, isPicturePath, porSubir, type Foto, type FotoNueva, type PhotoSize } from '@/api/fotos';
import {
  GIROS_KEY,
  KITCHENS_KEY,
  kitchensKey,
  membershipFrom,
  openKitchen,
  type Kitchen,
  type Membership,
} from '@/api/kitchen';
import {
  LISTINGS_KEY,
  cantidadErrorMessage,
  cantidadPedida,
  esApartado,
  listingFrom,
  listingsKey,
  setQuantityArgs,
  withCantidad,
  withListing,
  withWithdrawn,
  type Listing,
  type PublishArgs,
  type ConChoices,
} from '@/api/listing';
import {
  PAGES_KEY,
  pageKey,
  pagePatch,
  picturesToDelete,
  setPageArgs,
  type Page,
  type PageDraft,
} from '@/api/pagina';
import { SUCURSALES_KEY, conSucursal, savePlaceArgs, sucursalesKey, type Sucursal, type Sucursales } from '@/api/sucursales';
import { cajasDe, deEstaSucursal, dondeEsta, escuchar, guardarSucursal, leerSucursal, sucursalErrorMessage } from '@/lib/sucursal';
import { PLACES_KEY, placeKey, type Place, type SetGooglePointArgs, type SetStorePinArgs } from '@/api/place';
import { makeKitchen, withKitchen, type Draft } from '@/api/registro';
import { useAuth } from '@/auth/AuthProvider';
import { releaseStep } from '@/auth/apple';
import { firmaDeHoy, unir, vivo } from '@/lib/apartados';
import { menuConCola, menuDeAqui, menuParaVender } from '@/lib/agotados';
import { comprasConCola, conCompra, type ComprasLeidas } from '@/lib/compras';
import { deInsumos, insumosConCola, usaInsumos } from '@/lib/insumos';
import { conMerma, mermaConCola, type MermaLeida } from '@/lib/merma';
import { DEL_MENU_KEY, delMenuKey, type PlatilloDeOferta } from '@/api/ofertaDelMenu';
import { cajasConCola, conCaja, deAqui, guardarDeAqui, paraCobrar } from '@/lib/caja';
import { fecha, pedidosConCola } from '@/lib/pedidos';
import { online } from '@/lib/connectivityMonitor';
import { folioSinSenal } from '@/lib/folio';
import { pedidoDe, cuentasDe, type Carro, type ComoVa } from '@/lib/vender';
import { colaAhora, encolarEnvio, useCola } from '@/lib/cola';
import { husoDelTelefono } from '@/lib/huso';
import { newId } from '@/lib/ids';
import { esDeOtra, useTurno } from '@/lib/turno';
import { guardarLlave, leerLlave, type Llave } from '@/lib/llave';
import { escaneoId, momentoDeLaLlamada, tarjetaErrorMessage, type Escaneo } from '@/lib/tarjeta';
import { usaPlatillos } from '@/lib/platillos';
import { deviceStore } from '@/lib/store';
import { servicioErrorMessage } from '@/lib/loQueUsas';
import { promoErrorMessage } from '@/lib/promos';
import { noSeUne, promocionErrorMessage } from '@/lib/promociones';
import type { EnEspera, PasoDeMesa } from '@/lib/sala';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';

/** Her kitchens, keyed on the login (`kitchensKey`). */
export function useMyKitchens() {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: kitchensKey(userId),
    queryFn: myKitchens,
    enabled: ready && userId !== null,
  });
}

/** Where a signed-in person stands — `unknown` until the read has answered. */
export function useMembership(): Membership {
  return membershipFrom(useMyKitchens().data);
}

/** The kitchen this app opens, once there is one. */
export function useKitchen(): Kitchen | null {
  return openKitchen(useMyKitchens().data);
}

/** An hour: the trades change when the owner edits a row in the dashboard, not by the minute. */
const GIROS_STALE_MS = 60 * 60_000;

/** The kitchens' trades — the same list for every login, read once she is signed in. */
export function useKitchenGiros() {
  const { session, ready } = useAuth();
  return useQuery({
    queryKey: GIROS_KEY,
    queryFn: kitchenGiros,
    enabled: ready && session !== null,
    staleTime: GIROS_STALE_MS,
  });
}

/** Card 226: the places of her kitchen where this login works. */
export function useSucursales(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Sucursales>({
    queryKey: sucursalesKey(userId, kitchenId),
    queryFn: () => kitchenPlaces(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
    staleTime: 5 * 60_000,
  });
}

/** Which of them this phone is at, and how it says so. */
export function useDondeEsta(kitchenId: string | null) {
  const { data } = useSucursales(kitchenId);
  const guardada = useSyncExternalStore(escuchar, () => leerSucursal(deviceStore(), kitchenId), () => null);
  const donde = useMemo(() => dondeEsta(data, guardada), [data, guardada]);
  const elegir = useCallback((id: string) => (kitchenId === null ? undefined : guardarSucursal(deviceStore(), kitchenId, id)), [kitchenId]);
  return { donde, elegir };
}

/** The id of the one it is at when there are several; `null`, everything is of one. */
function useAqui(kitchenId: string | null): string | null {
  const { donde } = useDondeEsta(kitchenId);
  return donde.k === 'aqui' ? donde.sucursal.id : null;
}

/** Where what she does now happens. ⚠️ With several it is known with no signal; with one, once it was read. */
export function useLugarId(kitchenId: string | null): string | null {
  const aqui = useAqui(kitchenId);
  const leido = usePlace(kitchenId).data?.id ?? null;
  return aqui ?? leido;
}

/** One opened, given another name, closed or opened again; its answer is in the list before this resolves. */
export function useGuardarSucursal(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = sucursalesKey(session?.user.id ?? null, kitchenId);
  const { mutateAsync, isPending } = useMutation({
    mutationFn: ({ id, algo }: { id: string; algo: { readonly nombre?: string; readonly cerrada?: boolean } }) => savePlace(savePlaceArgs(kitchenId as string, id, algo)),
    onSuccess: (r) => {
      if (r.kind === 'guardada') queries.setQueryData<Sucursales>(key, (leidas) => (leidas === undefined ? undefined : conSucursal(leidas, r.sucursal)));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: SUCURSALES_KEY });
      void queries.invalidateQueries({ queryKey: PLACES_KEY });
    },
  });
  /** Why not, in words, or the place as it is now. */
  const guardar = useCallback(
    async (id: string, algo: { readonly nombre?: string; readonly cerrada?: boolean }): Promise<Sucursal | string> => {
      try {
        const r = await mutateAsync({ id, algo });
        return r.kind === 'guardada' ? r.sucursal : r.porque === null ? ES.sucursales.revisa : ES.sucursales.porques[r.porque];
      } catch (e) {
        return sucursalErrorMessage(e);
      }
    },
    [mutateAsync],
  );
  return { guardar, busy: isPending };
}

/** Her kitchen's place: its address, its pin, its line of directions. With several, the one this phone is at. */
export function usePlace(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const aqui = useAqui(kitchenId);
  return useQuery({
    queryKey: placeKey(userId, kitchenId, aqui),
    queryFn: () => firstPlace(kitchenId as string, aqui),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/** Card 249: all her places when they are several, as the door orders them (`0158`: those closed last) — none with one, and none while unread. */
export function useLugares(kitchenId: string | null): readonly Place[] {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const suyas = useSucursales(kitchenId).data?.lugares;
  const varias = (suyas?.length ?? 0) > 1;
  const { data } = useQuery({
    queryKey: [...placeKey(userId, kitchenId), 'todos'],
    queryFn: () => allPlaces(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && varias,
  });
  return useMemo(() => {
    if (!varias || data === undefined) return [];
    const cerrada = (p: Place) => suyas?.some((s) => s.id === p.id && s.cerradaEn !== null) === true;
    return [...data].sort((a, b) => Number(cerrada(a)) - Number(cerrada(b)));
  }, [data, suyas, varias]);
}

/**
 * Makes her kitchen from the two sign-up screens (`@/api/registro`). `make`
 * answers `null`, or the sentence to show — only when the kitchen itself was
 * not made.
 *
 * ⚠️ ON SUCCESS THE KITCHEN GOES INTO HER LIST AT ONCE (`withKitchen`), so the
 * guard takes her to it without waiting on a re-read. ⚠️ ON SETTLED, NOT ONLY ON
 * SUCCESS, HER KITCHENS ARE READ AGAIN: a reply lost after the kitchen was made
 * fails here while the kitchen exists — re-read, the guard finds it and takes
 * her there, instead of her tapping *Registrar* again and making a second one
 * (`onboard_workspace` takes no id from the phone).
 */
export function useMakeKitchen(onSinTarjeta?: () => void) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: async ({ draft, tarjeta }: { draft: Draft; tarjeta: Terminos | null }) => {
      const made = await makeKitchen(draft, kitchenCalls, husoDelTelefono());
      // Card wera-mx/pendientes#59: a computer asks for her card on the same screen. ⚠️ Her kitchen is
      // already made: a card that does not land is said, never the sign-up's failure.
      if (tarjeta !== null) {
        try {
          await setCardTerms(terminosDe(made.kitchenId, tarjeta));
        } catch {
          onSinTarjeta?.();
        }
      }
      return made;
    },
    onSuccess: (made, { draft }) => {
      queries.setQueryData<Kitchen[]>(kitchensKey(userId), (kitchens) => withKitchen(kitchens, made, draft));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PLACES_KEY });
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
    },
  });

  async function make(draft: Draft, tarjeta: Terminos | null = null): Promise<string | null> {
    try {
      await mutation.mutateAsync({ draft, tarjeta });
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { make, busy: mutation.isPending };
}

/**
 * Her own point, set on *Ajusta el punto* from her kitchen's screen (`10.4h`).
 * ⚠️ THE ARGUMENTS CARRY HER STORED LINE OF DIRECTIONS: `set_store_pin` writes the
 * line with the pin on every call, so a pin sent alone would erase it.
 */
export function useSavePin() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (args: SetStorePinArgs) => setPlacePin(args),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PLACES_KEY });
    },
  });

  async function save(args: SetStorePinArgs): Promise<string | null> {
    try {
      await mutation.mutateAsync(args);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * ⚠️ `10.5-i-b-ii`: HER KITCHEN'S COPY OF GOOGLE'S POINT, KEPT AGAIN — the refresh
 * her kitchen's screen makes (`useDondeEstaSuCocina`) when the copy is a week old, which
 * hands in the arguments (`setGooglePointArgs`). Fire and forget, with nothing on
 * screen: on success her place is read again, so the new copy is what draws and the
 * next refresh is a week away; a failure is only logged — the next open asks again.
 */
export function useSaveGooglePoint(): (args: SetGooglePointArgs) => void {
  const queries = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: (args: SetGooglePointArgs) => setPlaceGooglePoint(args),
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: PLACES_KEY });
    },
    onError: (thrown) => {
      console.warn(`[api] Google's point for her address was not kept: ${String(thrown)}`);
    },
  });
  return mutate;
}

/**
 * Her address screen's *Guardar* (`10.4h`): the writes `@/api/direccion`'s
 * `escrituras` chose — her address, her point set or cleared, her line — one after
 * the other, the first failure stopping the rest. `null`, or the sentence to show.
 */
export function useSaveDireccion() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (lista: readonly Escritura[]) => guardarSuDireccion(lista, direccionCalls),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PLACES_KEY });
    },
  });

  async function save(lista: readonly Escritura[]): Promise<string | null> {
    try {
      await mutation.mutateAsync(lista);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/** Her trade, changed or given from her kitchen's screen — its own door since `10.4h`. */
export function useSaveGiro() {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: { kitchenId: string; giro: string }) => setKitchenGiro(input.kitchenId, input.giro),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
    },
  });

  async function save(input: { kitchenId: string; giro: string }): Promise<string | null> {
    try {
      await mutation.mutateAsync(input);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * Her publications at the open kitchen (`10.4b-iv-a`): her list, and what
 * *Repetir* starts from. Keyed on the login and the kitchen, Cocina's rule.
 */
export function useListings(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: listingsKey(userId, kitchenId),
    queryFn: () => myListings(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/**
 * Publishing (`publish_listing`). `publish` answers `null`, or the sentence to
 * show. ⚠️ THE MADE ONE GOES INTO HER LIST AT ONCE (`withListing`), so her
 * kitchen's screen shows it the moment she is back on it. ⚠️ ON SETTLED, NOT
 * ONLY ON SUCCESS, HER LIST IS READ AGAIN: a reply lost after the database wrote
 * it fails here while the publication exists, and the re-read shows it — and a
 * retry under the same id (`attemptFor`) is that publication, never a second.
 */
export function usePublish(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    // ⚠️ `10.5-ii`: THE PHOTOS GO UP FIRST — each under the path made when it was
    // taken, the one its line sends — so a dish never names a file that is not
    // there; a failed upload publishes nothing, and a retry finds what went up.
    mutationFn: async (input: { args: PublishArgs & ConChoices; fotos: readonly FotoNueva[] }) => {
      await uploadPictures(input.fotos);
      return publishListing(input.args);
    },
    onSuccess: (_id, input) => {
      queries.setQueryData<Listing[]>(listingsKey(userId, kitchenId), (listings) => withListing(listings, listingFrom(input.args)));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: LISTINGS_KEY });
      void queries.invalidateQueries({ queryKey: ELECCIONES_KEY });
      void queries.invalidateQueries({ queryKey: DEL_MENU_KEY });
    },
  });

  async function publish(args: PublishArgs & ConChoices, fotos: readonly FotoNueva[] = []): Promise<string | null> {
    try {
      await mutation.mutateAsync({ args, fotos });
      return null;
    } catch (thrown) {
      // ⚠️ `10.9g-ii`: the promotion it joined cannot take it (`TD031`) — said so, and her promotions read again.
      if (noSeUne(thrown)) {
        void queries.invalidateQueries({ queryKey: PROMOCIONES_KEY });
        return promocionErrorMessage(thrown);
      }
      if (args.p_choices !== undefined && (thrown as { code?: unknown } | null)?.code === NO_SE_OFRECE) return ES.guisados.noSeOfrece;
      return apiErrorMessage(thrown);
    }
  }

  return { publish, busy: mutation.isPending };
}

/**
 * Her page in Itacate (`10.5-ii`, `0076`): the open kitchen's, or every slot's
 * default when she has never saved one. Keyed on the login and the kitchen.
 */
export function usePage(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: pageKey(userId, kitchenId),
    queryFn: () => kitchenPage(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/**
 * *Guardar* on her page: the pictures she took go up first, then
 * `set_kitchen_page` is sent ONLY WHAT CHANGED (`pagePatch`) — nothing at all
 * when nothing did. `save` answers `null`, or the sentence to show. The page it
 * answers with is drawn at once, and the page is read again either way.
 * ⚠️ `10.9i-ii`: ONCE IT LANDS, THE COVER OR LOGO IT REPLACED OR REMOVED IS DELETED
 * (`picturesToDelete`, `deletePictures`) — after the save, never before, and not
 * waited on: her screen closes on the save alone.
 */
export function useSavePage(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: async (input: { kitchenId: string; saved: Page; draft: PageDraft }): Promise<Page> => {
      const patch = pagePatch(input.saved, input.draft);
      if (Object.keys(patch).length === 0) return input.saved;
      await uploadPictures(porSubir([input.draft.cover, input.draft.logo]));
      return setKitchenPage(setPageArgs(input.kitchenId, patch));
    },
    onSuccess: (page, input) => {
      queries.setQueryData<Page>(pageKey(userId, kitchenId), page);
      void deletePictures(picturesToDelete(input.saved, page));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PAGES_KEY });
    },
  });

  async function save(input: { kitchenId: string; saved: Page; draft: PageDraft }): Promise<string | null> {
    try {
      await mutation.mutateAsync(input);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { save, busy: mutation.isPending };
}

/**
 * Card 75: HER MENU (`kitchen_menu`, `0111`) — `null` when she has none. ⚠️ ASKED ONLY WHILE WERA OFFERS
 * MENUS (`seOfrece`): off, no screen draws it and there is nothing to ask. `ofrecido` says which.
 */
export function useMenu(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const ofrecido = seOfrece(useServicios(kitchenId).data);
  const menu = useQuery<Menu | null>({
    queryKey: menuKey(userId, kitchenId),
    queryFn: () => kitchenMenu(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && ofrecido,
  });
  return { menu, ofrecido };
}

/**
 * Card 132: HER DISHES AS A NEIGHBOUR IS SENT THEM (`dishes_of`, `0113`) — the preview's, so it shows what is on sale
 * and nothing she keeps off. ⚠️ `staleTime: 0`: she comes here from changing them. `retry: false`, as Itacate's.
 */
export function usePlatillosComoLosVen(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<MenuDePlatillos>({
    queryKey: dishesKey(userId, kitchenId),
    queryFn: () => dishesOf(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
    staleTime: 0,
    retry: false,
  });
}

/**
 * Card 129: HER DISHES (`kitchen_dishes`, `0113`), any member's. ⚠️ ASKED EVEN WHILE WERA HAS THEM SWITCHED OFF, since
 * the answer is what says so (`seOfrecen`). Unread or failed, nothing of it is drawn.
 */
export function usePlatillos(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useQuery<Platillos>({
    queryKey: platillosKey(userId, kitchenId),
    queryFn: () => kitchenDishes(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
  const cola = useCola();
  const aqui = useAqui(kitchenId);
  const { data } = lectura;
  // Card 131: ⚠️ what she marked and has not been sent is laid over every read, so a switch never jumps back.
  const conCola = useMemo(
    () => (data === undefined ? undefined : menuDeAqui(menuConCola(data, agotadosEnCola(deLaCocina(cola, userId, kitchenId))), aqui)),
    [data, cola, userId, kitchenId, aqui],
  );
  return { ...lectura, data: conCola };
}

/** Card 227: the menu as it is charged at the place this phone is at. ⚠️ For selling, never for changing it. */
export function useMenuParaVender(kitchenId: string | null) {
  const lectura = usePlatillos(kitchenId);
  const aqui = useAqui(kitchenId);
  const { data } = lectura;
  const suyo = useMemo(() => (data === undefined ? undefined : menuParaVender(data, aqui)), [data, aqui]);
  return { ...lectura, data: suyo };
}

/** Card 227: what a dish costs at each of her places. Answers what went wrong, or `null`. */
export function useGuardarPrecios(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (precios: readonly PrecioDeLugar[]) => savePlacePrices(kitchenId as string, precios),
    onSuccess: (menu) => void queries.setQueryData<Platillos>(platillosKey(userId, kitchenId), menu),
  });
  async function guardar(precios: readonly PrecioDeLugar[]): Promise<string | null> {
    if (kitchenId === null) return apiErrorMessage(null);
    try {
      await mutation.mutateAsync(precios);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }
  return { guardar, busy: mutation.isPending };
}

/**
 * Card 133: what her offers of the last month asked, and whether Wera offers it now. ⚠️ ASKED ONLY WHILE SHE HAS A MENU
 * TO CHOOSE FROM (`activa`): a kitchen that does not use it makes no call and sees nothing.
 */
export function useElecciones(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const { data: menu, error: sinMenu } = usePlatillos(kitchenId);
  const activa = usaPlatillos(menu);
  const { data, isError } = useQuery<Elecciones>({
    queryKey: eleccionesKey(userId, kitchenId),
    queryFn: () => kitchenChoices(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
  // ⚠️ `porLeer`: whether she uses dishes is not known, which is not that she does not: it was not read yet, or could not be. A
  // database from before there were dishes is an answer: she uses none.
  const nadieUsa = (sinMenu as { code?: unknown } | null)?.code === 'PGRST202';
  return { activa, porLeer: menu === undefined && !nadieUsa, noSeLeyo: sinMenu !== null, elecciones: data, menu, isError };
}

/**
 * Card 208: her menu to say which dish an offer is, and which her last ones were. ⚠️ ONLY WHILE SHE KEEPS SUPPLIES and has dishes: `menu` is
 * `null` to anybody else, nothing is drawn, and no call is made. `porLeer`: which they were is on its way.
 */
export function useDelMenu(kitchenId: string | null): { readonly menu: Platillos | null; readonly dichos: readonly PlatilloDeOferta[] | undefined; readonly porLeer: boolean } {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lleva = usaInsumos(useServicios(kitchenId).data);
  const { data: menu, isLoading: sinMenu } = usePlatillos(lleva ? kitchenId : null);
  const activa = lleva && usaPlatillos(menu);
  const { data, isLoading } = useQuery({
    queryKey: delMenuKey(userId, kitchenId),
    queryFn: () => offerDishes(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
  return { menu: activa && menu !== undefined ? menu : null, dichos: data, porLeer: sinMenu || isLoading };
}

/** Card 131: *Hoy ya no hay* of one thing, or that there is again — on the phone before this returns, then sent. */
export function useMarcarAgotado(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const aqui = useAqui(kitchenId);
  return useCallback(
    (que: QueNoHay, cosa: string, noHay: boolean) => {
      if (userId === null || kitchenId === null) return;
      encolarEnvio({ tipo: 'agotado', usuario: userId, cocina: kitchenId, reserva: aqui === null ? `${que}:${cosa}` : `${que}:${cosa}@${aqui}`, en: new Date(), que, cosa, noHay, ...(aqui === null ? null : { lugar: aqui }) });
    },
    [userId, kitchenId, aqui],
  );
}

/**
 * Card 137: her orders (`kitchen_orders`, `0114`): today's and what is still not delivered, or one day's. ⚠️ ASKED ONLY WHILE
 * SHE USES THEM (`activa`): a kitchen that does not makes no call. `alDia`: read again every minute, for the list's own screen.
 * What she tapped and has not been sent is laid over every read. `deTodas`: of every place of hers, for one opened by its id.
 */
export function usePedidos(kitchenId: string | null, { activa, dia = null, alDia = false, deTodas = false }: { activa: boolean; dia?: string | null; alDia?: boolean; deTodas?: boolean }) {
  const lugar = useAqui(kitchenId);
  const aqui = deTodas ? null : lugar;
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  // ⚠️ Card 232: nothing of them for a post that does not work with them, though the last one's read is still on this device.
  const suyos = veLosPedidos(usePoderes(kitchenId));
  const lectura = useQuery<Pedidos>({
    queryKey: pedidosKey(userId, kitchenId, dia),
    queryFn: () => (dia === POR_COBRAR ? kitchenOrdersOwed(kitchenId as string, fecha(new Date())) : kitchenOrders(kitchenId as string, dia)),
    enabled: ready && userId !== null && kitchenId !== null && activa && suyos,
    refetchInterval: alDia ? APARTADOS_CADA_MS : false,
  });
  const cola = useCola();
  const { data } = lectura;
  const conCola = useMemo(
    () => {
      if (data === undefined || !suyos) return undefined;
      const todos = pedidosConCola(data, pedidosEnCola(deLaCocina(cola, userId, kitchenId)), dia);
      return aqui === null ? todos : { ...todos, pedidos: deEstaSucursal(todos.pedidos, aqui, (p) => p.lugar) };
    },
    [data, suyos, cola, userId, kitchenId, dia, aqui],
  );
  return { ...lectura, data: conCola };
}

/** Card 137: how far along an order is — on the phone before this returns, then sent. */
export function useMoverPedido(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(
    (pedido: string, estado: EstadoDePedido) => {
      if (userId === null || kitchenId === null) return;
      encolarEnvio({ tipo: 'pedido', usuario: userId, cocina: kitchenId, reserva: `${pedido}:${estado}`, en: new Date(), pedido, estado });
    },
    [userId, kitchenId],
  );
}

/**
 * Cards 140 to 143: an order taken, charged, or cancelled — on the phone before this returns, then sent, with signal or
 * without. `tomar` answers the order's id. ⚠️ With no signal it carries this phone's own number (`@/lib/folio`).
 */
export function useVender(kitchenId: string | null) {
  const aqui = useAqui(kitchenId);
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const cajaDeAqui = useCajaDeAqui(kitchenId);
  return useMemo(() => {
    if (userId === null || kitchenId === null) return null;
    const base = { usuario: userId, cocina: kitchenId };
    const descontar = (pedido: string, descuento: DescuentoNuevo): void => {
      encolarEnvio({ ...base, tipo: 'descuenta', reserva: `${pedido}:descuenta:${descuento.id}${descuento.quita ? ':quita' : ''}`, en: new Date(), pedido, descuento });
    };
    return {
      /** `puesta`: the account she saw, with a promotion on it. ⚠️ Taken at the moment she saw it, or its hours could be over by now. */
      tomar(carro: Carro, como: ComoVa, puesta: { readonly promo: Promo; readonly en: Date; readonly descuento: number } | null, mesa: MesaDePedido | null = null, llevado: EnvioDePedido | null = null): string {
        const en = puesta?.en ?? new Date();
        const id = newId();
        const folio = online() === false ? folioSinSenal(deviceStore(), fecha(en)) : null;
        encolarEnvio({ ...base, tipo: 'toma', reserva: id, en, nuevo: pedidoDe(carro, como, { id, folio, en, promo: puesta?.promo ?? null, mesa, lugar: aqui, envio: llevado === null ? null : { id: newId(), costo: llevado.costo, zona: llevado.zona } }) });
        const monto = puesta?.descuento ?? cuentasDe(carro, como, [], en).descuento;
        if (como.descuento !== null && monto > 0) descontar(id, { id: newId(), monto, porque: como.descuento.porque, quita: false, visto: 0 });
        return id;
      },
      cobrar(pedido: string, pago: PagoNuevo): void {
        const caja = pago.metodo === 'efectivo' ? cajaDeAqui() : undefined;
        encolarEnvio({ ...base, tipo: 'cobro', reserva: pago.id, en: new Date(), pedido, pagos: [pago], ...(caja === undefined ? null : { caja }) });
      },
      cambiar(pedido: string, cambio: CambioDePedido): void {
        encolarEnvio({ ...base, tipo: 'cambia', reserva: `${pedido}:cambia:${newId()}`, en: new Date(), pedido, cambio });
      },
      descontar,
      /** Card 214: what it is charged for delivering it, said or said again. */
      llevar(pedido: string, envio: EnvioDePedido): void {
        const id = newId();
        encolarEnvio({ ...base, tipo: 'domicilio', reserva: `${pedido}:domicilio:${id}`, en: new Date(), pedido, envio: { id, costo: envio.costo, zona: envio.zona } });
      },
      devolver(pedido: string, devolucion: DevolucionNueva): void {
        const caja = devolucion.metodo === 'efectivo' ? cajaDeAqui() : undefined;
        encolarEnvio({ ...base, tipo: 'devuelve', reserva: `${pedido}:devuelve:${devolucion.id}`, en: new Date(), pedido, devolucion, ...(caja === undefined ? null : { caja }) });
      },
      cancelar(pedido: string, porque: string): void {
        encolarEnvio({ ...base, tipo: 'cancela', reserva: `${pedido}:cancela`, en: new Date(), pedido, porque });
      },
    };
  }, [userId, kitchenId, cajaDeAqui, aqui]);
}

/** Card E3-12: what takes money off by itself, kept on the phone: a sale with no signal takes it off too. */
export function usePromos(kitchenId: string | null, { activa }: { activa: boolean }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Promos>({
    queryKey: promosKey(userId, kitchenId),
    queryFn: () => kitchenPromos(kitchenPromosArgs(kitchenId as string)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 60_000,
  });
}

/** One made, or one ended. Each answers why not, in words, or `null`. */
export function useCambiarPromos(kitchenId: string | null) {
  const queries = useQueryClient();
  const userId = useAuth().session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (que: { readonly guarda: Omit<Promo, 'terminada'> } | { readonly termina: string }) =>
      'guarda' in que ? savePromo(savePromoArgs(kitchenId as string, que.guarda)) : endPromo(endPromoArgs(kitchenId as string, que.termina)),
    onSuccess: (promos) => queries.setQueryData<Promos>(promosKey(userId, kitchenId), promos),
    onError: () => void queries.invalidateQueries({ queryKey: PROMOS_KEY }),
  });
  async function hacer(que: Parameters<typeof mutation.mutateAsync>[0]): Promise<string | null> {
    try {
      await mutation.mutateAsync(que);
      return null;
    } catch (thrown) {
      return promoErrorMessage(thrown);
    }
  }
  return {
    guardar: (guarda: Omit<Promo, 'terminada'>) => hacer({ guarda }),
    terminar: (termina: string) => hacer({ termina }),
    busy: mutation.isPending,
  };
}

/** Some days, both counted; `lugar` `null`, of every place where she works. */
interface DeUnosDias {
  readonly activa: boolean;
  readonly desde: string;
  readonly hasta: string;
  readonly lugar: string | null;
}

/** Card E2-12: what each app keeps, between two days. ⚠️ Read each time, never kept on the phone. */
export function useComisiones(kitchenId: string | null, { activa, desde, hasta, lugar }: DeUnosDias) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: comisionesKey(userId, kitchenId, desde, hasta, lugar),
    queryFn: () => appFees(appFeesArgs(kitchenId as string, desde, hasta, lugar)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
}

/** What an app keeps of each order, and what it kept of one. Each answers why not, in words, or `null`. */
export function useCambiarComision(kitchenId: string | null) {
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (que: { readonly app: string; readonly porciento: number | null } | { readonly pedido: string; readonly centavos: number | null }) =>
      'app' in que
        ? setAppCommission(setAppCommissionArgs(kitchenId as string, que.app, que.porciento))
        : correctAppFee(correctAppFeeArgs(kitchenId as string, que.pedido, que.centavos)),
    onSuccess: () => queries.invalidateQueries({ queryKey: COMISIONES_KEY }),
  });
  async function hacer(que: Parameters<typeof mutation.mutateAsync>[0]): Promise<string | null> {
    try {
      await mutation.mutateAsync(que);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }
  return { hacer, busy: mutation.isPending };
}

/** Card 156: her tills of today and those still open (`my_tills`), with what waits on this phone laid over them. */
export function useCajas(kitchenId: string | null, { activa }: { activa: boolean }) {
  const aqui = useAqui(kitchenId);
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useQuery<Cajas>({
    queryKey: cajaKey(userId, kitchenId),
    queryFn: () => myTills(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    refetchInterval: APARTADOS_CADA_MS,
  });
  const cola = useCola();
  const { data } = lectura;
  // ⚠️ What waits on this phone, and what was read before, may be another's: money for who is told it.
  const poderes = usePoderes(kitchenId);
  const laVe = sePuede(poderes, 'caja') || sePuede(poderes, 'ver_esperado');
  const conCola = useMemo(() => {
    if (data === undefined) return undefined;
    const todas = cajasDe(cajasConCola(data, cajaEnCola(deLaCocina(cola, userId, kitchenId))), aqui);
    return laVe ? todas : soloCuales(todas);
  }, [data, cola, userId, kitchenId, aqui, laVe]);
  return { ...lectura, data: conCola };
}

/** Card 203: her supplies (`kitchen_supplies`), with what waits on this phone laid over them. */
export function useInsumos(kitchenId: string | null, { activa }: { activa: boolean }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useQuery<Insumos>({
    queryKey: insumosKey(userId, kitchenId),
    queryFn: () => kitchenSupplies(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    refetchInterval: APARTADOS_CADA_MS,
  });
  const cola = useCola();
  const { data } = lectura;
  const conCola = useMemo(() => (data === undefined ? undefined : insumosConCola(data, deInsumos(deLaCocina(cola, userId, kitchenId)))), [data, cola, userId, kitchenId]);
  return { ...lectura, data: conCola };
}

/** Cards 203 and 204: what somebody says of a supply: on the phone before this returns, then sent. */
export function useDecirDeInsumo(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(
    (insumo: string, lugar: string, dicho: Dicho): void => {
      if (userId === null || kitchenId === null) return;
      const id = newId();
      encolarEnvio({ usuario: userId, cocina: kitchenId, tipo: 'insumo', reserva: `${insumo}:insumo:${id}`, en: new Date(), marca: { id, insumo, lugar, dicho } });
    },
    [userId, kitchenId],
  );
}

/** Card 203: what changed in her list. Answers `null`, or why it was not kept. ⚠️ It needs signal: marking and counting do not. */
export function useGuardarInsumos(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = insumosKey(session?.user.id ?? null, kitchenId);
  const mutation = useMutation({
    mutationFn: async (cambios: CambiosDeInsumos) => {
      const leidos = await saveSupplies(saveSuppliesArgs(kitchenId as string, cambios));
      // A read that had started before it would write the list back as it was.
      await queries.cancelQueries({ queryKey: key });
      queries.setQueryData<Insumos>(key, leidos);
      // Measured otherwise, what a dish takes of it has to be written again.
      void queries.invalidateQueries({ queryKey: RECETAS_KEY });
    },
  });
  async function guardar(cambios: CambiosDeInsumos): Promise<string | null> {
    if (kitchenId === null) return apiErrorMessage(null);
    try {
      await mutation.mutateAsync(cambios);
      return null;
    } catch (thrown) {
      return (thrown as { code?: unknown } | null)?.code === YA_HAY_UNO ? ES.insumos.yaHayUno : servicioErrorMessage(thrown);
    }
  }
  return { guardar, busy: mutation.isPending };
}

/** Card 185: what was bought, thirty at a time, with what waits on this phone first. ⚠️ Never kept on the phone. */
export function useCompras(kitchenId: string | null, { activa }: { activa: boolean }) {
  const aqui = useAqui(kitchenId);
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useInfiniteQuery({
    queryKey: comprasKey(userId, kitchenId, aqui),
    // ⚠️ Cut by the database: thirty at a time, a page of another place's would come out empty here.
    queryFn: ({ pageParam }) => kitchenPurchases(kitchenPurchasesArgs(kitchenId as string, pageParam, aqui)),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima: PaginaDeCompras) => ultima.sigue,
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
  const cola = useCola();
  const { data } = lectura;
  const turno = useTurno(kitchenId)?.id ?? null;
  const compras = useMemo(() => {
    // ⚠️ `turno`: what one wrote and waits here is not told whole to the next one.
    void turno;
    const todas = comprasConCola(data?.pages, comprasEnCola(deLaCocina(cola, userId, kitchenId)), (e) => esDeOtra(e.turno));
    return todas === undefined ? undefined : deEstaSucursal(todas, aqui, (c) => c.lugar);
  }, [data, cola, userId, kitchenId, aqui, turno]);
  return { ...lectura, compras };
}

/** Card 185: she bought something: on the phone before this returns, then sent. */
export function useComprar(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(
    (compra: CompraNueva): void => {
      if (userId === null || kitchenId === null) return;
      encolarEnvio({ usuario: userId, cocina: kitchenId, tipo: 'compra', reserva: `${compra.id}:compra`, en: new Date(), compra });
    },
    [userId, kitchenId],
  );
}

/** Card 185: one taken back, and a supplier's name. Each answers `null`, or why not. ⚠️ They need signal. */
export function useCambiarCompras(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: async (que: { readonly quita: string } | { readonly proveedor: Proveedor; readonly guardado: boolean }) => {
      if ('quita' in que) {
        const quitada: Compra = await cancelPurchaseYa(cancelPurchaseArgs(kitchenId as string, que.quita));
        for (const key of comprasDe(userId, kitchenId, quitada.lugar)) {
          await queries.cancelQueries({ queryKey: key });
          queries.setQueryData<ComprasLeidas>(key, (leidas) => (leidas === undefined ? undefined : conCompra(leidas, quitada)));
        }
        void queries.invalidateQueries({ queryKey: INSUMOS_KEY });
        return;
      }
      await saveSupplier(saveSupplierArgs(kitchenId as string, que.proveedor, que.guardado));
      // Its name is on what was bought from it too.
      void queries.invalidateQueries({ queryKey: COMPRAS_KEY });
    },
  });
  async function hacer(que: Parameters<typeof mutation.mutateAsync>[0]): Promise<string | null> {
    if (kitchenId === null) return apiErrorMessage(null);
    try {
      await mutation.mutateAsync(que);
      return null;
    } catch (thrown) {
      return (thrown as { code?: unknown } | null)?.code === YA_HAY_PROVEEDOR ? ES.compras.yaHayProveedor : servicioErrorMessage(thrown);
    }
  }
  return {
    quitar: (compra: string) => hacer({ quita: compra }),
    cambiarProveedor: (proveedor: Proveedor, guardado: boolean) => hacer({ proveedor, guardado }),
    busy: mutation.isPending,
  };
}

/** Card 185: what was thrown away, thirty at a time, with what waits on this phone first. ⚠️ Never kept on the phone. */
export function useMerma(kitchenId: string | null, { activa }: { activa: boolean }) {
  const aqui = useAqui(kitchenId);
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useInfiniteQuery({
    queryKey: mermaKey(userId, kitchenId, aqui),
    queryFn: ({ pageParam }) => kitchenWaste(kitchenWasteArgs(kitchenId as string, pageParam, aqui)),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima: PaginaDeMerma) => ultima.sigue,
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
  const cola = useCola();
  const { data } = lectura;
  const merma = useMemo(() => {
    const toda = mermaConCola(data?.pages, mermaEnCola(deLaCocina(cola, userId, kitchenId)));
    return toda === undefined ? undefined : deEstaSucursal(toda, aqui, (m) => m.lugar);
  }, [data, cola, userId, kitchenId, aqui]);
  return { ...lectura, merma };
}

/** Card 185: something was thrown away: on the phone before this returns, then sent. */
export function useAnotarMerma(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(
    (merma: MermaNueva): void => {
      if (userId === null || kitchenId === null) return;
      encolarEnvio({ usuario: userId, cocina: kitchenId, tipo: 'merma', reserva: `${merma.id}:merma`, en: new Date(), merma });
    },
    [userId, kitchenId],
  );
}

/** Card 185: one taken back. Answers `null`, or why not. ⚠️ It needs signal. */
export function useQuitarMerma(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: async (id: string) => {
      const quitada = await cancelWasteYa(cancelWasteArgs(kitchenId as string, id));
      for (const key of mermaDe(userId, kitchenId, quitada.lugar)) {
        await queries.cancelQueries({ queryKey: key });
        queries.setQueryData<MermaLeida>(key, (leidas) => (leidas === undefined ? undefined : conMerma(leidas, quitada)));
      }
      void queries.invalidateQueries({ queryKey: INSUMOS_KEY });
    },
  });
  async function quitar(id: string): Promise<string | null> {
    if (kitchenId === null) return apiErrorMessage(null);
    try {
      await mutation.mutateAsync(id);
      return null;
    } catch (thrown) {
      return servicioErrorMessage(thrown);
    }
  }
  return { quitar, busy: mutation.isPending };
}

/** Card 206: what each dish takes. ⚠️ Not kept on the phone: only whoever runs the kitchen reads it, and changing it needs signal. */
export function useRecetas(kitchenId: string | null, { activa }: { activa: boolean }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Recetas>({ queryKey: recetasKey(userId, kitchenId), queryFn: () => kitchenRecipes(kitchenId as string), enabled: ready && userId !== null && kitchenId !== null && activa });
}

/** Not asked again: she may not see the numbers. */
const noVeLosNumeros = (error: unknown): boolean => (error as { code?: unknown } | null)?.code === NO_VE_LOS_NUMEROS;

/** Card 185: what was last paid for each supply. ⚠️ Nothing, for whoever may not see the numbers; never kept on the phone. */
export function usePrecios(kitchenId: string | null, { activa }: { activa: boolean }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: preciosKey(userId, kitchenId),
    queryFn: () => supplyPrices(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
    retry: (failures, error) => failures < 2 && !noVeLosNumeros(error),
  });
}

/** Card 185: what was left between two days. `noEsSuyo`: she may not see the numbers, and nothing of it is drawn. */
export function useMargen(kitchenId: string | null, { activa, desde, hasta, lugar }: DeUnosDias) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const lectura = useQuery({
    queryKey: margenKey(userId, kitchenId, desde, hasta, lugar),
    queryFn: () => kitchenMargin(kitchenMarginArgs(kitchenId as string, desde, hasta, lugar)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
    retry: (failures, error) => failures < 2 && !noVeLosNumeros(error),
  });
  return { ...lectura, noEsSuyo: noVeLosNumeros(lectura.error) };
}

/** Card 206: one of them, whole. Answers `null`, or why it was not kept. */
export function useGuardarReceta(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = recetasKey(session?.user.id ?? null, kitchenId);
  const mutation = useMutation({
    mutationFn: async (receta: RecetaNueva) => {
      const leidas = await saveRecipes(saveRecipesArgs(kitchenId as string, [receta]));
      await queries.cancelQueries({ queryKey: key });
      queries.setQueryData<Recetas>(key, leidas);
      void queries.invalidateQueries({ queryKey: INSUMOS_KEY });
    },
  });
  async function guardar(receta: RecetaNueva): Promise<string | null> {
    if (kitchenId === null) return apiErrorMessage(null);
    try {
      await mutation.mutateAsync(receta);
      return null;
    } catch (thrown) {
      return (thrown as { code?: unknown } | null)?.code === YA_NO_ESTA_EN_EL_MENU ? ES.recetas.yaNoEsta : servicioErrorMessage(thrown);
    }
  }
  return { guardar, busy: mutation.isPending };
}

/** Card 204: what was said of one supply, thirty at a time. ⚠️ Read each time, never kept on the phone: it names people. */
export function useAnotado(kitchenId: string | null, insumo: string, lugar: string) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useInfiniteQuery({
    queryKey: anotadoKey(userId, kitchenId, insumo, lugar),
    queryFn: ({ pageParam }) => supplyMarks(supplyMarksArgs(kitchenId as string, insumo, lugar, pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima: PaginaDeAnotado) => ultima.sigue,
    enabled: ready && userId !== null && kitchenId !== null,
    staleTime: 0,
  });
}

/** Card 154: who did what with the money between two days, a page at a time. ⚠️ Read each time, never kept on the phone. */
export function useHistorial(kitchenId: string | null, { activa, desde, hasta, lugar, persona }: DeUnosDias & { readonly persona: string | null }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useInfiniteQuery({
    queryKey: historialKey(userId, kitchenId, desde, hasta, persona, lugar),
    queryFn: ({ pageParam }) => kitchenHistory(historyArgs(kitchenId as string, desde, hasta, persona, pageParam, lugar)),
    initialPageParam: null as HastaDonde | null,
    getNextPageParam: (ultima: Pagina) => ultima.sigue,
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
}

/** Card E3-11: what was charged between two days, and the tills closed. ⚠️ Read each time, never kept on the phone. */
export function useVentas(kitchenId: string | null, { activa, desde, hasta, lugar }: DeUnosDias) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: ventasKey(userId, kitchenId, desde, hasta, lugar),
    queryFn: () => kitchenSales(salesArgs(kitchenId as string, desde, hasta, lugar)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
}

/** Card E7-4: the same days by day, by hour and by dish. ⚠️ Asked only once `useVentas` said she may see the numbers. */
export function useDetalleDeVentas(kitchenId: string | null, { activa, desde, hasta, lugar }: DeUnosDias) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: detalleDeVentasKey(userId, kitchenId, desde, hasta, lugar),
    queryFn: () => kitchenSalesDetail(salesArgs(kitchenId as string, desde, hasta, lugar)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
}

/** Card 201: a month read whole when she asks for its page, or `null`: never a page with a part missing. */
export function useEstadoDelMes(kitchenId: string | null) {
  return async ({ desde, hasta, lugar }: Omit<DeUnosDias, 'activa'>) => {
    if (kitchenId === null) return null;
    try {
      const [lo, detalle, comisiones] = await Promise.all([
        kitchenSales(salesArgs(kitchenId, desde, hasta, lugar)),
        kitchenSalesDetail(salesArgs(kitchenId, desde, hasta, lugar)),
        appFees(appFeesArgs(kitchenId, desde, hasta, lugar)),
      ]);
      return lo.ventas === null ? null : { ventas: lo.ventas, lugares: lo.lugares, cajas: lo.cajas, detalle, comisiones };
    } catch {
      return null;
    }
  };
}

/** Card E3-11: one till closed, whole, once she opens it. */
export function useHojaDeCaja(kitchenId: string | null, caja: string, { activa }: { activa: boolean }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: hojaDeCajaKey(userId, kitchenId, caja),
    queryFn: () => tillSheet(sheetArgs(kitchenId as string, caja)),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    staleTime: 0,
  });
}

/** Card 211: what two tills would come to joined, for what the drawer started with. ⚠️ Read each time: anything charged meanwhile moves it. */
export function useVerJuntas(kitchenId: string | null, una: string, otra: string, fondo: number) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: juntasKey(userId, kitchenId, una, otra, fondo),
    queryFn: () => joinTills(joinTillsArgs(kitchenId as string, { id: newId(), una, otra, fondo }, true)),
    enabled: ready && userId !== null && kitchenId !== null && una !== '' && otra !== '',
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Card 211: two tills joined, and taken apart. ⚠️ With signal only: what it moves is worked out over what every phone has sent. */
export function useJuntarCajas(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = cajaKey(session?.user.id ?? null, kitchenId);
  async function quedan(cajas: readonly Caja[]): Promise<void> {
    // A read that had started before it would write them back as they were.
    await queries.cancelQueries({ queryKey: key });
    queries.setQueryData<Cajas>(key, (leidas) => (leidas === undefined ? leidas : cajas.reduce(conCaja, leidas)));
    for (const queryKey of [key, ['cocina', 'ventas'], ['cocina', 'hoja-de-caja']]) void queries.invalidateQueries({ queryKey });
  }
  const mutation = useMutation({
    mutationFn: async (j: { readonly id: string; readonly una: string; readonly otra: string; readonly fondo: number }) => {
      const queda = await joinTills(joinTillsArgs(kitchenId as string, j));
      if (queda.k === 'juntas') await quedan([queda.caja]);
      return queda;
    },
  });
  const aparte = useMutation({
    mutationFn: async (junta: string) => {
      const queda = await splitTills(splitTillsArgs(kitchenId as string, junta));
      await quedan(queda.cajas);
      return queda.hecho;
    },
  });
  return {
    busy: mutation.isPending || aparte.isPending,
    /** `null`: joined; or why not. */
    async juntar(j: { readonly id: string; readonly una: string; readonly otra: string; readonly fondo: number }): Promise<string | null> {
      if (kitchenId === null) return apiErrorMessage(null);
      try {
        const queda = await mutation.mutateAsync(j);
        return queda.k === 'juntas' ? null : ES.caja.juntar.porque[queda.k === 'no' ? (queda.porque ?? 'no') : 'no'];
      } catch (thrown) {
        return servicioErrorMessage(thrown);
      }
    },
    async separar(junta: string): Promise<string | null> {
      if (kitchenId === null) return apiErrorMessage(null);
      try {
        return (await aparte.mutateAsync(junta)) ? null : ES.caja.juntar.yaNoSeSepara;
      } catch (thrown) {
        return servicioErrorMessage(thrown);
      }
    },
  };
}

/** The till this phone charges to, asked when she taps: one only while more than one is open and she chose it (`paraCobrar`). */
function useCajaDeAqui(kitchenId: string | null): () => string | undefined {
  const aqui = useAqui(kitchenId);
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(() => {
    if (kitchenId === null) return undefined;
    const leidas = queries.getQueryData<Cajas>(cajaKey(userId, kitchenId));
    if (leidas === undefined) return undefined;
    const todas = cajasConCola(leidas, cajaEnCola(deLaCocina(colaAhora(), userId, kitchenId)));
    return paraCobrar({ ...todas, cajas: deEstaSucursal(todas.cajas, aqui, (c) => c.lugar) }, deAqui(deviceStore(), kitchenId).elegida);
  }, [queries, userId, kitchenId, aqui]);
}

/** Cards 156 and 157: a till opened, money moved in it, one counted: on the phone before this returns, then sent. */
export function useMoverCaja(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useMemo(() => {
    if (userId === null || kitchenId === null) return null;
    const base = { usuario: userId, cocina: kitchenId };
    return {
      /** Answers its id: this phone charges to the one it opened. */
      abrir(lugar: string, nombre: string | null, fondo: number): string {
        const id = newId();
        encolarEnvio({ ...base, tipo: 'abre', reserva: `${id}:abre`, en: new Date(), nueva: { id, lugar, nombre, fondo } });
        guardarDeAqui(deviceStore(), kitchenId, { elegida: id });
        return id;
      },
      mover(caja: string, movimiento: Omit<MovimientoNuevo, 'id'>): void {
        const id = newId();
        encolarEnvio({ ...base, tipo: 'mueve', reserva: `${caja}:mueve:${id}`, en: new Date(), caja, movimiento: { id, ...movimiento } });
      },
      contar(caja: string, conteo: Omit<ConteoNuevo, 'id'>): void {
        const id = newId();
        encolarEnvio({ ...base, tipo: 'cuenta', reserva: `${caja}:cuenta:${id}`, en: new Date(), caja, conteo: { id, ...conteo } });
      },
    };
  }, [userId, kitchenId]);
}

/** What became of a save. ⚠️ `otro`: another phone changed it since, and this is her menu as it stands now. */
export type MenuGuardado =
  | { readonly kind: 'guardado'; readonly menu: Platillos }
  | { readonly kind: 'otro'; readonly menu: Platillos }
  | { readonly kind: 'fallo'; readonly problema: string };

/**
 * Card 129: what changed in her dishes (`save_dishes`): the photos up first, then ONE call. ⚠️ A photo no dish names any more
 * is deleted after it, and only after it; the database refuses while anything still names it.
 */
export function useGuardarPlatillos(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const key = platillosKey(userId, kitchenId);
  const mutation = useMutation({
    mutationFn: async (input: { cambios: Guardado; fotos: readonly FotoNueva[]; fotosDeAntes: readonly string[] }) => {
      await uploadPictures(input.fotos);
      return saveDishes(kitchenId as string, input.cambios);
    },
    onSuccess: (menu, input) => {
      queries.setQueryData<Platillos>(key, menu);
      const sobran = input.fotosDeAntes.filter((foto) => !menu.platillos.some((p) => p.foto === foto));
      if (sobran.length > 0) void deletePictures(sobran);
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
  });

  async function guardar(cambios: Guardado, fotos: readonly FotoNueva[] = [], fotosDeAntes: readonly string[] = []): Promise<MenuGuardado> {
    if (kitchenId === null) return { kind: 'fallo', problema: apiErrorMessage(null) };
    try {
      return { kind: 'guardado', menu: await mutation.mutateAsync({ cambios, fotos, fotosDeAntes }) };
    } catch (thrown) {
      if ((thrown as { code?: unknown } | null)?.code !== CAMBIO_EN_OTRO) return { kind: 'fallo', problema: servicioErrorMessage(thrown) };
      try {
        const menu = await kitchenDishes(kitchenId);
        queries.setQueryData<Platillos>(key, menu);
        return { kind: 'otro', menu };
      } catch (otra) {
        return { kind: 'fallo', problema: apiErrorMessage(otra) };
      }
    }
  }

  return { guardar, busy: mutation.isPending };
}

/**
 * Card 75: *Guardar* on her menu (`set_kitchen_menu`): the whole text, always sent — the same words again
 * move its date. `guardar` answers `null`, or the sentence to show; `TD024`, switched off meanwhile, in words.
 */
export function useGuardarMenu(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (texto: string) => setKitchenMenu(kitchenId as string, texto),
    onSuccess: (menu) => {
      queries.setQueryData<Menu | null>(menuKey(userId, kitchenId), menu);
    },
  });

  async function guardar(texto: string): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(texto);
      return null;
    } catch (thrown) {
      return servicioErrorMessage(thrown);
    }
  }

  return { guardar, busy: mutation.isPending };
}

/**
 * ⚠️ `10.5-ii`: WHAT A PICTURE IS DRAWN FROM — the file on this phone for one just
 * taken; Storage's private door with her token for one saved (`photoRequest`);
 * `null` for none, and the slot's default shows. ⚠️ NOT A QUERY: `expo-image`
 * keeps each file on disk under its path, which a new picture never reuses, so
 * a kept file is never stale; with no signal, a picture never seen is the default.
 */
export function useFotoSource(
  foto: Foto,
  size: PhotoSize,
): { readonly uri: string; readonly headers?: Record<string, string>; readonly cacheKey?: string } | null {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  if (foto.kind === 'ninguna') return null;
  if (foto.kind === 'nueva') {
    const file = foto.archivos.find((archivo) => archivo.name === FILE_OF[size]);
    return file === undefined ? null : { uri: file.uri };
  }
  if (token === null) return null;
  const request = photoRequest(foto.path, size, token);
  return { uri: request.uri, headers: request.headers, cacheKey: `${foto.path}/${FILE_OF[size]}` };
}

/**
 * Withdrawing one (`withdraw_listing`). `withdraw` answers `null`, or the
 * sentence to show; `busyId` is the one being withdrawn. Drawn withdrawn at once
 * on success (`withWithdrawn`), and the list read again either way.
 */
export function useWithdraw(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (id: string) => withdrawListing({ p_id: id }),
    onSuccess: (_none, id) => {
      queries.setQueryData<Listing[]>(listingsKey(userId, kitchenId), (listings) => withWithdrawn(listings, id, new Date()));
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: LISTINGS_KEY });
    },
  });

  async function withdraw(id: string): Promise<string | null> {
    try {
      await mutation.mutateAsync(id);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { withdraw, busyId: mutation.isPending ? (mutation.variables ?? null) : null };
}

/**
 * ⚠️ `10.5-v-c-i`: *DESHACER* — an offer just published, taken down again
 * (`withdraw_listing`, as *Ya se terminó*). The kitchen travels WITH the call, not with
 * the hook: the toast that offers it lives at the root (`@/lib/NotaProvider`) and
 * outlives the screen that published, so it cannot borrow that screen's hook.
 * `quitar` answers `null`, or the sentence to show; the list is drawn withdrawn at once
 * and read again either way.
 */
export function useQuitarPublicada(): (kitchenId: string, id: string) => Promise<string | null> {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (input: { kitchenId: string; id: string }) => withdrawListing({ p_id: input.id }),
    onSuccess: (_none, input) => {
      queries.setQueryData<Listing[]>(listingsKey(userId, input.kitchenId), (listings) =>
        withWithdrawn(listings, input.id, new Date()),
      );
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: LISTINGS_KEY });
    },
  });

  const { mutateAsync } = mutation;
  return useCallback(
    async (kitchenId: string, id: string): Promise<string | null> => {
      try {
        await mutateAsync({ kitchenId, id });
        return null;
      } catch (thrown) {
        return apiErrorMessage(thrown);
      }
    },
    [mutateAsync],
  );
}

/**
 * Every business that goes with her account when it is deleted (`10.4b-iii-c`,
 * `0073`): those she is the only active owner of, kitchen or shop. `null` while
 * the read is out, which the screen reads as *not known yet*.
 *
 * ⚠️ `staleTime: 0`: a kitchen made on another phone a minute ago must be on the
 * list the moment the deletion opens. Keyed on the login, Cocina's rule.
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
 * Deleting her own account — Wera's `useDeleteMyAccount` (`5R-c`, `5R-k`,
 * `10.4b-i`). Returns a Spanish sentence or `null`. On success the session is
 * ended through `useAuth().signOut`, the one log-out path, and the guard sends
 * her to the way in; nothing of hers is kept on this phone (Cocina caches no
 * read to disk, and every key carries the login).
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
   * ⚠️ `10.5b-iv-c`: `pendientesEn` — every business that goes with her account
   * (`@/api/account`'s `pendingIds`). THE DATABASE IS ASKED FIRST whether a plate is still to
   * hand over at one of them (`TD014`'s own rule), so a deletion it would refuse never opens
   * Apple's sheet nor takes her off Apple's list. A read that fails (no signal) says nothing:
   * the deletion goes on, and the database still answers last.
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

/**
 * Deleting ONE kitchen and keeping her account (`10.5-iii-c`, `0077`). Returns a
 * Spanish sentence or `null`. Nothing is asked of Apple and nobody is signed out:
 * the login stays, in the three apps.
 *
 * ⚠️ ON SUCCESS THE KITCHEN LEAVES HER LIST AT ONCE (`setQueryData`), so the guard
 * sends her where a kitchen is made — or to her other kitchen, the next-made —
 * without waiting for the re-read that follows. ⚠️ ON A REFUSAL HER KITCHENS ARE
 * READ AGAIN TOO: `TD012` is also what a kitchen already deleted answers, when the
 * first answer was lost on the way back, and the guard moves her if it is gone.
 */
export function useDeleteKitchen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: (args: DeleteBusinessArgs) => deleteMyBusiness(args),
  });

  async function remove(args: DeleteBusinessArgs): Promise<string | null> {
    try {
      await mutation.mutateAsync(args);
    } catch (thrown) {
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
      void queries.invalidateQueries({ queryKey: OWNERS_KEY });
      return deleteKitchenErrorMessage(thrown);
    }
    queries.setQueryData<Kitchen[]>(kitchensKey(userId), (kitchens) =>
      kitchens?.filter((kitchen) => kitchen.id !== args.p_workspace_id),
    );
    void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
    void queries.invalidateQueries({ queryKey: OWNERS_KEY });
    return null;
  }

  return { remove, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// `10.5b-iv-c` — her settings, her stars, and − and +
// ----------------------------------------------------------------------------

/** Her kitchen's settings (`@/api/ajustes`): the open kitchen's, or the defaults when she has no row. */
export function useAjustes(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: ajustesKey(userId, kitchenId),
    queryFn: () => kitchenAjustes(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/**
 * One setting saved — a switch, an option, the *desechable*'s price — through her page's one door,
 * the key she changed and nothing else. ⚠️ DRAWN AT ONCE (`ajustesCon`) and PUT BACK when the door
 * refuses or the signal fails, with the sentence to show; the row the door answers is drawn then,
 * and her settings are read again either way. ⚠️ ONE AT A TIME (`busy`): a switch tapped twice
 * would send two requests whose answers can cross, and the last to land would win.
 */
export function useGuardarAjuste(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const key = ajustesKey(userId, kitchenId);
  const mutation = useMutation({
    mutationFn: (patch: AjustesPatch) => setKitchenAjustes(kitchenId as string, patch),
    onMutate: async (patch) => {
      await queries.cancelQueries({ queryKey: key });
      const antes = queries.getQueryData<Ajustes>(key);
      if (antes !== undefined) queries.setQueryData<Ajustes>(key, ajustesCon(antes, patch));
      return { antes };
    },
    onError: (_thrown, _patch, context) => {
      if (context?.antes !== undefined) queries.setQueryData<Ajustes>(key, context.antes);
    },
    onSuccess: (guardados) => {
      queries.setQueryData<Ajustes>(key, guardados);
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: AJUSTES_KEY });
    },
  });

  async function guardar(patch: AjustesPatch): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(patch);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { guardar, busy: mutation.isPending };
}

/** Her stars (`my_kitchen_ratings`): the day after, from five, never who. Read again at most every half hour. */
export function useCalificaciones(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: calificacionesKey(userId, kitchenId),
    queryFn: () => myKitchenRatings(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
    staleTime: CALIFICACIONES_FRESCAS_MS,
  });
}

/**
 * `10.9a-i`: what her kitchen uses (`my_kitchen_features`) — her choices, what Wera offers, Próximamente.
 * Read when a screen that draws it mounts — the first run's third step, *Lo que usas* and *Hoy*'s foot
 * (`10.9a-ii`) — and written by the two hooks below.
 */
export function useServicios(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: serviciosKey(userId, kitchenId),
    queryFn: () => myKitchenFeatures(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/**
 * `10.9a-ii`: her choices written — the first run's *Seguir* (every feature it showed, in one call),
 * *Activar* and *Me interesa* (one). ⚠️ NOT DRAWN BEFORE IT LANDS: a choice turns a tile on her *Hoy*
 * and, for the card and promotions, a word on her page in Itacate, so the screen waits with its
 * button busy and draws the database's answer (`set_kitchen_features` answers the read whole).
 * ⚠️ `TD024` — Wera switched it off while she looked — is said in words (`servicioErrorMessage`)
 * and her kitchen's choices are read again, so the feature leaves the screen. ONE AT A TIME.
 */
export function useElegirServicios(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (choices: Readonly<Partial<Record<Servicio, Estado>>>) => setKitchenFeatures(kitchenId as string, choices),
    onSuccess: (loQueUsa) => {
      queries.setQueryData<LoQueUsa>(serviciosKey(userId, kitchenId), loQueUsa);
      // ⚠️ `10.9g-iii`: her *off* ends her running promotions (`0087`'s trigger) — read again, so no preview keeps them.
      void queries.invalidateQueries({ queryKey: PROMOCIONES_KEY });
    },
    onError: () => {
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
  });

  async function elegir(choices: Readonly<Partial<Record<Servicio, Estado>>>): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(choices);
      return null;
    } catch (thrown) {
      return servicioErrorMessage(thrown);
    }
  }

  return { elegir, busy: mutation.isPending };
}

/**
 * `10.9a-ii`: *Cuéntanos cómo necesitas tu menú* sent (`send_menu_request`). What she wrote stays in
 * the database; the answer's `menu_requests` takes the line off *Hoy* on every phone of her kitchen.
 */
export function useContarMenu(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (texto: string) => sendMenuRequest(kitchenId as string, texto),
    onSuccess: (loQueUsa) => {
      queries.setQueryData<LoQueUsa>(serviciosKey(userId, kitchenId), loQueUsa);
    },
  });

  async function enviar(texto: string): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(texto);
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { enviar, busy: mutation.isPending };
}

/**
 * − and + on *Tus ofertas* (`set_listing_quantity`). `cambiar` moves one plate from where her
 * last tap left it — never below what is taken (`cantidadPedida`) — draws it at once
 * (`withCantidad`) and sends it. ⚠️ ONE SEND AT A TIME PER DISH, THE LAST TAP WINS: three quick
 * taps of + are three requests whose answers could land in any order, so while one is out the
 * next tap only moves what is wanted (`deseados`, counted from synchronously, so no tap is lost
 * to a render not yet made), and the loop sends it once the first has answered — the database
 * ends where her finger ended. ⚠️ A READ OF HER LIST IN FLIGHT IS CANCELLED BEFORE THE DRAWING:
 * it would land after it with the count from before the tap. On a refusal (`TD019`: someone
 * reserved meanwhile) the sentence is that dish's, and her list is read again either way.
 */
export function useCantidades(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const deseados = useRef(new Map<string, number>());
  const enviando = useRef(new Set<string>());
  const [ocupadas, setOcupadas] = useState<ReadonlySet<string>>(() => new Set());
  const [problemas, setProblemas] = useState<Readonly<Record<string, string>>>({});

  const cambiar = useCallback(
    (listingId: string, lineNo: number, paso: 1 | -1, count: number, taken: number) => {
      const clave = `${listingId}:${lineNo}`;
      const deseado = cantidadPedida(deseados.current.get(clave) ?? count, taken, paso);
      if (deseado === null) return;
      deseados.current.set(clave, deseado);
      const key = listingsKey(userId, kitchenId);
      setProblemas((now) => {
        if (!(clave in now)) return now;
        const { [clave]: _quitado, ...resto } = now;
        return resto;
      });
      void (async () => {
        await queries.cancelQueries({ queryKey: key });
        queries.setQueryData<Listing[]>(key, (listings) => withCantidad(listings, listingId, lineNo, deseados.current.get(clave) ?? deseado));
        if (enviando.current.has(clave)) return;
        enviando.current.add(clave);
        setOcupadas((now) => new Set(now).add(clave));
        try {
          let enviado: number | undefined;
          while (deseados.current.get(clave) !== enviado) {
            enviado = deseados.current.get(clave) as number;
            await setListingQuantity(setQuantityArgs(listingId, lineNo, enviado));
          }
        } catch (thrown) {
          setProblemas((now) => ({ ...now, [clave]: cantidadErrorMessage(thrown) }));
          // ⚠️ Someone reserved meanwhile (`TD019`): what is taken changed, and the phone's copy is up to a
          // minute old — read today's orders again now, or *quedan* says one more than there is (seen on the emulator).
          if (esApartado(thrown)) void queries.invalidateQueries({ queryKey: apartadosKey(userId, kitchenId, 'hoy') });
        } finally {
          deseados.current.delete(clave);
          enviando.current.delete(clave);
          setOcupadas((now) => {
            const sin = new Set(now);
            sin.delete(clave);
            return sin;
          });
          void queries.invalidateQueries({ queryKey: LISTINGS_KEY });
        }
      })();
    },
    [queries, userId, kitchenId],
  );

  return { cambiar, ocupadas, problemas };
}

// ----------------------------------------------------------------------------
// `10.5b-iv-a` — her kitchen's reservations, the handover and the fonda's thumb;
// `10.5b-iv-b` — kept on the phone, and both writes queued
// ----------------------------------------------------------------------------

/** What *Apartados* is drawn from: her kitchen's reservations and what is said of each one's neighbour. */
export interface Apartados {
  /** Of the place this phone is at. */
  readonly reservas: readonly Reserva[];
  /** ⚠️ Of every place of hers: for one looked for by its id or its code, and for what is counted of an offer wherever it was made. */
  readonly todas: readonly Reserva[];
  readonly vecinos: Readonly<Record<string, SobreElVecino>>;
}

/**
 * ⚠️ TODAY'S ORDERS ARE READ AGAIN EVERY MINUTE WHILE SOMETHING CAN CHANGE (`vivo`) AND THE APP IS IN
 * FRONT: nothing tells her phone a neighbour reserved (the fonda's notification is `10.5b-v`'s), so the
 * list is how she learns it. TanStack stops the interval while the app is in the background
 * (`@/api/QueryProvider`'s `focusManager`), and while there is no signal (`onlineManager`).
 */
export const APARTADOS_CADA_MS = 60_000;

/** What a screen reads of her reservations: one query's shape, three reads and her queue underneath. */
export interface LecturaDeApartados {
  /** The reads with what waits in her queue laid over them (`@/api/cola`). */
  readonly data: Apartados | undefined;
  readonly isError: boolean;
  readonly isFetching: boolean;
  readonly isRefetching: boolean;
  readonly refetch: () => Promise<unknown>;
  /** When today's orders were last read — what *Sin señal* says (ADR-035 §2.6: visible staleness). */
  readonly leidoEn: Date | null;
  /** The signal says there is none (`@/lib/connectivityMonitor`); `false` while unknown. */
  readonly sinSenal: boolean;
  /** What waits in her queue for this kitchen, in its order. */
  readonly porEnviar: readonly Envio[];
  /** The database's last word on a send about this order, while it is drawn (a day). */
  readonly rechazoDe: (reservaId: string) => Falla | null;
}

/**
 * `10.5b-iv-a`: her kitchen's reservations and `reservation_neighbours`' line on each, as THREE reads
 * (`HISTORIAL_FRESCO_MS`'s reason — her data is paid by her): TODAY's and later's (`hoy`); the 30 days
 * before today (`antes`) when the app opens and every 30 minutes; who reserved each (`vecinos`).
 *
 * ⚠️⚠️ `10.5b-iv-b`: ALL THREE ARE KEPT ON THE PHONE (`@/api/persist`), SO THEIR KEYS NO LONGER CARRY
 * THE DAY OR TODAY'S ORDERS: a key with the day finds nothing on a new morning with no signal, and one
 * per state of today's orders grows on the phone for ever. The two lists are joined by id, today's read
 * winning (`unir`) — across midnight the one holds what the other has not been asked for yet.
 * ⚠️ WHEN THEY ARE READ AGAIN IS `useApartadosAlDia`'s, called ONCE, by the tabs' layout.
 * ⚠️ HER QUEUE IS LAID OVER THEM (`reservasConCola`, `vecinosConCola`): what she handed over or rated
 * shows at once, with signal or without, and after a restart.
 */
export function useApartados(kitchenId: string | null): LecturaDeApartados {
  return useLecturas(kitchenId, false);
}

/**
 * ⚠️ THE SAME READ, AND THE ONE PLACE ITS TIMING LIVES — call it ONCE, from what is always mounted
 * (the tabs' layout): every minute while `vivo`; both lists again when the day turns; who reserved
 * each again whenever today's orders change (`firmaDeHoy`). ⚠️ THE TWO "AGAIN"S ARE `refetch()`
 * FROM AN EFFECT, and a `refetch()` cancels a read in flight and sends a new one (TanStack 5.102.8's
 * `cancelRefetch`): from every screen that reads, a new day or a new order would be asked once per
 * screen. The minute is here too, for one home — TanStack would merge it anyway (each answer re-arms
 * every screen's interval, so they fire together; measured 2026-11-10 at the local gateway, one read
 * of today's orders a minute with three screens up, with the interval on one reader or on all three).
 */
export function useApartadosAlDia(kitchenId: string | null): LecturaDeApartados {
  return useLecturas(kitchenId, true);
}

function useLecturas(kitchenId: string | null, alDia: boolean): LecturaDeApartados {
  const aqui = useAqui(kitchenId);
  const client = useQueryClient();
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const ahora = useAhora(APARTADOS_CADA_MS);
  const dia = diaTexto(ahora);
  const enabled = ready && userId !== null && kitchenId !== null;
  const listings = useListings(kitchenId);
  const hoy = useQuery({
    queryKey: apartadosKey(userId, kitchenId, 'hoy'),
    queryFn: () => {
      const leido = client.getQueryState(apartadosKey(userId, kitchenId, 'antes'))?.dataUpdatedAt ?? 0;
      return myReservations(kitchenId as string, desdeDeHoy(leido > 0 ? new Date(leido) : null, new Date()));
    },
    enabled,
    refetchInterval: alDia ? (query) => (vivo(listings.data, query.state.data, new Date()) ? APARTADOS_CADA_MS : false) : undefined,
  });
  const antes = useQuery({
    queryKey: apartadosKey(userId, kitchenId, 'antes'),
    queryFn: () => {
      const now = new Date();
      return myReservations(kitchenId as string, desdeDia(now), diaTexto(now));
    },
    enabled,
    staleTime: HISTORIAL_FRESCO_MS,
  });
  const vecinos = useQuery({
    queryKey: apartadosKey(userId, kitchenId, 'vecinos'),
    queryFn: () => reservationNeighbours(kitchenId as string),
    enabled,
    staleTime: HISTORIAL_FRESCO_MS,
  });

  const { refetch: refetchHoy } = hoy;
  const { refetch: refetchAntes } = antes;
  const { refetch: refetchVecinos } = vecinos;

  // ⚠️ A LIST READ ON ANOTHER DAY IS ASKED AGAIN — when the day turns with the app open, and on a launch the
  // morning after (the review of `10.5b-iv-b`: a launch at 00:10 found the history fresh for 30 minutes and
  // never asked it, and yesterday was in neither list). Until the history is read, today's reaches back to
  // its day (`desdeDeHoy`). A read that fails leaves its moment as it was, so nothing loops.
  const leidoHoy = hoy.dataUpdatedAt;
  const leidoAntes = antes.dataUpdatedAt;
  useEffect(() => {
    if (!alDia) return;
    if (leidoAntes > 0 && diaTexto(new Date(leidoAntes)) !== dia) void refetchAntes();
    if (leidoHoy > 0 && diaTexto(new Date(leidoHoy)) !== dia) void refetchHoy();
  }, [alDia, dia, leidoHoy, leidoAntes, refetchHoy, refetchAntes]);

  // ⚠️ TODAY'S ORDERS CHANGED (one more, one cancelled, one handed over, a window over): who reserved each, again.
  const firma = hoy.data === undefined ? null : firmaDeHoy(hoy.data, ahora);
  const firmaVista = useRef<string | null>(null);
  useEffect(() => {
    if (!alDia || firma === null) return;
    const antesVista = firmaVista.current;
    firmaVista.current = firma;
    if (antesVista !== null && antesVista !== firma) void refetchVecinos();
  }, [alDia, firma, refetchVecinos]);

  const cola = useCola();
  const senal = useSenal();
  const porEnviar = useMemo(() => deLaCocina(cola, userId, kitchenId), [cola, userId, kitchenId]);
  const data = useMemo(() => {
    if (hoy.data === undefined || antes.data === undefined || vecinos.data === undefined) return undefined;
    const todas = reservasConCola(unir(antes.data, hoy.data), porEnviar);
    return { reservas: deEstaSucursal(todas, aqui, (r) => r.lugar), todas, vecinos: vecinosConCola(vecinos.data, porEnviar, todas) };
  }, [hoy.data, antes.data, vecinos.data, porEnviar, aqui]);
  const refetch = useCallback(
    () => Promise.all([refetchHoy(), refetchAntes(), refetchVecinos()]),
    [refetchHoy, refetchAntes, refetchVecinos],
  );
  const rechazoDeOrden = useCallback(
    (reservaId: string) => rechazoDe(cola, userId, reservaId, new Date())?.falla ?? null,
    [cola, userId],
  );
  return {
    data,
    isError: hoy.isError || antes.isError || vecinos.isError,
    isFetching: hoy.isFetching || antes.isFetching || vecinos.isFetching,
    isRefetching: hoy.isRefetching || antes.isRefetching,
    refetch,
    leidoEn: hoy.dataUpdatedAt > 0 ? new Date(hoy.dataUpdatedAt) : null,
    sinSenal: senal === false,
    porEnviar,
    rechazoDe: rechazoDeOrden,
  };
}

/**
 * *Ya cobré y lo entregué*, *Ya la serví* — and *Sí pasó* (`hand_over_reservation`). ⚠️ `10.5b-iv-b`:
 * QUEUED, NEVER AWAITED (`@/api/cola`) — written to the phone with the moment she tapped, drawn at once
 * as handed over, and sent now or when the signal returns. A refusal comes back on the order
 * (`rechazoDe`), never as a wait at the counter.
 */
export function useEntregar(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const cajaDeAqui = useCajaDeAqui(kitchenId);
  const entregar = useCallback(
    (id: string) => {
      if (userId === null || kitchenId === null) return;
      const caja = cajaDeAqui();
      encolarEnvio({ tipo: 'entrega', usuario: userId, cocina: kitchenId, reserva: id, en: new Date(), ...(caja === undefined ? null : { caja }) });
    },
    [userId, kitchenId, cajaDeAqui],
  );
  return { entregar };
}

/**
 * Card 145: *Ya está listo* on one order. ⚠️ READ ONCE while Wera has it off, and each minute while it is on and one waits
 * (`sigue`): another phone of the kitchen marks too. ⚠️ NEVER QUEUED: told late, it would call who reserved to a plate gone cold.
 */
export function useListo(kitchenId: string | null, id: string, sigue: boolean) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const queries = useQueryClient();
  const key = listosKey(userId, kitchenId);
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => reservationsReady(kitchenId as string),
    enabled: ready && sigue && userId !== null && kitchenId !== null,
    refetchInterval: (query) => (sigue && query.state.data?.seOfrece === true ? APARTADOS_CADA_MS : false),
  });
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (listo: boolean) => markReservationReady({ p_id: id, p_ready: listo }),
    onMutate: () => queries.cancelQueries({ queryKey: key }),
    onSuccess: (listo) => queries.setQueryData<Listos>(key, (antes) => conListo(antes, id, listo)),
  });
  /** How it stands now, or why it was not marked. */
  const marcar = useCallback(
    async (listo: boolean): Promise<{ readonly listo: Listo | null } | { readonly falla: Falla }> => {
      try {
        return { listo: await mutateAsync(listo) };
      } catch (e) {
        return { falla: fallaDe(e) };
      }
    },
    [mutateAsync],
  );
  return { seOfrece: data?.seOfrece === true, listo: data?.listos.find((l) => l.id === id) ?? null, marcar, ocupado: isPending };
}

/** A thumb as she gives it: up or down with her labels, or *No se presentó* on a plate that *se liberó*. */
export type PulgarNuevo = { readonly arriba: boolean; readonly etiquetas: readonly string[] } | 'noSePresento';

/**
 * The fonda's thumb (`rate_neighbour`). ⚠️ `10.5b-iv-b`: QUEUED, as the handover — and after it: the
 * queue never sends a thumb ahead of its order's handover, and a second thumb before the first went
 * replaces it, keeping its moment (`@/api/cola`'s `encolar`).
 */
export function useCalificarVecino(kitchenId: string | null) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const calificar = useCallback(
    (id: string, pulgar: PulgarNuevo) => {
      if (userId === null || kitchenId === null) return;
      const base = { tipo: 'pulgar' as const, usuario: userId, cocina: kitchenId, reserva: id, en: new Date() };
      encolarEnvio(
        pulgar === 'noSePresento'
          ? { ...base, arriba: false, etiquetas: [NO_SE_PRESENTO] }
          : { ...base, arriba: pulgar.arriba, etiquetas: pulgar.etiquetas },
      );
    },
    [userId, kitchenId],
  );
  return { calificar };
}

// ----------------------------------------------------------------------------
// `10.9b-ii` — her role, who works at her kitchen, *Quitar a …*, *Salir de esta cocina*
// ----------------------------------------------------------------------------

/**
 * Her role at the open kitchen (`my_role`) — `undefined` until read, `null` once she is no active
 * member. ⚠️ KEPT ON THE PHONE (`@/api/persist`), so a helper's *Hoy* opened with no signal never
 * draws the owner's parts, nor an owner's loses hers. Read again as her kitchens are: on every
 * return to the front, a minute on.
 */
export function useSuRol(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Rol | null>({
    queryKey: rolKey(userId, kitchenId),
    queryFn: () => myRole(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/**
 * ⚠️ A HELPER REMOVED OR GONE IS READ AS NO KITCHEN: when the database answers that she is no
 * longer at this kitchen (`null`), her kitchens are read again — the walls leave it out — and the
 * guard sends her where a kitchen is made. ONE READER, in the tabs' layout (always mounted), so
 * one re-read: from every screen it would go out once per screen and cancel the one before.
 */
export function useSiYaNoEstaAqui(kitchenId: string | null): void {
  const rol = useSuRol(kitchenId).data;
  const queries = useQueryClient();
  useEffect(() => {
    if (kitchenId !== null && rol === null) void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
  }, [kitchenId, rol, queries]);
}

/**
 * *Quién trabaja aquí* — the open kitchen's active memberships, read on the OWNER's phone alone
 * (`rol`): a helper's phone never asks for her colleagues. Not kept on the phone.
 */
export function useEquipo(kitchenId: string | null, rol: Rol | null | undefined) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: equipoKey(userId, kitchenId),
    queryFn: () => kitchenTeam(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && esDuena(rol),
  });
}

/**
 * *Quitar a …* — the owner ends a helper's membership; her phone loses the kitchen on its next
 * read. Answers `null`, or the sentence to show. ⚠️ DRAWN GONE ONLY ONCE IT LANDED: a refusal must
 * not show her gone. `deshacer` puts her back (*Deshacer*, 8 seconds), answering the same way.
 * Either way the list is read again.
 */
export function useQuitar(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const selfId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (input: { userId: string; activo: boolean }) =>
      setMemberActive({ kitchenId: kitchenId as string, userId: input.userId }, input.activo),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: EQUIPO_KEY });
    },
  });

  async function cambiar(userId: string, activo: boolean): Promise<string | null> {
    if (kitchenId === null) return null;
    try {
      await mutation.mutateAsync({ userId, activo });
    } catch (thrown) {
      return quitarErrorMessage(thrown);
    }
    if (!activo) queries.setQueryData<MemberRow[]>(equipoKey(selfId, kitchenId), (rows) => sinPersona(rows, userId));
    return null;
  }

  return {
    quitar: (userId: string) => cambiar(userId, false),
    deshacer: (userId: string) => cambiar(userId, true),
    busy: mutation.isPending,
  };
}

// ----------------------------------------------------------------------------
// The counter's computers (`0139`, card wera-mx/pendientes#52)
// ----------------------------------------------------------------------------

const NINGUNA_COMPUTADORA: readonly ComputadoraRow[] = [];

/** Her kitchen's open computers, for whoever runs it; `alDia` while their rows are on screen. A read that failed is none: the list of people still says them. */
export function useComputadoras(kitchenId: string | null, rol: Rol | null | undefined, alDia = false): readonly ComputadoraRow[] {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const { data } = useQuery({
    queryKey: [...COMPUTADORAS_KEY, userId ?? '', kitchenId ?? ''],
    queryFn: () => countersOf(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && abreComputadoras(rol),
    refetchInterval: alDia ? COMPUTADORAS_CADA_MS : false,
  });
  return data ?? NINGUNA_COMPUTADORA;
}

/** Opens or closes one. Both answer the sentence to show, or `null` when it is done. */
export function usePuertaDeComputadora() {
  const queries = useQueryClient();
  const leer = () => {
    void queries.invalidateQueries({ queryKey: COMPUTADORAS_KEY });
    void queries.invalidateQueries({ queryKey: EQUIPO_KEY });
  };
  const abre = useMutation({ mutationFn: (una: { lugar: string; escrito: string }) => openCounter(una.lugar, una.escrito) });
  const cierra = useMutation({ mutationFn: closeCounter });

  async function abrir(lugar: string, escrito: string): Promise<string | null> {
    try {
      if (!(await abre.mutateAsync({ lugar, escrito }))) return noAbreMessage(null);
      leer();
      return null;
    } catch (thrown) {
      return noAbreMessage(thrown);
    }
  }

  async function cerrar(id: string): Promise<string | null> {
    try {
      await cierra.mutateAsync(id);
      leer();
      return null;
    } catch (thrown) {
      return apiErrorMessage(thrown);
    }
  }

  return { abrir, cerrar, busy: abre.isPending || cierra.isPending };
}

/** Whether a device may be opened at all: asked signed out, on the way in. ⚠️ Not read, or off, its door is not drawn. */
export function useSeAbrenAparatos(): boolean {
  const { data } = useQuery({ queryKey: ['cocina', 'se-abren-aparatos'], queryFn: devicesOffered, staleTime: Infinity });
  return data === true;
}

/**
 * How this computer stands, asked every few seconds while its number waits and every minute while
 * it is open. ⚠️ OPENED OR CLOSED, HER KITCHENS ARE READ AGAIN: the guard moves it by what they
 * answer. `estado` is `null` for a person's own session, and until the first answer.
 */
export function useMiMostrador(): { readonly estado: EstadoMostrador | null; readonly falla: string | null } {
  const { session, ready } = useAuth();
  const queries = useQueryClient();
  const id = session?.user.is_anonymous === true ? session.user.id : null;
  const { data, error } = useQuery({
    queryKey: [...MI_MOSTRADOR_KEY, id ?? ''],
    queryFn: async () => {
      const ahora = await myCounter();
      return ahora.estado === 'ninguna' ? askCounterNumber() : ahora;
    },
    enabled: ready && id !== null,
    refetchInterval: (query) => (query.state.data?.estado === 'abierta' ? ABIERTA_MS : ESPERA_MS),
    // ⚠️ The number is waited for on another screen: a window behind another still asks.
    refetchIntervalInBackground: true,
    staleTime: 0,
  });
  const estado = data?.estado ?? null;
  const antes = useRef(estado);
  useEffect(() => {
    if (antes.current !== estado && (estado === 'abierta' || estado === 'cerrada')) {
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
    }
    antes.current = estado;
  }, [estado, queries]);
  return id === null ? { estado: null, falla: null } : { estado: data ?? null, falla: error === null ? null : apiErrorMessage(error) };
}

/**
 * Card 150: the people of her kitchen, with an account or without, and whether Wera offers the team
 * yet. ⚠️ `undefined` is *not read*: nobody is told the team is off, or that she works alone, by a
 * read that failed.
 */
export function usePersonas(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Equipo>({
    queryKey: personasKey(userId, kitchenId),
    queryFn: () => kitchenPeople(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/** What happened to a save: done; or her data went and her PIN did not; or nothing did. */
export type PersonaGuardada =
  | { readonly kind: 'guardada'; readonly miembro: Miembro }
  | { readonly kind: 'sinPin'; readonly miembro: Miembro; readonly problema: string }
  | { readonly kind: 'fallo'; readonly problema: string };

/**
 * Adding, changing and removing a person. ⚠️ HER DATA AND HER PIN ARE TWO CALLS: the second failing
 * is said as such, and pressing again sends both, which is the same person (her id is the app's).
 */
export function useGuardarPersona(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = personasKey(session?.user.id ?? null, kitchenId);
  const releer = () => void queries.invalidateQueries({ queryKey: PERSONAS_KEY });
  const poner = (miembro: Miembro) => queries.setQueryData<Equipo>(key, (equipo) => conMiembro(equipo, miembro));
  const guardado = useMutation({
    mutationFn: async ({ persona, pin, antes }: { persona: Record<string, unknown> | null; pin: string; antes: Miembro | null }): Promise<PersonaGuardada> => {
      const id = kitchenId as string;
      let miembro = antes;
      if (persona !== null) {
        miembro = await savePerson(id, persona);
        poner(miembro);
      }
      if (miembro === null) throw new Error('nothing to save');
      if (pin === '') return { kind: 'guardada', miembro };
      try {
        miembro = await setPersonPin(id, miembro.id, pin);
      } catch (thrown) {
        if (persona === null) throw thrown;
        return { kind: 'sinPin', miembro, problema: personaErrorMessage(thrown) };
      }
      poner(miembro);
      return { kind: 'guardada', miembro };
    },
    onSettled: releer,
  });
  const quitado = useMutation({
    mutationFn: async (m: Miembro) => {
      if (!m.conCuenta) await removePerson(kitchenId as string, m.id);
      else if (m.cuentaId !== null) await setMemberActive({ kitchenId: kitchenId as string, userId: m.cuentaId }, false);
      else throw new Error('not hers to remove');
    },
    onSuccess: (_nada, m) => queries.setQueryData<Equipo>(key, (equipo) => sinMiembro(equipo, m.id)),
    onSettled: () => {
      releer();
      void queries.invalidateQueries({ queryKey: EQUIPO_KEY });
    },
  });
  return {
    async guardar(persona: Record<string, unknown> | null, pin: string, antes: Miembro | null): Promise<PersonaGuardada> {
      try {
        return await guardado.mutateAsync({ persona, pin, antes });
      } catch (thrown) {
        return { kind: 'fallo', problema: personaErrorMessage(thrown) };
      }
    },
    async quitar(m: Miembro): Promise<string | null> {
      try {
        await quitado.mutateAsync(m);
        return null;
      } catch (thrown) {
        return m.conCuenta ? quitarErrorMessage(thrown) : personaErrorMessage(thrown);
      }
    },
    busy: guardado.isPending || quitado.isPending,
  };
}

/** Card 196: her tables, and whether Wera offers them. ⚠️ `undefined` is *not read*, never a place with none. */
export function useMesas(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Mesas>({
    queryKey: mesasKey(userId, kitchenId),
    queryFn: () => kitchenTables(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/** The orders taken on this phone, or cancelled on it, and not sent: the database does not say so at any table yet. */
export function useSinEnviar(kitchenId: string | null): EnEspera {
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  return useMemo(() => {
    const suyos = pedidosEnCola(deLaCocina(cola, userId, kitchenId));
    return { tomas: new Set(suyos.flatMap((e) => (e.tipo === 'toma' ? [e.nuevo.id] : []))), cancelas: new Set(suyos.flatMap((e) => (e.tipo === 'cancela' ? [e.pedido] : []))) };
  }, [cola, userId, kitchenId]);
}

/** Card 197: her tables and who is at them, with what waits on this phone laid over the read, and one tap more. */
export function useSala(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const aqui = useAqui(kitchenId);
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const cola = useCola();
  const suyas = veLosPedidos(usePoderes(kitchenId));
  const lectura = useQuery<Mesas>({
    queryKey: mesasKey(userId, kitchenId),
    queryFn: () => kitchenTables(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa && suyas,
    refetchInterval: APARTADOS_CADA_MS,
  });
  const { data } = lectura;
  const porEnviar = useMemo(() => mesasEnCola(deLaCocina(cola, userId, kitchenId)), [cola, userId, kitchenId]);
  const mesas = useMemo(() => {
    if (data === undefined || !suyas) return undefined;
    const todas = mesasConCola(data, porEnviar);
    return aqui === null ? todas : { ...todas, planos: deEstaSucursal(todas.planos, aqui, (p) => p.lugarId), sentadas: todas.sentadas === undefined ? undefined : deEstaSucursal(todas.sentadas, aqui, (x) => x.lugarId) };
  }, [data, suyas, porEnviar, aqui]);
  const hacer = useCallback(
    (paso: PasoDeMesa) => {
      if (userId === null || kitchenId === null) return;
      encolarEnvio({ tipo: 'mesa', usuario: userId, cocina: kitchenId, reserva: reservaDePaso(paso), en: new Date(), paso });
    },
    [userId, kitchenId],
  );
  return { ...lectura, data: mesas, porEnviar, rechazo: rechazoDeMesas(cola, userId, kitchenId, new Date()), hacer };
}

/** Her plan, saved whole: `cambio` is somebody else's, come back instead of being written over. */
export function useGuardarPlano(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = mesasKey(session?.user.id ?? null, kitchenId);
  const poner = (plano: Plano) => queries.setQueryData<Mesas>(key, (mesas) => conPlano(mesas, plano));
  const envio = useMutation({
    mutationFn: (plano: Plano) => saveTables(kitchenId as string, plano),
    onSuccess: ({ guardado, plano }) => {
      if (guardado) poner(plano);
    },
  });
  return {
    async guardar(plano: Plano, antes: Plano): Promise<{ kind: 'guardado' } | { kind: 'cambio'; plano: Plano } | { kind: 'fallo'; problema: string }> {
      try {
        const r = await envio.mutateAsync(plano);
        return r.guardado ? { kind: 'guardado' } : { kind: 'cambio', plano: r.plano };
      } catch (thrown) {
        return { kind: 'fallo', problema: planoErrorMessage(thrown, antes) };
      }
    },
    poner,
    busy: envio.isPending,
  };
}

/** What the owner lets her manager do, and changing one: drawn once it landed. */
export function useReglas(kitchenId: string | null, hace: boolean) {
  const queries = useQueryClient();
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const key = reglasKey(userId, kitchenId);
  const lectura = useQuery<Reglas>({
    queryKey: key,
    queryFn: () => managerRules(kitchenId as string),
    enabled: hace && ready && userId !== null && kitchenId !== null,
  });
  const cambio = useMutation({
    mutationFn: ({ regla, puede }: { regla: Regla; puede: boolean }) => setManagerRule(kitchenId as string, regla, puede),
    onSuccess: (reglas) => queries.setQueryData<Reglas>(key, reglas),
  });
  return {
    reglas: lectura.data,
    fallo: lectura.isError,
    leyendo: lectura.isFetching,
    otraVez: () => void lectura.refetch(),
    cambiar: (regla: Regla, puede: boolean) => cambio.mutate({ regla, puede }),
    busy: cambio.isPending,
    problema: cambio.isError ? personaErrorMessage(cambio.error) : null,
  };
}

/** Card 153: what is the owner's here, and what she lets her manager do. ⚠️ The owner's phone asks nothing more. */
export function useLleva(kitchenId: string | null): Lleva | undefined {
  const rol = useSuRol(kitchenId).data;
  const { reglas, fallo } = useReglas(kitchenId, rol === 'manager');
  return llevaDe(rol, reglas, fallo);
}

/**
 * Card 153: what the post of who signs may do; `undefined` while unread. ⚠️ Kept on the phone: a till works
 * with no signal. The owner on her own phone may do everything, and asks nothing.
 */
export function usePoderes(kitchenId: string | null): Poderes | undefined {
  const { session, ready } = useAuth();
  const queries = useQueryClient();
  // Card 151: on the kitchen's own device, of whoever is inside.
  const dentro = useTurno(kitchenId);
  const turno = dentro?.id ?? null;
  const userId = session?.user.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const duena = rol === 'owner' && turno === null;
  const { data } = useQuery<Poderes>({
    queryKey: poderesKey(userId, kitchenId, turno),
    queryFn: () => leerPoderes(queries, userId, kitchenId as string, dentro),
    // With no signal a turn just opened has none read yet.
    placeholderData: () =>
      dentro === null
        ? undefined
        : mientrasSeLeen(queries.getQueryData<Poderes>(poderesDePersonaKey(userId, kitchenId, dentro.persona)), queries.getQueryData<Poderes>(poderesKey(userId, kitchenId, null))),
    enabled: ready && userId !== null && kitchenId !== null && rol !== undefined && rol !== null && !duena,
  });
  return duena ? TODO_SI : data;
}

/** What was read of somebody about to go in with her PIN, kept before she is inside (`@/lib/turno`'s `entrarConPin`). */
export function useGuardarPoderes(): (turno: Turno, poderes: Poderes) => void {
  const queries = useQueryClient();
  return useCallback(
    (turno, poderes) => {
      queries.setQueryData(poderesKey(turno.usuario, turno.cocina, turno.id), poderes);
      queries.setQueryData(poderesDePersonaKey(turno.usuario, turno.cocina, turno.persona), poderes);
    },
    [queries],
  );
}

/** `my_powers`, and what it said of whoever is inside the kitchen's own device kept by person too. */
async function leerPoderes(queries: QueryClient, userId: string | null, kitchenId: string, dentro: Turno | null): Promise<Poderes> {
  const suyos = await myPowers(kitchenId);
  if (dentro !== null) queries.setQueryData(poderesDePersonaKey(userId, kitchenId, dentro.persona), suyos);
  return suyos;
}

/**
 * Her role and her post, asked again: what is kept may be from before the owner changed them. ⚠️ IT ANSWERS WHAT IT READ, and asks by itself:
 * the queries of the screen that asks may not be listening yet, just opened, so telling them to read again told nobody (seen on Android).
 */
export function useReleerPuesto(kitchenId: string | null): () => Promise<{ readonly rol: Rol | null; readonly poderes: Poderes | undefined }> {
  const { session } = useAuth();
  const queries = useQueryClient();
  const userId = session?.user.id ?? null;
  const dentro = useTurno(kitchenId);
  return useCallback(async () => {
    if (kitchenId === null) throw new Error('no kitchen');
    const deNuevo = { staleTime: 0, retry: false } as const;
    const rol = await queries.fetchQuery<Rol | null>({ queryKey: rolKey(userId, kitchenId), queryFn: () => myRole(kitchenId), ...deNuevo });
    if (rol === null) return { rol, poderes: undefined };
    if (rol === 'owner' && dentro === null) return { rol, poderes: TODO_SI };
    const poderes = await queries.fetchQuery<Poderes>({ queryKey: poderesKey(userId, kitchenId, dentro?.id ?? null), queryFn: () => leerPoderes(queries, userId, kitchenId, dentro), ...deNuevo });
    return { rol, poderes };
  }, [queries, userId, kitchenId, dentro]);
}

/** What only whoever runs the kitchen reads, and is read each time. */
const SOLO_SUYO: readonly (readonly string[])[] = [['cocina', 'ventas'], ['cocina', 'detalle-de-ventas'], ['cocina', 'hoja-de-caja'], ['cocina', 'juntar-cajas'], HISTORIAL_KEY, COMISIONES_KEY, RECETAS_KEY, ANOTADO_KEY, COMPRAS_KEY, MERMA_KEY, COSTOS_KEY];

/** Card 151: another person at the kitchen's own device, or nobody: ⚠️ what the last one could see is not the next one's to find. */
export function useRelevo(cocina: string | null, turno: string | null): void {
  const queries = useQueryClient();
  const antes = useRef(turno);
  useEffect(() => {
    if (cocina === null || antes.current === turno) return;
    antes.current = turno;
    queries.setQueriesData<Cajas>({ queryKey: CAJA_KEY }, (cajas) => (cajas === undefined ? undefined : sinLoQueDebe(cajas)));
    for (const queryKey of SOLO_SUYO) void queries.resetQueries({ queryKey });
    for (const queryKey of [CAJA_KEY, INSUMOS_KEY]) void queries.invalidateQueries({ queryKey });
  }, [queries, cocina, turno]);
}

/** Card 153: one permission with a PIN. Answers what the database said, or the sentence of what failed. */
export function useAutorizar(kitchenId: string | null) {
  const envio = useMutation({
    mutationFn: ({ permiso, personaId, pin }: { permiso: Permiso; personaId: string; pin: string }) => allowOnce(kitchenId as string, permiso, personaId, pin),
  });
  const { mutateAsync, isPending } = envio;
  const autorizar = async (permiso: Permiso, personaId: string, pin: string): Promise<RespuestaDePermiso | string> => {
    try {
      return await mutateAsync({ permiso, personaId, pin });
    } catch (thrown) {
      return permisoErrorMessage(thrown);
    }
  };
  return { autorizar, busy: isPending };
}

/**
 * *Salir de esta cocina* (`leave_kitchen`) — a helper ends her own membership. Answers `null`, or
 * the sentence to show. ⚠️ ON SUCCESS THE KITCHEN LEAVES HER LIST AT ONCE (`setQueryData`, as
 * *Eliminar esta cocina* does), so the guard sends her where a kitchen is made without waiting for
 * the re-read. ⚠️ ON A REFUSAL HER KITCHENS ARE READ AGAIN TOO: an owner removed her meanwhile
 * (`42501`), and the guard moves her if the kitchen is gone.
 */
export function useSalirDeLaCocina(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({ mutationFn: (id: string) => leaveKitchen(id) });

  async function salir(): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(kitchenId);
    } catch (thrown) {
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
      return salirErrorMessage(thrown);
    }
    queries.setQueryData<Kitchen[]>(kitchensKey(userId), (kitchens) => kitchens?.filter((kitchen) => kitchen.id !== kitchenId));
    void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
    void queries.invalidateQueries({ queryKey: OWNERS_KEY });
    return null;
  }

  return { salir, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// `10.9b-iii` — a helper's code: *Invitar a alguien*, *Unirme a …*, joining
// ----------------------------------------------------------------------------

/**
 * *Invitar a alguien* — the owner asks for a code, each time her sheet opens (`invite_helper`): a
 * code for ONE person, so a second helper gets a second code, and an earlier one keeps its 24 hours.
 * Online only: a code is the database's, and nothing is queued. `problema` is the sentence to show.
 */
export function useInvitar(kitchenId: string | null) {
  const mutation = useMutation({ mutationFn: (id: string) => inviteHelper(id) });
  const { mutate, reset } = mutation;
  const pedir = useCallback(() => {
    if (kitchenId !== null) mutate(kitchenId);
  }, [kitchenId, mutate]);
  return {
    pedir,
    olvidar: reset,
    invitacion: mutation.data ?? null,
    problema: mutation.isError ? apiErrorMessage(mutation.error) : null,
    busy: mutation.isPending,
  };
}

/**
 * The kitchen a code she typed would join (`kitchen_of_code`), asked once the code is whole
 * (`codigo` not `null`). ⚠️ THE DATABASE'S REFUSAL IS ITS LAST WORD on that code — `TD005`, `TD003`,
 * `22023` are never retried; a dead link is, as every read is. Not kept on the phone.
 */
export function useCocinaDelCodigo(codigo: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: codigoKey(userId, codigo),
    queryFn: () => kitchenOfCode(codigo as string),
    enabled: ready && userId !== null && codigo !== null,
    retry: (failures, error) => failures < 2 && !esRechazoDelCodigo(error),
  });
}

/**
 * *Unirme a Fonda Doña Mari* — joining with the code (`redeem_invite`): her helper's membership, at
 * once. Answers `null`, or the sentence to show. ⚠️ ON SUCCESS THE KITCHEN GOES INTO HER LIST AT
 * ONCE, so the guard takes her to *Hoy* without waiting for the re-read (`useMakeKitchen`'s rule);
 * ⚠️ ON SETTLED, NOT ONLY ON SUCCESS, HER KITCHENS ARE READ AGAIN: a reply lost after she joined
 * fails here while she is in — the re-read finds the kitchen and the guard moves her, and a second
 * tap would be her own code, which answers the same (`redeem_invite` is idempotent for her).
 */
export function useUnirme() {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (codigo: string) => joinWithCode(codigo),
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: KITCHENS_KEY });
      void queries.invalidateQueries({ queryKey: ROL_KEY });
    },
  });

  async function unirme(codigo: string): Promise<string | null> {
    if (mutation.isPending) return null;
    try {
      const unida = await mutation.mutateAsync(codigo);
      queries.setQueryData<Kitchen[]>(kitchensKey(userId), (kitchens) => [
        ...(kitchens ?? []).filter((kitchen) => kitchen.id !== unida.kitchenId),
        { id: unida.kitchenId, displayName: unida.nombre, giroPrincipal: null },
      ]);
      return null;
    } catch (thrown) {
      return codigoErrorMessage(thrown);
    }
  }

  return { unirme, busy: mutation.isPending };
}

// ----------------------------------------------------------------------------
// `10.9d-ii` — *Te siguen N*
// ----------------------------------------------------------------------------

/**
 * ⚠️ `10.9d-ii`: HOW MANY NEIGHBOURS FOLLOW HER KITCHEN (`kitchen_followers`, `0084`; G22) — on the
 * day's card on *Hoy* and before *Eliminar esta cocina*. Any member reads it, her helpers too. Keyed on
 * the login and the kitchen; ⚠️ NOT on the phone's disk (`@/api/persist`'s list is unchanged): with no
 * signal the card simply leaves the line out, and a count read days ago is never shown as today's.
 * ⚠️ `10.9h-ii`: also under *Avisar a quienes te siguen* on *Nueva promoción* — asked there only while it is offered
 * (`activa`).
 */
export function useSeguidores(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: seguidoresKey(userId, kitchenId),
    queryFn: () => kitchenFollowers(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
}

// ----------------------------------------------------------------------------
// `10.9f` — her numbers (`0086`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ *TUS NÚMEROS* (`kitchen_numbers`, `0086`; G24–G27) — its screen and its tile on *Hoy*. THE OWNER'S: asked
 * only on her phone (`activa`: she is the owner, she uses them and this build carries them), never a helper's.
 * Keyed on the login and the kitchen; ⚠️ NOT on the phone's disk (`@/api/persist`'s list is unchanged): a count
 * read on another day is not today's. With no signal the read PAUSES (online mode) — the tile and the screen read
 * `fetchStatus === 'paused'` as a read that could not be made and say so.
 */
export function useNumeros(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: numerosKey(userId, kitchenId),
    queryFn: () => kitchenNumbers(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
}

// ----------------------------------------------------------------------------
// `10.9g-ii` — promotions (`0087`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ HER KITCHEN'S PROMOTIONS (`kitchen_promotions`, `0087`) — *Promociones*, its tile on *Hoy* and *¿Es parte de una
 * promoción?* in *Publicar*. Any member (a helper publishes). ⚠️ ASKED ONLY WHILE SHE USES THEM (`activa`:
 * `@/lib/promociones`' `seLeen`) — with her choice off none runs, so there is nothing to ask. Keyed on the login and
 * the kitchen; not on the phone's disk. With no signal the read PAUSES (online mode): the tile and the screen say they
 * could not read them (`fetchStatus === 'paused'`), as her numbers' do.
 */
export function usePromociones(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: promocionesKey(userId, kitchenId),
    queryFn: () => kitchenPromotions(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
}

/**
 * ⚠️ `10.9h-ii`: WHETHER *NUEVA PROMOCIÓN* OFFERS *AVISAR A QUIENES TE SIGUEN* (`promotion_alert_offered`, `0094`) — the
 * kind `promocion_cocina` on, dark until his product analyst rules. Asked only on the form (`activa`: she is the owner).
 * Keyed on the login and the kitchen; ⚠️ NOT on the phone's disk: an answer read on another day is not today's, and a
 * read that failed or waits offers nothing (`data !== true`) — the form never draws a switch the database would not honour.
 */
export function useAvisoOfrecido(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: avisoOfrecidoKey(userId, kitchenId),
    queryFn: () => promotionAlertOffered(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
  });
}

/** What a press of *Publicar promoción* answers: her list as the database left it, or the sentence to show. */
export type Creada = { readonly row: PromotionsRow; readonly problema: null } | { readonly row: null; readonly problema: string };

/**
 * *Publicar promoción* (`create_promotion`) — the owner's. ⚠️ ITS PHOTO GOES UP FIRST, under the path made when it
 * was taken, so a retry sends the same one; a failed upload makes nothing. ⚠️ A RETRY UNDER THE SAME ID IS THE SAME
 * PROMOTION (the form keeps the id while nothing changes). ⚠️ NOT DRAWN BEFORE IT LANDS: her list is the database's
 * answer, and her choices are read again (making one turns them `on`).
 */
export function useCrearPromocion(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: async (input: { args: CreateArgs; fotos: readonly FotoNueva[] }) => {
      await uploadPictures(input.fotos);
      return createPromotion(input.args);
    },
    onSuccess: (row) => {
      queries.setQueryData<PromotionsRow>(promocionesKey(userId, kitchenId), row);
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PROMOCIONES_KEY });
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
  });

  async function crear(args: CreateArgs, fotos: readonly FotoNueva[]): Promise<Creada> {
    if (kitchenId === null) return { row: null, problema: apiErrorMessage(null) };
    try {
      return { row: await mutation.mutateAsync({ args, fotos }), problema: null };
    } catch (thrown) {
      return { row: null, problema: promocionErrorMessage(thrown) };
    }
  }

  return { crear, busy: mutation.isPending };
}

/** *Terminarla hoy* (`end_promotion`) — the owner's, at once. Her list is the database's answer. */
export function useTerminarPromocion(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (id: string) => endPromotion(promotionArgs(kitchenId as string, id)),
    onSuccess: (row) => {
      queries.setQueryData<PromotionsRow>(promocionesKey(userId, kitchenId), row);
    },
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: PROMOCIONES_KEY });
    },
  });

  async function terminar(id: string): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(id);
      return null;
    } catch (thrown) {
      return promocionErrorMessage(thrown);
    }
  }

  return { terminar, busy: mutation.isPending };
}

/**
 * *Deshacer* after *Publicar promoción* (`undo_promotion`, within two minutes; `TD032` after). ⚠️ THE KITCHEN, THE
 * ID AND ITS PHOTO TRAVEL WITH THE CALL and nothing here belongs to a screen: the toast lives at the root
 * (`@/lib/NotaProvider`) and outlives the form that made it — so a plain call, its answer written into her list.
 * ⚠️ `10.9i-ii`: ONCE THE PROMOTION IS GONE FROM HER LIST, ITS PHOTO IS DELETED (`deletePictures`) — nothing names it
 * any more; not waited on.
 */
export function useDeshacerPromocion(): (kitchenId: string, id: string, foto: string | null) => Promise<string | null> {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return useCallback(
    async (kitchenId: string, id: string, foto: string | null): Promise<string | null> => {
      try {
        const row = await undoPromotion(promotionArgs(kitchenId, id));
        queries.setQueryData<PromotionsRow>(promocionesKey(userId, kitchenId), row);
        if (foto !== null && !row.promotions.some((p) => p.id === id)) void deletePictures([foto]);
        return null;
      } catch (thrown) {
        return promocionErrorMessage(thrown);
      } finally {
        void queries.invalidateQueries({ queryKey: PROMOCIONES_KEY });
      }
    },
    [queries, userId],
  );
}

/**
 * ⚠️ `10.9h-ii`: *AVISAR A QUIENES TE SIGUEN* (`alert_promotion`, `0094`) — the owner's, once; a retry is the same alert.
 * A plain call with the kitchen and the id, never a screen's mutation: it is made after *Deshacer*'s eight seconds
 * (`@/lib/avisoDePromocion`), when the form is long gone. Nothing cached changes — the database never says how many.
 */
export function useAnunciarPromocion(): (kitchenId: string, id: string) => Promise<unknown> {
  return useCallback((kitchenId: string, id: string) => alertPromotion(promotionArgs(kitchenId, id)), []);
}

// ----------------------------------------------------------------------------
// `10.9e-ii` — the loyalty card in Wera Cocina (`0085`)
// ----------------------------------------------------------------------------

/** How often *Sellar* reads its lines while it is up: a neighbour scanning her code shows within seconds. */
export const SELLAR_CADA_MS = 5_000;

/**
 * ⚠️ HER KITCHEN'S CARD (`kitchen_card`) — the card's screen, *Hoy*'s tile, *Sellar*'s lines, and the
 * warning before *Eliminar esta cocina*. Any member. ⚠️ KEPT ON THE PHONE (`@/api/persist`): with no
 * signal *Hoy* still draws the tile, which is the door to *Sellar*, whose code works with none.
 * ⚠️ ASKED ONLY WHILE WERA OFFERS THE CARD (`activa`): before its switch is on there is nothing to read.
 * *Sellar* reads it every five seconds while up (`vivo`); every other screen when it mounts.
 */
/** How often her kitchen's sealing secrets are read again: a new one is made only when someone stops working there. */
const LLAVES_DE_SELLO_CADA_MS = 30 * 60_000;

/**
 * ⚠️ `10.9j-ii-b`: HER KITCHEN'S SEALING SECRETS (`kitchen_seal_keys`, `0088`; J2) — what checks a neighbour's
 * ticket on this phone with no signal. Read with her kitchen's first read (the tabs' layout mounts it), again
 * every half hour and when the app comes back, and KEPT ON THE PHONE (`@/api/persist`'s list) until *Cerrar
 * sesión*. ⚠️ A version past its day is never used (`revisarSello`), whatever the copy says.
 */
export function useLlavesDeSello(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: selloKey(userId, kitchenId),
    queryFn: () => kitchenSealKeys(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
    staleTime: LLAVES_DE_SELLO_CADA_MS,
    refetchInterval: LLAVES_DE_SELLO_CADA_MS,
  });
}

export function useTarjeta(kitchenId: string | null, { activa = true, vivo = false }: { activa?: boolean; vivo?: boolean } = {}) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery({
    queryKey: tarjetaKey(userId, kitchenId),
    queryFn: () => kitchenCard(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    refetchInterval: vivo ? SELLAR_CADA_MS : false,
  });
}

/** What *Activar* and *Guardar cambios* send: her card's terms, all of them (`10.9o`: how many a day — 0, no limit — and from which stamp). */
interface Terminos {
  readonly premio: string;
  readonly sellos: number;
  readonly dias: DiasSinVenir;
  readonly alDia: number;
  readonly desdePrimero: boolean;
  readonly condicion: string | null;
}

const terminosDe = (kitchenId: string, t: Terminos) =>
  termsArgs(kitchenId, t.premio.trim(), t.sellos, t.dias, t.condicion, t.alDia, t.desdePrimero);

/**
 * *Activar* and *Guardar* on the setup (`set_card_terms`) — the owner's. ⚠️ NOT DRAWN BEFORE IT LANDS:
 * the terms are what her neighbours start on, so the button waits and the database's answer is drawn.
 * It also turns her choice of the card on, so her choices are read again.
 */
export function useGuardarTerminos(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: (t: Terminos) => setCardTerms(terminosDe(kitchenId as string, t)),
    onSuccess: (card) => {
      queries.setQueryData<KitchenCardRow>(tarjetaKey(userId, kitchenId), card);
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
  });

  async function guardar(t: Terminos): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync(t);
      return null;
    } catch (thrown) {
      return tarjetaErrorMessage(thrown, 'terminos');
    }
  }

  return { guardar, busy: mutation.isPending };
}

/** *Cerrar la tarjeta* (`close_card`) — the owner's; her choice turns off, so her choices are read again. */
export function useCerrarTarjeta(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const mutation = useMutation({
    mutationFn: () => closeCard(kitchenId as string),
    onSuccess: (card) => {
      queries.setQueryData<KitchenCardRow>(tarjetaKey(userId, kitchenId), card);
      void queries.invalidateQueries({ queryKey: SERVICIOS_KEY });
    },
  });

  async function cerrar(): Promise<string | null> {
    if (kitchenId === null || mutation.isPending) return null;
    try {
      await mutation.mutateAsync();
      return null;
    } catch (thrown) {
      return tarjetaErrorMessage(thrown, 'terminos');
    }
  }

  return { cerrar, busy: mutation.isPending };
}

/** What *Sellar* knows of this phone's key. */
export type EstadoDeLlave =
  | { readonly tipo: 'lista'; readonly llave: Llave }
  | { readonly tipo: 'preparando' }
  | { readonly tipo: 'sinSenal' }
  | { readonly tipo: 'fallo'; readonly problema: string };

/**
 * ⚠️ THIS PHONE'S *SELLAR* KEY (`@/lib/llave`): read from the phone; ASKED ONCE (`register_kitchen_key`)
 * when there is none and there is signal — never on each open, which would drop her other phones'
 * codes. With no signal and no key, *Sellar* says so and scanning her customer still works.
 * ⚠️ A KEY THE DATABASE NO LONGER HOLDS — she was removed and invited again, or a fourth phone dropped it —
 * shows a code that fits nothing: `renovar` asks for a new one, on her tap (*Pedir un código nuevo*).
 * ⚠️ ONE "STILL HERE" FOR THE SCREEN, NOT ONE PER RUN (the review of `10.9e-ii`): a signal that came back while
 * the first ask was out re-ran the effect, and that run's answer was dropped — the key kept, never shown.
 */
export function useLlaveSellar(kitchenId: string | null): { estado: EstadoDeLlave; reintentar: () => void; renovar: () => void; renovando: boolean } {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const senal = useSenal();
  const [llave, setLlave] = useState<Llave | null>(() =>
    userId === null || kitchenId === null ? null : leerLlave(deviceStore(), userId, kitchenId),
  );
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
      if (userId === null || kitchenId === null || pidiendo.current) return;
      pidiendo.current = true;
      setProblema(null);
      if (nueva) setRenovando(true);
      void registerKitchenKey(kitchenId)
        .then((row) => {
          const guardada = guardarLlave(deviceStore(), userId, kitchenId, row);
          if (aqui.current) setLlave(guardada);
        })
        .catch((thrown: unknown) => {
          if (aqui.current) setProblema(fallaDe(thrown) === 'sinSenal' ? 'sinSenal' : tarjetaErrorMessage(thrown));
        })
        .finally(() => {
          pidiendo.current = false;
          if (aqui.current) setRenovando(false);
        });
    },
    [userId, kitchenId],
  );

  useEffect(() => {
    if (userId === null || kitchenId === null) return;
    const kept = leerLlave(deviceStore(), userId, kitchenId);
    if (kept !== null) {
      setLlave(kept);
      return;
    }
    if (senal === false) return;
    pedir(false);
  }, [userId, kitchenId, senal, intento, pedir]);

  const estado: EstadoDeLlave =
    llave !== null
      ? { tipo: 'lista', llave }
      : problema === 'sinSenal' || (problema === null && senal === false)
        ? { tipo: 'sinSenal' }
        : problema !== null
          ? { tipo: 'fallo', problema }
          : { tipo: 'preparando' };
  return { estado, reintentar: () => setIntento((n) => n + 1), renovar: () => pedir(true), renovando };
}

/** What a scan's call came back with: her card, or — with no signal — kept on the phone (or already), or a sentence. */
export type Respuesta =
  | { readonly tipo: 'tarjeta'; readonly card: CardRow }
  | { readonly tipo: 'enCola' }
  | { readonly tipo: 'yaEnCola' }
  | { readonly tipo: 'sinSenal' }
  | { readonly tipo: 'ocupado' }
  | { readonly tipo: 'problema'; readonly problema: string };

/**
 * ⚠️ A SCAN OF HER CODE — whose it is (`card_of_code`), *Dar sello* (`give_stamp`), *Entregar premio*
 * (`give_reward`) — each checked at the scan's moment: by the database's clock within a minute of it, by the
 * scan's own moment after (`momentoDeLaLlamada`), so a stamp given a minute after the camera read her code
 * still fits it and a phone whose clock is off does not miss. ⚠️ WITH SIGNAL THE SCREEN WAITS FOR THE ANSWER: what it says is what the kitchen
 * tells her at the counter (*ganó*, *ya tiene su sello de hoy*). ⚠️ WITH NONE — the signal said so, or
 * the call failed for want of it — a stamp or a reward goes to her queue (`@/api/cola`) and is sent with
 * that moment when the signal returns; who she is cannot be read then. Her card's counts are read again
 * after every answer. One call at a time.
 */
export function useEscaneo(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const senal = useSenal();
  const [busy, setBusy] = useState(false);
  const enCurso = useRef(false);

  const cola = useCola();
  async function llamar(enviar: () => Promise<CardRow>, encolar: { id: string; hacer: () => void } | null): Promise<Respuesta> {
    if (kitchenId === null || userId === null || enCurso.current) return { tipo: 'ocupado' };
    const sinSenal = (): Respuesta => {
      if (encolar === null) return { tipo: 'sinSenal' };
      // ⚠️ The same scan already on this phone: it goes once — and a reward is NOT handed over again.
      if (cola.envios.some((e) => e.usuario === userId && e.reserva === encolar.id)) return { tipo: 'yaEnCola' };
      encolar.hacer();
      return { tipo: 'enCola' };
    };
    if (senal === false) return sinSenal();
    enCurso.current = true;
    setBusy(true);
    try {
      const card = await enviar();
      void queries.invalidateQueries({ queryKey: TARJETA_KEY });
      // ⚠️ `10.9f`: a stamp is a visit in her numbers.
      void queries.invalidateQueries({ queryKey: NUMEROS_KEY });
      return { tipo: 'tarjeta', card };
    } catch (thrown) {
      if (fallaDe(thrown) === 'sinSenal') return sinSenal();
      return { tipo: 'problema', problema: tarjetaErrorMessage(thrown) };
    } finally {
      enCurso.current = false;
      setBusy(false);
    }
  }

  const base = (e: Escaneo) => ({ usuario: userId as string, cocina: kitchenId as string, reserva: escaneoId(e), en: e.en });

  /**
   * ⚠️ `10.9o` (the owner's ruling of 2026-12-12): ONE SCAN, ONE STAMP, with the scan's own id (`0107`) — a tap again after a
   * failure is the same scan, so a stamp whose answer never arrived is not given twice. `varios`: the card takes several a
   * day, so the same code scanned again is another stamp, and with no signal another send (`escaneoId`).
   */
  async function darSello(e: Escaneo, varios: boolean): Promise<Respuesta> {
    const id = escaneoId(e, varios);
    // ⚠️ This scan's stamp is already on this phone: it goes from the queue, once — signal back or not.
    if (cola.envios.some((envio) => envio.usuario === userId && envio.reserva === id)) return { tipo: 'yaEnCola' };
    return llamar(() => giveStamp(stampArgs(kitchenId as string, e.code, e.key, momentoDeLaLlamada(e, new Date()), e.id)), {
      id,
      hacer: () => encolarEnvio({ tipo: 'sello', ...base(e), reserva: id, codigo: e.code, llave: e.key, dada: e.id }),
    });
  }

  return {
    busy,
    /** Whose code it is, and her card here — with no signal, nothing to read. */
    buscar: (e: Escaneo) => llamar(() => cardOfCode(codeArgs(kitchenId as string, e.code, e.key)), null),
    darSello,
    darPremio: (e: Escaneo, premio: string) =>
      llamar(() => giveReward(rewardArgs(kitchenId as string, e.code, premio, e.key, momentoDeLaLlamada(e, new Date()))), {
        id: escaneoId({ ...e, premio }),
        hacer: () => encolarEnvio({ tipo: 'premio', ...base({ ...e, premio }), codigo: e.code, llave: e.key, premio }),
      }),
  };
}

/**
 * ⚠️ `10.9e-ii`: HER LOGO AS A DATA URI, for the counter poster — `expo-print`'s WebView sends no token, so
 * the picture is fetched here with hers (Storage's private door, `photoRequest`) and written into the
 * HTML. `null` when she has none, or it could not be read: the poster then wears her initials. Not kept.
 */
export function useLogoDelCartel(kitchenId: string | null, logo: string | null) {
  const { session, ready } = useAuth();
  const token = session?.access_token ?? null;
  return useQuery({
    queryKey: ['cocina', 'logo-del-cartel', kitchenId ?? '', logo ?? ''],
    enabled: ready && token !== null && kitchenId !== null,
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      if (logo === null || token === null || kitchenId === null || !isPicturePath(logo, kitchenId)) return null;
      try {
        const request = photoRequest(logo, 'grande', token);
        const answer = await fetch(request.uri, { headers: request.headers });
        if (!answer.ok) return null;
        const blob = await answer.blob();
        return await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          // Her pictures are JPEGs (`@/api/fotos`); a blob with no type reads as octet-stream, which a WebView will not draw.
          reader.onloadend = () =>
            resolve(typeof reader.result === 'string' ? reader.result.replace(/^data:application\/octet-stream;/, 'data:image/jpeg;') : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      } catch {
        return null;
      }
    },
  });
}

// ----------------------------------------------------------------------------
// `10.5b-v-ii` — her phone's messages from the server (`0092`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ THE KINDS OF MESSAGE AND HER SWITCH FOR EACH (`my_notification_kinds`, `0092`): what the phone makes its
 * channels from (`@/lib/useAvisosDelTelefono`) and *Mi cocina* draws its switches from. Keyed on the login — her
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

/** Her switch for one kind (`set_notification_switch`): the answer is her kinds as now held. */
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

// ----------------------------------------------------------------------------
// `10.5c-iii` — her answer to *Novedades de Wera Cocina* (`0093`)
// ----------------------------------------------------------------------------

/**
 * ⚠️ HER ANSWERS TO *NOVEDADES* (`my_consent`, `0093`): whether the sheet is still to ask after a handover, and
 * *Dijiste que sí el …* in *Mi cocina*. Keyed on the login. ⚠️ NOT on the phone's disk (`@/api/persist` keeps her
 * kitchen's counter, not her answers).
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
 * ⚠️ HER YES OR NO TO *NOVEDADES* ON THE SHEET'S WORDS (`set_my_consent`, `0093`). The answer is written into her
 * answers at once, and her kinds are read again — a promotion kind's switch is her answer. `false` when it was not
 * kept: no signal, or words the analyst has not approved (22023 — only his test accounts are shown the sheet before then).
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

/** Card 210: what is to be made, with what was marked here laid over the read, and one mark more. */
export function useComandas(kitchenId: string | null, { activa = true }: { activa?: boolean } = {}) {
  const aqui = useAqui(kitchenId);
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const cola = useCola();
  const lectura = useQuery<Comandas>({
    queryKey: comandasKey(userId, kitchenId),
    queryFn: () => kitchenTickets(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null && activa,
    refetchInterval: APARTADOS_CADA_MS,
  });
  const { data } = lectura;
  const porEnviar = useMemo(() => comandasEnCola(deLaCocina(cola, userId, kitchenId)), [cola, userId, kitchenId]);
  const comandas = useMemo(() => {
    if (data === undefined) return undefined;
    const todas = comandasConCola(data, porEnviar);
    return aqui === null ? todas : { ...todas, comandas: deEstaSucursal(todas.comandas, aqui, (c) => c.lugar) };
  }, [data, porEnviar, aqui]);
  const marcar = useCallback(
    (marca: Marca) => {
      if (userId === null || kitchenId === null || marca.lineas.length === 0) return;
      encolarEnvio({ tipo: 'comanda', usuario: userId, cocina: kitchenId, reserva: `${marca.pedido}:${newId()}`, en: new Date(), marca });
    },
    [userId, kitchenId],
  );
  return { ...lectura, data: comandas, porEnviar, marcar };
}

/** Card 213: what she charges to deliver, and whether Wera offers it. ⚠️ `undefined` is *not read*, never *she has not said*. */
export function useDomicilio(kitchenId: string | null) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  return useQuery<Domicilios>({
    queryKey: domicilioKey(userId, kitchenId),
    queryFn: () => kitchenDelivery(kitchenId as string),
    enabled: ready && userId !== null && kitchenId !== null,
  });
}

/** Saved whole. ⚠️ Somebody else changed it meanwhile: nothing is written, and theirs comes back. */
export function useGuardarDomicilio(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = domicilioKey(session?.user.id ?? null, kitchenId);
  const poner = (d: Domicilio) => queries.setQueryData<Domicilios>(key, (todos) => conDomicilio(todos, d));
  const envio = useMutation({
    mutationFn: (d: Domicilio) => saveDelivery(kitchenId as string, d),
    onSuccess: ({ guardado, domicilio }) => {
      if (guardado) poner(domicilio);
    },
  });
  return {
    busy: envio.isPending,
    poner,
    async guardar(d: Domicilio): Promise<{ kind: 'guardado' } | { kind: 'cambio'; domicilio: Domicilio } | { kind: 'fallo'; problema: string }> {
      try {
        const r = await envio.mutateAsync(d);
        return r.guardado ? { kind: 'guardado' } : { kind: 'cambio', domicilio: r.domicilio };
      } catch (thrown) {
        return { kind: 'fallo', problema: domicilioErrorMessage(thrown) };
      }
    },
  };
}

/** Her stations, saved whole. */
export function useGuardarEstaciones(kitchenId: string | null) {
  const queries = useQueryClient();
  const { session } = useAuth();
  const key = comandasKey(session?.user.id ?? null, kitchenId);
  const envio = useMutation({
    mutationFn: (estaciones: readonly Estacion[]) => saveStations(kitchenId as string, estaciones),
    onSuccess: (estaciones) => {
      queries.setQueryData<Comandas>(key, (c) => (c === undefined ? undefined : { ...c, estaciones }));
      void queries.invalidateQueries({ queryKey: key });
    },
  });
  return {
    busy: envio.isPending,
    guardar: async (estaciones: readonly Estacion[]): Promise<string | null> => {
      try {
        await envio.mutateAsync(estaciones);
        return null;
      } catch (thrown) {
        return estacionesErrorMessage(thrown);
      }
    },
  };
}
