// ============================================================================
// THE QUEUE OF HER HANDOVERS AND THUMBS — AND, SINCE `10.9e-ii`, THE CARD'S SCANS THAT HAD NO
// SIGNAL — BOUND TO THE PHONE. Plan task `10.5b-iv-b`.
// Everything with a right answer is `@/api/cola` (pinned by `test/cola.test.ts`);
// what is left here is the store, a copy of it in memory for the screens, the two
// calls, and the wire to the signal (`@/lib/connectivityMonitor`).
//
// ⚠️ WRITTEN BEFORE THE SCREEN SAYS *ENTREGADO* (`encolarEnvio` is synchronous): a
// phone that dies a second after the tap still has the handover when it wakes.
// ⚠️ ONE DRAIN FOR THE APP (`drenaje`, made once): single-flight means anything only
// if there is one — two would send one handover twice.
// ⚠️ WHAT A LANDED SEND DOES TO THE CACHE is handed in by `@/lib/ColaProvider`, which
// holds the query client (`setAlLlegar`); until it is, a send does not go — the queue
// keeps it, and the order would otherwise come back *por entregar* until the re-read.
// ============================================================================

import { useSyncExternalStore } from 'react';

import { cancelOrder, cancelPurchase, cancelWaste, changeOrder, changeSitting, countTill, discountOrder, giveReward, giveStamp, handOverReservation, markLines, markSupply, moveTill, openSitting, openTill, payOrder, promoOnOrder, rateNeighbour, refundPayment, savePurchase, saveWaste, setDishOut, setOrderDelivery, setOrderState, takeOrder } from '@/api/calls';
import {
  autorizado,
  adoptar,
  crearDrenaje,
  encolar,
  escribirCola,
  leerCola,
  soltado,
  vistos,
  type Drenado,
  type Envio,
  type EstadoDeCola,
  type Nuevo,
  type Rechazo,
} from '@/api/cola';
import { almacenDeCola } from '@/lib/almacenDeCola';
import { queued } from '@/lib/connectivityMonitor';
import { readKey, writeKey } from '@/lib/store';
import { cerrarLosQueAcabaron, mudarTurnos, releerTurnos, turnoAhora, turnoDeEnvio } from '@/lib/turno';

let estado: EstadoDeCola | null = null;
const lectores = new Set<() => void>();

/** The queue as the phone holds it — read from the store once, then kept in step with every write. */
function actual(): EstadoDeCola {
  if (estado === null) estado = leerCola(almacenDeCola());
  return estado;
}

function escribir(siguiente: EstadoDeCola): void {
  estado = escribirCola(almacenDeCola(), siguiente, new Date());
  for (const lector of lectores) lector();
}

/** Read from where it is kept again: a computer reads it after the app has started (`@/lib/almacenDeCola.web`). */
export function releerCola(): void {
  estado = null;
  releerTurnos();
  for (const lector of lectores) lector();
}

function suscribir(lector: () => void): () => void {
  lectores.add(lector);
  return () => {
    lectores.delete(lector);
  };
}

/** The queue at this moment, for what is asked when she taps and draws nothing. */
export const colaAhora = actual;

/** What every screen draws from: the queue now, re-drawn on every change. */
export function useCola(): EstadoDeCola {
  return useSyncExternalStore(suscribir, actual, actual);
}

/** Queue a handover or a thumb — written to the phone before this returns — and send it if there is signal. */
export function encolarEnvio(nuevo: Nuevo): void {
  // Card 151: whoever is at the kitchen's own device did it, whoever is there when it goes.
  const turno = turnoAhora();
  escribir(encolar(actual(), turno === null || turno.cocina !== nuevo.cocina ? nuevo : { ...nuevo, turno: turno.id }));
  queued();
}

/** Card 153: whoever runs the kitchen allowed these: they go again, the same. */
export function mandarAutorizados(envios: readonly Envio[], visto?: number): void {
  escribir(envios.reduce((estado, e) => autorizado(estado, e, visto), actual()));
  queued();
}

/** Card 153: she would rather not do these after all. */
export function soltarEnvios(envios: readonly Envio[]): void {
  escribir(envios.reduce(soltado, actual()));
}

/** Card 226: she has read what was not kept. */
export function marcarVistos(cuales: readonly Rechazo[]): void {
  escribir(vistos(actual(), cuales));
}

// ----------------------------------------------------------------------------
// The counter's computer (`0139`): which logins were its openings, kept beside the queue
// ----------------------------------------------------------------------------

const APERTURAS_KEY = 'cocina.aperturas';

