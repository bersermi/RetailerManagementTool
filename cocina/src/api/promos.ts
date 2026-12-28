// ============================================================================
// WHAT TAKES MONEY OFF BY ITSELF, AND WHAT A DELIVERY'S APP KEEPS — A CONTRACT WITH POSTGRES. Cards wera-mx/pendientes
// E3-12 and E2-12, on `0127`: 2×1, 3×2, so much per cent or so many pesos off, on her whole menu or some dishes, always
// or some days and hours; and one percentage per app.
//
// ⚠️ NOT `@/api/promociones`: those are announced to the neighbours and take nothing off. These nobody outside her kitchen reads.
// ⚠️ NEVER EDITED: ended, and another is made, so what was charged with one stays as it was.
// ⚠️ MONEY TRAVELS AS TEXT AND IS HELD IN CENTAVOS. A kind this build does not know is left out of the list: it is never
// put on an account with a wrong amount.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/159-promos-contract.sh` runs it as it is.
// ============================================================================

/** `0127`'s read: any member, since she charges with them. */
export const KITCHEN_PROMOS = 'kitchen_promos';
/** The owner's, and her manager's if she lets her; the same id again is that one. */
export const SAVE_PROMO = 'save_promo';
export const END_PROMO = 'end_promo';
/** An order's, taken off or put: any member who charges. */
export const PROMO_ON_ORDER = 'promo_on_order';
/** Whoever may see the numbers. */
export const APP_FEES = 'app_fees';
export const SET_APP_COMMISSION = 'set_app_commission';
export const CORRECT_APP_FEE = 'correct_app_fee';

export const TIPOS_DE_PROMO = ['2x1', '3x2', 'porciento', 'pesos'] as const;
export type TipoDePromo = (typeof TIPOS_DE_PROMO)[number];

/** What it takes off. `valor`: the per cent, or centavos; `null` for 2×1 and 3×2. */
export interface Regla {
  readonly tipo: TipoDePromo;
  readonly valor: number | null;
}

export interface Promo extends Regla {
  readonly id: string;
  readonly nombre: string;
  /** Its dishes; `null`, all of her menu. */
  readonly platillos: readonly string[] | null;
  /** 1 Monday to 7 Sunday; `null`, all. */
  readonly dias: readonly number[] | null;
  /** Minutes from midnight; `null`, the whole day. */
  readonly horas: { readonly desde: number; readonly hasta: number } | null;
  /** Its last day, `YYYY-MM-DD`; `null`, until she ends it. */
  readonly hasta: string | null;
  readonly terminada: boolean;
}

export interface Promos {
  readonly seOfrecen: boolean;
  /** Those running first, the newest first. */
  readonly promos: readonly Promo[];
}

export interface KitchenPromosArgs {
  readonly p_workspace_id: string;
}
export interface SavePromoArgs extends KitchenPromosArgs {
  readonly p_promo: Readonly<Record<string, unknown>>;
}
export interface EndPromoArgs extends KitchenPromosArgs {
  readonly p_promo_id: string;
}
export interface PromoOnOrderArgs extends KitchenPromosArgs {
  readonly p_order_id: string;
  readonly p_promo_id: string | null;
}

