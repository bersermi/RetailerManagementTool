// ============================================================================
// WHAT A COMPUTER KEEPS UNTIL IT IS SENT — one small IndexedDB, a row per write. Imported
// only by the computer's halves (`X.web.ts`); a phone keeps its queue in SQLite.
//
// ⚠️⚠️ WHY NOT `localStorage`: measured 2026-12-25, a browser killed after a write there lost
// it at 0, 0.5, 2 and 4 seconds (8 of 8); IndexedDB kept it from the moment the write was
// confirmed (20 of 20). `strict` asks for the disk and not the system's cache. ⚠️ A real
// power cut has not been tried.
//
// ⚠️ EVERY WRITE RESOLVES WHEN THE TRANSACTION IS COMPLETE and rejects when it is not — no
// room, a private window — so a screen can wait to say *registrada* until it is true.
// ============================================================================

const BASE = 'wera';

export interface Fila {
  readonly id: string;
}

let abierta: Promise<IDBDatabase> | null = null;

function abrir(cajones: readonly string[]): Promise<IDBDatabase> {
  abierta ??= new Promise((listo, falla) => {
    const pide = globalThis.indexedDB.open(BASE, 1);
    pide.onupgradeneeded = () => {
      for (const cajon of cajones) pide.result.createObjectStore(cajon, { keyPath: 'id' });
    };
    pide.onsuccess = () => listo(pide.result);
    pide.onerror = () => falla(pide.error);
  });
  return abierta;
}

export interface Gaveta {
  readonly leer: (cajon: string) => Promise<readonly Fila[]>;
  readonly poner: (cajon: string, fila: Fila) => Promise<void>;
  /** ⚠️ A row another window already sent and removed is not brought back. */
  readonly cambiar: (cajon: string, id: string, cambio: object) => Promise<void>;
  readonly quitar: (cajon: string, id: string) => Promise<void>;
}

export function gaveta(cajones: readonly string[]): Gaveta {
  const escribir = async (cajon: string, hacer: (en: IDBObjectStore) => void) => {
    const base = await abrir(cajones);
    await new Promise<void>((listo, falla) => {
      const paso = base.transaction(cajon, 'readwrite', { durability: 'strict' });
      paso.oncomplete = () => listo();
      paso.onabort = () => falla(paso.error);
      hacer(paso.objectStore(cajon));
    });
  };
  return {
    leer: async (cajon) => {
      const base = await abrir(cajones);
      return new Promise((listo, falla) => {
        const pide = base.transaction(cajon, 'readonly').objectStore(cajon).getAll();
        pide.onsuccess = () => listo(pide.result as Fila[]);
        pide.onerror = () => falla(pide.error);
      });
    },
    poner: (cajon, fila) => escribir(cajon, (en) => void en.put(fila)),
    cambiar: (cajon, id, cambio) =>
      escribir(cajon, (en) => {
        const pide = en.get(id);
        pide.onsuccess = () => {
          if (pide.result !== undefined) en.put({ ...(pide.result as Fila), ...cambio });
        };
      }),
    quitar: (cajon, id) => escribir(cajon, (en) => void en.delete(id)),
  };
}
