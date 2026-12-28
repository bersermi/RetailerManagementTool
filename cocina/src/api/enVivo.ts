// ============================================================================
// EVERY DEVICE AT ONCE. Card 172 of the board, on `0135`: the database says THAT something of the kitchen changed, on
// a private topic only its people hear, and each device reads again what it draws. Pure: `test/enVivo.test.ts` reads
// it, and `@/lib/enVivo` is the wire.
//
// ⚠️ NOTHING TRAVELS BUT THE KIND, so what a post sees is decided by the reads, never here.
// ⚠️ WHAT IS HEARD IS NEVER TRUSTED TO BE ALL: on joining, and joining again, everything is read once, because
// what changed while it was not listening was announced to nobody. The read of each minute stays as it was.
// ⚠️ TEN CHANGES IN A MOMENT ARE ONE READ (`JUNTA_MS`).
// ⚠️ IT ONLY LISTENS WHILE A SCREEN THAT DRAWS IT IS IN FRONT: a phone in a pocket keeps no line open.
// ============================================================================

import { APARTADOS_KEY } from '@/api/apartados';
import { CAJA_KEY } from '@/api/caja';
import { COMANDAS_KEY } from '@/api/comandas';
import { COMPRAS_KEY } from '@/api/compras';
import { COSTOS_KEY } from '@/api/costos';
import { DOMICILIO_KEY } from '@/api/domicilio';
import { INSUMOS_KEY } from '@/api/insumos';
import { MENU_KEY } from '@/api/menu';
import { MERMA_KEY } from '@/api/merma';
import { MESAS_KEY } from '@/api/mesas';
import { PEDIDOS_DE_UN_DIA_KEY, PEDIDOS_KEY } from '@/api/pedidos';
import { PLATILLOS_KEY } from '@/api/platillos';
import { RECETAS_KEY } from '@/api/recetas';

/** The one event of the topic. */
export const CAMBIO = 'cambio';
export const temaDeCocina = (kitchenId: string): string => `cocina:${kitchenId}`;

type Clave = readonly unknown[];
/** Each kind `0135` and `0137` announce, and what is read again for it. What a table owes is in its orders. */
export const SE_LEE = {
  // A sale takes supplies off too.
  pedidos: [PEDIDOS_KEY, PEDIDOS_DE_UN_DIA_KEY, MESAS_KEY, COMANDAS_KEY, INSUMOS_KEY],
  mesas: [MESAS_KEY, COMANDAS_KEY],
  caja: [CAJA_KEY],
  apartados: [APARTADOS_KEY],
  menu: [PLATILLOS_KEY, MENU_KEY, DOMICILIO_KEY],
  insumos: [INSUMOS_KEY, RECETAS_KEY, COMPRAS_KEY, MERMA_KEY, COSTOS_KEY],
} as const satisfies Record<string, readonly Clave[]>;

export const JUNTA_MS = 200;

/** What a message says to read again. A kind newer than this build is none of its screens'. */
export function clavesDe(payload: unknown): readonly Clave[] {
  const que = typeof payload === 'object' && payload !== null ? (payload as { que?: unknown }).que : undefined;
  return typeof que === 'string' && Object.hasOwn(SE_LEE, que) ? SE_LEE[que as keyof typeof SE_LEE] : [];
}

const TODAS: readonly Clave[] = Object.values(SE_LEE).flat();

export interface PuertosDeEscucha {
  /** Joins a topic: `entro` each time it is in, `oyo` for each message. Returns how to leave. */
  entrar(tema: string, entro: () => void, oyo: (payload: unknown) => void): () => void;
  leer(clave: Clave): void;
  luego(hacer: () => void, ms: number): () => void;
}

export interface Escucha {
  /** A screen that draws `kitchenId` is there; returns how it goes. */
  mirar(kitchenId: string): () => void;
  /** The app in front, and with signal. */
  puede(si: boolean): void;
}

/** ⚠️ ONE LINE, HOWEVER MANY SCREENS LOOK: it follows the kitchen looked at last, and closes with the last one gone. */
export function crearEscucha(puertos: PuertosDeEscucha): Escucha {
  const miran: { readonly kitchenId: string }[] = [];
  const pendientes = new Set<Clave>();
  let puede = false;
  let en: string | null = null;
  let salir: (() => void) | null = null;
  let soltar: (() => void) | null = null;

  function pedir(claves: readonly Clave[]) {
    for (const c of claves) pendientes.add(c);
    if (soltar !== null || pendientes.size === 0) return;
    soltar = puertos.luego(() => {
      soltar = null;
      const todas = [...pendientes];
      pendientes.clear();
      for (const c of todas) puertos.leer(c);
    }, JUNTA_MS);
  }

  function ajustar() {
    const debe = puede ? (miran.at(-1)?.kitchenId ?? null) : null;
    if (debe === en) return;
    salir?.();
    salir = null;
    soltar?.();
    soltar = null;
    pendientes.clear();
    en = debe;
    if (debe === null) return;
    // What the line left says late is nobody's.
    const mia = () => en === debe && vale;
    let vale = true;
    const dejar = puertos.entrar(
      temaDeCocina(debe),
      () => mia() && pedir(TODAS),
      (payload) => mia() && pedir(clavesDe(payload)),
    );
    salir = () => {
      vale = false;
      dejar();
    };
  }

  return {
    mirar(kitchenId) {
      const yo = { kitchenId };
      miran.push(yo);
      ajustar();
      return () => {
        const i = miran.indexOf(yo);
        if (i < 0) return;
        miran.splice(i, 1);
        ajustar();
      };
    },
    puede(si) {
      puede = si;
      ajustar();
    },
  };
}
