import { EN_NAVEGADOR } from '@/lib/navegador';
import { deQuienEs } from '@/lib/persona';
import { deviceStore, readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// WHAT SHE LEFT HALF DONE: the order she was making (`@/lib/carro`), the till she was counting (`@/ui/PasosDeCaja`). A phone
// closes an app it does not see; what was written is there when she opens it again. `test/aMedias.test.ts` pins it.
//
// ⚠️ IT GOES THE MOMENT IT IS SENT OR DISCARDED, before anything is drawn, or it would be sold or counted twice.
// ⚠️ AND BY ITSELF IN HALF A DAY: tomorrow its prices and its bills are others.
// ⚠️ IN A BROWSER IT IS THE TAB'S ALONE: two windows are two people selling, and neither has the other's order.
// ⚠️ ON THE KITCHEN'S OWN DEVICE EACH PERSON HAS HER OWN (`@/lib/persona`): what one leaves half done, its amounts with it, the next one
// neither sees nor sends as hers, and she finds it when she comes back.
// ⚠️ One key, so *Cerrar sesión* takes it all (`forgetCache`): an order may carry its customer's name. What *Deshacer* would take
// back on *Menú* (`@/lib/cambiosDeMenu`) is this computer's, not the tab's: the same key in the device's store, forgotten with it.
// ============================================================================

export const A_MEDIAS = 'cocina.a-medias';
const DURA_MS = 12 * 3_600_000;

export const almacenAMedias = (): DeviceStore | undefined => (EN_NAVEGADOR ? (globalThis as { sessionStorage?: DeviceStore }).sessionStorage : deviceStore());

interface AMedias {
  readonly en: number;
  readonly que: unknown;
}

function leidas(store: DeviceStore | undefined, ahora: Date): Record<string, AMedias> {
  try {
    const todo: unknown = JSON.parse(readKey(store, A_MEDIAS) ?? '{}');
    if (typeof todo !== 'object' || todo === null) return {};
    return Object.fromEntries(
      Object.entries(todo as Record<string, Partial<AMedias> | null>).flatMap(([cual, x]) => {
        const hace = typeof x?.en === 'number' ? ahora.getTime() - x.en : Number.NaN;
        return Math.abs(hace) < DURA_MS ? [[cual, { en: ahora.getTime() - hace, que: x?.que }]] : [];
      }),
    );
  } catch {
    return {};
  }
}

const deElla = (cual: string): string => (deQuienEs() === '' ? cual : `${deQuienEs()}|${cual}`);

/** What was left of that one, and when it was last touched. */
export function leerAMedias(cual: string, ahora: Date, store = almacenAMedias()): { readonly que: unknown; readonly en: Date } | null {
  const suya = leidas(store, ahora)[deElla(cual)];
  return suya === undefined ? null : { que: suya.que, en: new Date(suya.en) };
}

/** `null`: sent or discarded. */
export function guardarAMedias(cual: string, que: unknown, ahora: Date, store = almacenAMedias()): void {
  const suya = deElla(cual);
  const { [suya]: antes, ...otras } = leidas(store, ahora);
  if (que === null && antes === undefined) return;
  const todas = que === null ? otras : { ...otras, [suya]: { en: ahora.getTime(), que } };
  if (Object.keys(todas).length === 0) removeKey(store, A_MEDIAS);
  else writeKey(store, A_MEDIAS, JSON.stringify(todas));
}

export const olvidarAMedias = (store = almacenAMedias()): void => removeKey(store, A_MEDIAS);