const pesos = (centavos: number): string => `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;

export const kitchenPromosArgs = (kitchenId: string): KitchenPromosArgs => ({ p_workspace_id: kitchenId });
export const endPromoArgs = (kitchenId: string, promo: string): EndPromoArgs => ({ p_workspace_id: kitchenId, p_promo_id: promo });
/** ⚠️ This app only takes one off an order already taken: putting one there is a discount, and is given as one. */
export const sinPromoArgs = (kitchenId: string, pedido: string): PromoOnOrderArgs => ({ p_workspace_id: kitchenId, p_order_id: pedido, p_promo_id: null });

export function savePromoArgs(kitchenId: string, p: Omit<Promo, 'terminada'>): SavePromoArgs {
  return {
    p_workspace_id: kitchenId,
    p_promo: {
      id: p.id,
      name: p.nombre,
      kind: p.tipo,
      value: p.valor === null ? null : p.tipo === 'pesos' ? pesos(p.valor) : String(p.valor),
      dish_ids: p.platillos,
      days: p.dias,
      from_minute: p.horas?.desde ?? null,
      to_minute: p.horas?.hasta ?? null,
      ends_on: p.hasta,
    },
  };
}

// ---- what an app keeps ----

export interface AppFeesArgs extends KitchenPromosArgs {
  readonly p_from: string;
  readonly p_to: string;
  /** `0146`. */
  readonly p_location_id?: string;
}
export const appFeesArgs = (kitchenId: string, desde: string, hasta: string, lugar: string | null): AppFeesArgs => ({
  p_workspace_id: kitchenId,
  p_from: desde,
  p_to: hasta,
  ...(lugar === null ? null : { p_location_id: lugar }),
});

export interface SetAppCommissionArgs extends KitchenPromosArgs {
  readonly p_app: string;
  readonly p_percent: number | null;
}
export const setAppCommissionArgs = (kitchenId: string, app: string, porciento: number | null): SetAppCommissionArgs => ({ p_workspace_id: kitchenId, p_app: app, p_percent: porciento });

export interface CorrectAppFeeArgs extends KitchenPromosArgs {
  readonly p_order_id: string;
  readonly p_fee: string | null;
}
export const correctAppFeeArgs = (kitchenId: string, pedido: string, centavos: number | null): CorrectAppFeeArgs => ({
  p_workspace_id: kitchenId,
  p_order_id: pedido,
  p_fee: centavos === null ? null : pesos(centavos),
});

export interface PedidoDeApp {
  readonly id: string;
  readonly app: string;
  readonly folio: string;
  readonly nombre: string | null;
  readonly dia: string;
  readonly total: number;
  /** Centavos the app kept, an estimate unless she corrected it; `null`, she has not said what that app keeps. */
  readonly comision: number | null;
  readonly corregida: boolean;
}

export interface Comisiones {
  /** She may say what an app keeps: every place's, so not a manager of some alone (`0146`; before it, whoever reads this). */
  readonly cambia: boolean;
  /** What each app keeps of an order, by its word in the database. */
  readonly porcientos: Readonly<Record<string, number>>;
  readonly pedidos: readonly PedidoDeApp[];
}

// ---- the answers read ----

class NoSeLee extends Error {}
function exige(cierto: boolean): asserts cierto {
  if (!cierto) throw new NoSeLee();
}
function objeto(v: unknown): Readonly<Record<string, unknown>> {
  exige(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Readonly<Record<string, unknown>>;
}
function lista(v: unknown): readonly unknown[] {
  exige(Array.isArray(v));
  return v;
}
function texto(v: unknown): string {
  exige(typeof v === 'string');
  return v;
}
function entero(v: unknown): number {
  exige(typeof v === 'number' && Number.isInteger(v) && v >= 0);
  return v;
}
function dinero(v: unknown): number {
  const partes = typeof v === 'string' ? /^(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  return Number(partes[1]) * 100 + Number(partes[2]);
}
function oNada<T>(v: unknown, lee: (v: unknown) => T): T | null {
  return v === null || v === undefined ? null : lee(v);
}
function leido<T>(lee: () => T): T | undefined {
  try {
    return lee();
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

/** The rule as the database writes it, or `null` for a kind this build does not know. */
export function reglaDe(kind: unknown, value: unknown): Regla | null {
  const tipo = TIPOS_DE_PROMO.find((t) => t === kind);
  if (tipo === undefined) return null;
  if (tipo === '2x1' || tipo === '3x2') return { tipo, valor: null };
  const partes = typeof value === 'string' ? /^(\d+)\.(\d{2})$/.exec(value) : null;
  if (partes === null) return null;
  return { tipo, valor: tipo === 'pesos' ? Number(partes[1]) * 100 + Number(partes[2]) : Number(partes[1]) };
}

export function promosFrom(data: unknown): Promos | undefined {
  return leido(() => {
    const o = objeto(data);
    exige(typeof o.offered === 'boolean');
    return {
      seOfrecen: o.offered,
      promos: lista(o.promos).flatMap((w): readonly Promo[] => {
        const p = objeto(w);
        const regla = reglaDe(p.kind, p.value);
        if (regla === null) return [];
        const [desde, hasta] = [oNada(p.from_minute, entero), oNada(p.to_minute, entero)];
        return [
          {
            id: texto(p.id),
            nombre: texto(p.name),
            ...regla,
            platillos: oNada(p.dish_ids, (v) => lista(v).map(texto)),
            dias: oNada(p.days, (v) => lista(v).map(entero)),
            horas: desde === null || hasta === null ? null : { desde, hasta },
            hasta: oNada(p.ends_on, texto),
            terminada: p.ended === true,
          },
        ];
      }),
    };
  });
}

export function comisionesFrom(data: unknown): Comisiones | undefined {
  return leido(() => {
    const o = objeto(data);
    return {
      cambia: o.changes !== false,
      porcientos: Object.fromEntries(Object.entries(objeto(o.percents)).map(([app, p]) => [app, Number(texto(p))])),
      pedidos: lista(o.orders).map((w) => {
        const p = objeto(w);
        return {
          id: texto(p.id),
          app: texto(p.app),
          folio: texto(p.folio),
          nombre: oNada(p.label, texto),
          dia: texto(p.day),
          total: dinero(p.total),
          comision: oNada(p.fee, dinero),
          corregida: p.corrected === true,
        };
      }),
    };
  });
}

/** Kept on the phone, so an account made with no signal still takes it off. */
export const PROMOS_KEY = ['cocina', 'promos'] as const;
export function promosKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...PROMOS_KEY, userId ?? '', kitchenId ?? ''];
}
export const COMISIONES_KEY = ['cocina', 'comisiones'] as const;
/** ⚠️ Never kept on the phone. */
export function comisionesKey(userId: string | null, kitchenId: string | null, desde: string, hasta: string, lugar: string | null): readonly unknown[] {
  return [...COMISIONES_KEY, userId ?? '', kitchenId ?? '', desde, hasta, lugar];
}
