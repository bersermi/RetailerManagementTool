// ============================================================================
// THE OUTBOX ON A COMPUTER. `outboxDb.ts` is the phone's, and its header holds the rules both
// keep: which rows are read, which are left alone, and that a second enqueue of one id does
// nothing. `expo-sqlite` does not open in a browser as it does on a phone, so the rows live in
// memory and each write goes through to IndexedDB (`@/lib/gaveta`, which says why there).
//
// ⚠️⚠️ THE PHONE'S CALLS ANSWER AT ONCE AND THE DISK DOES NOT, so a screen here does not say
// *registrada* on the enqueue: it waits (`@/lib/guardado`).
//
// ⚠️⚠️ EVERY ROW KEEPS WHOSE IT IS. A counter's computer is shared: without it, what one
// person sold with no signal would be sent under the next one's name. A row is read, and so
// sent, only while its own person is signed in; the phone's queue has never needed it.
// ⚠️ The counter's computer (`0114`) is a new login each time it is opened, so what an earlier
// opening left goes to the next one OF THE SAME SHOP (`adoptar`), and never to a person or to
// another shop, whose queue it would hold up.
//
// ⚠️ NOTHING IS READ BEFORE `cargar` ANSWERED — `Marco.web.tsx` waits for it before it draws.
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
import { gaveta } from '@/lib/gaveta';

type Fila = { readonly id: string } & Readonly<Record<string, unknown>>;
type Cajon = 'notas' | 'precios';
type Cola = Record<Cajon, readonly Fila[]>;

const COLA: Cola = { notas: [], precios: [] };
const disco = gaveta(['notas', 'precios']);

let persona: string | null = null;
let mostrador = false;
let fallo = false;
const oyentes = new Set<() => void>();
const escrituras = new Map<string, Promise<void>>();

export function outboxDb(): Cola {
  return COLA;
}

/** Who is signed in: the one whose rows are read, and whose name a new one carries. */
export function setPersona(id: string | null, esMostrador = false): void {
  persona = id;
  mostrador = esMostrador;
}

/** The counter's computer, open again at `workspaceId`: what it left unsent there is sent under this opening. */
export function adoptar(workspaceId: string): void {
  if (!mostrador || persona === null) return;
  const dueno = persona;
  for (const cajon of ['notas', 'precios'] as const) {
    for (const f of COLA[cajon]) {
      if (f.mostrador === true && f.persona !== dueno && f.workspaceId === workspaceId) cambiar(cajon, f.id, { persona: dueno });
    }
  }
}

/** How many records the counter's computer keeps unsent, whichever opening made them. */
export function delMostrador(): number {
  return [...COLA.notas, ...COLA.precios].filter((f) => f.mostrador === true && f.state !== 'dead').length;
}

/** What an earlier visit left unsent, brought to memory. ⚠️ A browser that keeps nothing still opens. */
export async function cargar(): Promise<void> {
  try {
    COLA.notas = (await disco.leer('notas')) as readonly Fila[];
    COLA.precios = (await disco.leer('precios')) as readonly Fila[];
  } catch {
    fallar();
  }
}

/** Resolves once the row is on the disk; rejects if it could not be written. */
export function enDisco(id: string): Promise<void> {
  return escrituras.get(id) ?? Promise.resolve();
}

/** Did this computer fail to keep a row? No room, or a private window. */
export function noGuarda(): boolean {
  return fallo;
}

export function alFallar(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function fallar(): void {
  fallo = true;
  for (const oyente of oyentes) oyente();
}

/** How many rows of the person signed in wait to be sent — a refused one waits for her answer, not for the signal. */
export function porEnviar(): number {
  return [...mias('notas'), ...mias('precios')].filter((f) => f.state !== 'dead').length;
}

function mias(cajon: Cajon): readonly Fila[] {
  return COLA[cajon].filter((f) => f.persona === persona);
}

/** ⚠️ In order: a row's change never reaches the disk before the row. */
let turno: Promise<void> = Promise.resolve();
function llevar(escribir: () => Promise<void>): Promise<void> {
  const esta = turno.then(escribir);
  turno = esta.catch(fallar);
  return esta;
}

function agregar(cajon: Cajon, fila: { readonly id: string }): void {
  if (COLA[cajon].some((f) => f.id === fila.id)) return;
  const suya: Fila = mostrador ? { ...fila, persona, mostrador } : { ...fila, persona };
  COLA[cajon] = [...COLA[cajon], suya];
  const escrita = llevar(() => disco.poner(cajon, suya));
  escrituras.set(fila.id, escrita);
  escrita.catch(() => {});
}

function cambiar(cajon: Cajon, id: string, cambio: object): void {
  COLA[cajon] = COLA[cajon].map((f) => (f.id === id ? { ...f, ...cambio } : f));
  llevar(() => disco.cambiar(cajon, id, cambio)).catch(() => {});
}

function quitar(cajon: Cajon, id: string): void {
  COLA[cajon] = COLA[cajon].filter((f) => f.id !== id);
  escrituras.delete(id);
  llevar(() => disco.quitar(cajon, id)).catch(() => {});
}

function porEdad(a: { readonly queuedAt: string }, b: { readonly queuedAt: string }): number {
  return a.queuedAt < b.queuedAt ? -1 : a.queuedAt > b.queuedAt ? 1 : 0;
}

export function enqueue(_db: Cola, write: QueuedWrite): void {
  agregar('notas', write);
}

export function readQueue(_db: Cola): readonly QueuedWrite[] {
  const out: QueuedWrite[] = [];
  for (const f of mias('notas')) {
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

export function settle(_db: Cola, id: string, state: OutboxState, attempts: number): void {
  cambiar('notas', id, { state, attempts });
}

export function forget(_db: Cola, id: string): void {
  quitar('notas', id);
}

export function drop(db: Cola, id: string): boolean {
  if (!db.notas.some((f) => f.id === id && f.state === DROPPABLE_STATE)) return false;
  quitar('notas', id);
  return true;
}

export function enqueuePrice(_db: Cola, price: QueuedPrice): void {
  agregar('precios', price);
}

export function readPrices(_db: Cola): readonly QueuedPrice[] {
  return mias('precios')
    .map((f) => f as unknown as QueuedPrice)
    .filter(isQueuedPrice)
    .sort(porEdad);
}

export function settlePrice(_db: Cola, id: string, state: PriceState, attempts: number): void {
  cambiar('precios', id, { state, attempts });
}

export function forgetPrice(_db: Cola, id: string): void {
  quitar('precios', id);
}
