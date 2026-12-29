import { PAUSA_MS, TROZO, esperaDe } from '@/lib/escpos';
import type { Fallo, Impresion, Vinculadas } from '@/lib/impresora';
import type { Impresora } from '@/lib/miImpresora';

// ============================================================================
// THE BLUETOOTH PRINTER, FROM A BROWSER (Web Serial): Chrome and Edge on a computer since 117, Chrome on Android since 137.
// Safari and Firefox have none, and there `SE_IMPRIME` is false.
//
// ⚠️ THE BROWSER CHOOSES AND NEVER SAYS ITS NAME: its own window lists the paired ones, only on her tap, and the page is
// given a port with no name. So the page keeps ONE: choosing another forgets the one before, or it would not know which.
// ============================================================================

interface Puerto {
  readonly writable: WritableStream<Uint8Array> | null;
  open(como: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  forget(): Promise<void>;
}
interface Serial {
  getPorts(): Promise<Puerto[]>;
  requestPort(): Promise<Puerto>;
}

const serial = (globalThis.navigator as { serial?: Serial } | undefined)?.serial;

export const SE_IMPRIME: boolean = serial !== undefined;
export const ELIGE_EL_NAVEGADOR: boolean = true;

/** By Bluetooth it means nothing, and it is asked for all the same. */
const VELOCIDAD = 9600;
/** A printer that is off, or full because it has no paper, never answers. */
const CONTESTA_MS = 15_000;

export async function vinculadas(_pide: boolean): Promise<Vinculadas> {
  return { k: 'lista', impresoras: [] };
}

/** `null`: she closed the window. ⚠️ Nothing is awaited before it: a browser opens it only on her tap. */
export async function elegirEnNavegador(nombre: string): Promise<Impresora | null> {
  if (serial === undefined) return null;
  try {
    const nuevo = await serial.requestPort();
    for (const otro of await serial.getPorts()) if (otro !== nuevo) await otro.forget();
    return { id: 'navegador', nombre };
  } catch {
    return null;
  }
}

const pausa = (ms: number) => new Promise<void>((sigue) => setTimeout(sigue, ms));

function aTiempo<T>(hace: Promise<T>): Promise<T> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tarda = new Promise<never>((_, falla) => {
    reloj = setTimeout(() => falla(new Error('printer timeout')), CONTESTA_MS);
  });
  return Promise.race([hace, tarda]).finally(() => clearTimeout(reloj));
}

export async function mandar(_cual: Impresora, datos: Uint8Array): Promise<Impresion> {
  const [puerto] = (await serial?.getPorts()) ?? [];
  // She took the permission away in the browser, or it did not keep it.
  if (puerto === undefined) return 'permiso';
  let fallo: Fallo = 'noResponde';
  try {
    await aTiempo(puerto.open({ baudRate: VELOCIDAD }));
    const escribe = puerto.writable!.getWriter();
    fallo = 'cortada';
    try {
      for (let i = 0; i < datos.length; i += TROZO) {
        await aTiempo(escribe.write(datos.slice(i, i + TROZO)));
        await pausa(PAUSA_MS);
      }
      await pausa(esperaDe(datos.length));
    } catch (porque) {
      // What did not go out is dropped, or closing would wait for it for ever.
      void escribe.abort().catch(() => {});
      throw porque;
    } finally {
      escribe.releaseLock();
    }
    return 'mandada';
  } catch {
    return fallo;
  } finally {
    await aTiempo(puerto.close()).catch(() => {});
  }
}
