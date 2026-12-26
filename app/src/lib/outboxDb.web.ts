// ============================================================================
// THE OUTBOX ON A COMPUTER. `outboxDb.ts` is the phone's, and its header holds the
// rules both keep: which rows are read, which are left alone, and that a second
// enqueue of one id does nothing. `expo-sqlite` does not open in a browser as it does
// on a phone, so the two tables are two lists under two keys of `localStorage`.
//
// ⚠️⚠️ THIS IS THE WEB'S HALF ONLY: a page that needs the internet, where a row waits
// here for the second its send takes. IT IS NOT A PLACE TO KEEP SALES THROUGH A POWER CUT.
// Measured 2026-12-25: Chrome killed after a write lost it at 0, 0.5, 2 and 4 seconds
// (8 of 8) and kept it at 7; IndexedDB kept it from the moment the write was confirmed
// (20 of 20). The installed version, which must keep what it sold through a cut, moves
// this queue there before any shop is told the address.
//
// ⚠️ A WRITE THAT DOES NOT FIT THROWS, as SQLite's would: the screen that called must
// not say a sale was recorded when nothing holds it.
// ============================================================================

import {
  DROPPABLE_STATE,
  isOutboxState,
  isWriteKind,
  isWritePayload,
  normalizeUuid,
  type OutboxState,
  type QueuedWrite,
} from '@/api/outbox';
import { isQueuedPrice, type PriceState, type QueuedPrice } from '@/api/shelfPrice';

type Fila = Readonly<Record<string, unknown>>;

/** The two lists, by the names their tables have on the phone. */
interface Cola {
  readonly notas: string;
  readonly precios: string;
}

const COLA: Cola = { notas: 'wera-outbox.queued_write', precios: 'wera-outbox.queued_price' };

export function outboxDb(): Cola {
  return COLA;
}

/** ⚠️ An unreadable list answers empty and is never written over by a read. */
function filas(llave: string): readonly Fila[] {
  const guardado = globalThis.localStorage.getItem(llave);
  if (guardado === null) return [];
  try {
    const leido: unknown = JSON.parse(guardado);
    return Array.isArray(leido) ? leido.filter((f): f is Fila => typeof f === 'object' && f !== null) : [];
  } catch {
    return [];
  }
}

function escribir(llave: string, siguientes: readonly unknown[]): void {
  globalThis.localStorage.setItem(llave, JSON.stringify(siguientes));
}

function agregar(llave: string, fila: { readonly id: string }): void {
  const antes = filas(llave);
  if (!antes.some((f) => f.id === fila.id)) escribir(llave, [...antes, fila]);
}

function cambiar(llave: string, id: string, cambio: Fila): void {
  escribir(llave, filas(llave).map((f) => (f.id === id ? { ...f, ...cambio } : f)));
}

function porEdad(a: { readonly queuedAt: string }, b: { readonly queuedAt: string }): number {
  return a.queuedAt < b.queuedAt ? -1 : a.queuedAt > b.queuedAt ? 1 : 0;
}

export function enqueue(db: Cola, write: QueuedWrite): void {
  agregar(db.notas, write);
}

export function readQueue(db: Cola): readonly QueuedWrite[] {
  const out: QueuedWrite[] = [];
  for (const f of filas(db.notas)) {
    const id = normalizeUuid(f.id as string);
    const workspaceId = typeof f.workspaceId === 'string' ? normalizeUuid(f.workspaceId) : null;
    if (id === null || workspaceId === null) continue;
    const { kind, state, payload, attempts, queuedAt } = f;
    if (typeof kind !== 'string' || !isWriteKind(kind)) continue;
    if (typeof state !== 'string' || !isOutboxState(state)) continue;
    if (!isWritePayload(payload) || typeof attempts !== 'number' || typeof queuedAt !== 'string') continue;
    out.push({ id, workspaceId, kind, payload, state, attempts, queuedAt });
  }
  return out.sort(porEdad);
}

export function settle(db: Cola, id: string, state: OutboxState, attempts: number): void {
  cambiar(db.notas, id, { state, attempts });
}

export function forget(db: Cola, id: string): void {
  escribir(db.notas, filas(db.notas).filter((f) => f.id !== id));
}

export function drop(db: Cola, id: string): boolean {
  const antes = filas(db.notas);
  const quedan = antes.filter((f) => f.id !== id || f.state !== DROPPABLE_STATE);
  if (quedan.length === antes.length) return false;
  escribir(db.notas, quedan);
  return true;
}

export function enqueuePrice(db: Cola, price: QueuedPrice): void {
  agregar(db.precios, price);
}

export function readPrices(db: Cola): readonly QueuedPrice[] {
  return filas(db.precios)
    .map((f) => f as unknown as QueuedPrice)
    .filter(isQueuedPrice)
    .sort(porEdad);
}

export function settlePrice(db: Cola, id: string, state: PriceState, attempts: number): void {
  cambiar(db.precios, id, { state, attempts });
}

export function forgetPrice(db: Cola, id: string): void {
  escribir(db.precios, filas(db.precios).filter((f) => f.id !== id));
}