function aperturas(): readonly string[] {
  try {
    const guardadas: unknown = JSON.parse(readKey(almacenDeCola(), APERTURAS_KEY) ?? '[]');
    return Array.isArray(guardadas) ? guardadas.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** This opening of the counter's computer, at `cocina`: what earlier ones left unsent there is sent under it. */
export function adoptarCola(id: string, cocina: string): void {
  const antes = aperturas();
  const siguiente = adoptar(actual(), antes, id, cocina, mudarTurnos(actual().envios, id, cocina));
  if (siguiente !== null) escribir(siguiente);
  // An opening is remembered while it has something unsent, and the one open now always.
  const conAlgo = new Set(actual().envios.map((e) => e.usuario));
  const ahora = [...antes.filter((una) => una !== id && conAlgo.has(una)), id];
  if (ahora.join() !== antes.join()) writeKey(almacenDeCola(), APERTURAS_KEY, JSON.stringify(ahora));
}

/** How many records the counter's computer keeps unsent, whichever opening made them. */
export function useDelMostrador(): number {
  const { envios } = useCola();
  const suyas = aperturas();
  return envios.filter((e) => suyas.includes(e.usuario)).length;
}

let usuario: string | null = null;
let alLlegar: ((envio: Envio, respuesta: unknown) => Promise<void>) | null = null;

/** What a refused one does: it is read again first — set by `@/lib/ColaProvider` too. */
let alRechazar: ((envio: Envio) => Promise<void>) | null = null;
export function setAlRechazar(fn: ((envio: Envio) => Promise<void>) | null): void {
  alRechazar = fn;
}

/** The login signed in now — the only one whose sends go. Set by `@/lib/ColaProvider`. */
export function setUsuarioDeCola(id: string | null): void {
  usuario = id;
}

/** What a landed send does to the cache — set by `@/lib/ColaProvider` while it is mounted. */
export function setAlLlegar(fn: ((envio: Envio, respuesta: unknown) => Promise<void>) | null): void {
  alLlegar = fn;
}

let drenaje: { drenar(): Promise<Drenado> } | null = null;

/** The app's one drain, as the signal calls it. */
export async function drenarCola(): Promise<{ stop: Drenado['stop']; landed: number; refused: number; cortado: boolean }> {
  if (drenaje === null) {
    drenaje = crearDrenaje({
      leer: actual,
      escribir,
      usuario: () => (alLlegar === null ? null : usuario),
      esMostrador: () => usuario !== null && aperturas().includes(usuario),
      turno: turnoDeEnvio,
      enviar: (llamada) => {
        switch (llamada.tipo) {
          case 'entrega':
            return handOverReservation(llamada.args);
          case 'pulgar':
            return rateNeighbour(llamada.args);
          // ⚠️ `10.9e-ii`: a scan of her code the phone could not send, at its moment.
          case 'sello':
            return giveStamp(llamada.args);
          case 'premio':
            return giveReward(llamada.args);
          // Card 131: *Hoy ya no hay*, at the moment she tapped.
          case 'agotado':
            return setDishOut(llamada.args);
          // Card 197: her tables, each tap at its moment.
          case 'abreMesa':
            return openSitting(llamada.args);
          case 'cambiaMesa':
            return changeSitting(llamada.args);
          // Card 210: what the kitchen marked.
          case 'comanda':
            return markLines(llamada.args);
          // Card 137: how far along an order is, at the moment she tapped.
          case 'pedido':
            return setOrderState(llamada.args);
          case 'toma':
            return takeOrder(llamada.args);
          case 'cobro':
            return payOrder(llamada.args);
          case 'cancela':
            return cancelOrder(llamada.args);
          case 'cambia':
            return changeOrder(llamada.args);
          case 'descuenta':
            return discountOrder(llamada.args);
          case 'sinPromo':
            return promoOnOrder(llamada.args);
          case 'devuelve':
            return refundPayment(llamada.args);
          // Card 214: what an order is charged for delivering it.
          case 'domicilio':
            return setOrderDelivery(llamada.args);
          // Cards 156 and 157: her till, each at the moment she tapped.
          case 'abre':
            return openTill(llamada.args);
          case 'mueve':
            return moveTill(llamada.args);
          case 'cuenta':
            return countTill(llamada.args);
          // Card 185: what she bought.
          case 'compra':
            return savePurchase(llamada.args);
          // And what she threw away.
          case 'merma':
            return saveWaste(llamada.args);
          // And either, taken off while it waited here.
          case 'quitaCompra':
            return cancelPurchase(llamada.args);
          case 'quitaMerma':
            return cancelWaste(llamada.args);
          // Card 203: what there is of a supply.
          case 'insumo':
            return markSupply(llamada.args);
        }
      },
      llego: (envio, respuesta) => alLlegar?.(envio, respuesta),
      rechazado: async (envio) => alRechazar?.(envio),
      ahora: () => new Date(),
    });
  }
  const drenado = await drenaje.drenar();
  if (drenado.stop !== 'busy' && drenado.cortado !== true && usuario !== null) await cerrarLosQueAcabaron(() => actual().envios, usuario);
  return { stop: drenado.stop, landed: drenado.llegaron, refused: drenado.rechazados, cortado: drenado.cortado === true };
}
