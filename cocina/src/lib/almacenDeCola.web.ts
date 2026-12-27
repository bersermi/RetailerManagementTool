// ============================================================================
// HER QUEUE ON A COMPUTER: the text `@/api/cola` writes whole, held in memory for its calls,
// which answer at once, and taken through to IndexedDB (`@/lib/gaveta`, which says why there).
//
// ⚠️⚠️ ONE WINDOW HOLDS IT. The queue is read once and written back whole, so a second window
// would erase what the first had not sent. The browser's own lock says whose turn it is; the
// next window waits, and reads the queue as the first one left it (`@/navigation/Marco.web`
// says so on the screen).
//
// ⚠️ NO ROOM IS NEVER SILENT: `writeKey` swallows a store that is full, and *Entregado* would
// stand over nothing kept. `noGuarda` is what the screen asks.
// ============================================================================

import { gaveta } from '@/lib/gaveta';
import type { DeviceStore } from '@/lib/store';

const CANDADO = 'wera-cocina-cola';
const CAJON = 'cola';
const disco = gaveta([CAJON]);

const memoria = new Map<string, string>();
const oyentes = new Set<() => void>();
let fallo = false;
let turno: Promise<void> = Promise.resolve();

function fallar(): void {
  fallo = true;
  for (const oyente of oyentes) oyente();
}

function llevar(escribir: () => Promise<void>): void {
  turno = turno.then(escribir).catch(fallar);
}

const ALMACEN: DeviceStore = {
  getItem: (id) => memoria.get(id) ?? null,
  setItem: (id, texto) => {
    memoria.set(id, texto);
    llevar(() => disco.poner(CAJON, { id, texto } as { readonly id: string }));
  },
  removeItem: (id) => {
    memoria.delete(id);
    llevar(() => disco.quitar(CAJON, id));
  },
};

export function almacenDeCola(): DeviceStore {
  return ALMACEN;
}

let tomada: Promise<void> | null = null;

/**
 * Resolves when this window holds the queue and has read it — at once, unless another one has it.
 * ⚠️ ASKED ONCE A PAGE: the frame mounts twice on a first visit, and a second request would wait
 * for ever for the lock this same page holds — *Wera Cocina ya está abierta*, with one window open.
 */
export function tomarCola(): Promise<void> {
  tomada ??= tomar();
  return tomada;
}

function tomar(): Promise<void> {
  return new Promise((listo) => {
    const leer = async () => {
      try {
        for (const fila of (await disco.leer(CAJON)) as readonly { id: string; texto: string }[]) memoria.set(fila.id, fila.texto);
      } catch {
        fallar();
      }
      listo();
    };
    const candados = globalThis.navigator.locks as LockManager | undefined;
    if (candados === undefined) return void leer();
    // Held until the window closes: the promise it is given never ends.
    void candados.request(CANDADO, () => leer().then(() => new Promise<void>(() => {})));
  });
}

/** Did this computer fail to keep what she did? */
export function noGuarda(): boolean {
  return fallo;
}

export function alFallar(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
