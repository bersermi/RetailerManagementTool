// ============================================================================
// ONE KITCHEN'S DISHES — A CONTRACT WITH POSTGRES. Card 132 of the board, on `0113`'s `dishes_of`:
// her menu as rows — categories, dishes with their price or their sizes, the options each asks for
// and what there is none of today — read when that kitchen's page opens, never in the door. Her menu
// written as one text (`@/api/menu`) is another thing and stays as it is.
//
// ⚠️ NO DISHES IS THREE EMPTY LISTS: a kitchen with none, one that keeps its menu off, and Wera's
// switch `platillos` off all read alike, and her page then draws her text. A dish she stopped
// selling is never sent. ⚠️ ONE FIELD THIS BUILD CANNOT READ IS THE WHOLE ANSWER UNREAD, never half a
// menu. ⚠️ MONEY TRAVELS AS TEXT AND IS HELD IN CENTAVOS, never as a float.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/127-dishes-contract.sh` runs it as it is against a real
// database. Wera Cocina holds a copy for *Ver como la ven* (`cocina/src/vecinos/dishes.ts`).
// ============================================================================

/** `0113`'s read, one kitchen's — anyone signed in. */
export const DISHES_OF = 'dishes_of';

export interface DishesOfArgs {
  readonly p_workspace_id: string;
}

export function dishesOfArgs(kitchenId: string): DishesOfArgs {
  return { p_workspace_id: kitchenId };
}

export interface CategoriaDelMenu {
  readonly id: string;
  readonly nombre: string;
}

export interface OpcionDelMenu {
  readonly id: string;
  readonly nombre: string;
  /** Centavos it adds; 0 adds nothing and draws no price. */
  readonly extra: number;
  readonly noHay: boolean;
}

export interface GrupoDelMenu {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  /** `null`: as many as wanted. */
  readonly maximo: number | null;
  readonly opciones: readonly OpcionDelMenu[];
}

export interface TamanoDelMenu {
  readonly id: string;
  readonly nombre: string;
  readonly precio: number;
  readonly noHay: boolean;
}

export interface PlatilloDelMenu {
  readonly id: string;
  readonly categoria: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly foto: string | null;
  /** Centavos; `null` exactly when it has sizes. */
  readonly precio: number | null;
  /** 1 Monday to 7 Sunday; `null` every day. */
  readonly dias: readonly number[] | null;
  /** Minutes from midnight; both `null`, the whole day. */
  readonly desde: number | null;
  readonly hasta: number | null;
  /** *Hoy ya no hay*, the database's word: marked out, or nothing left of what it needs. */
  readonly noHay: boolean;
  readonly tamanos: readonly TamanoDelMenu[];
  /** The ids of its groups, in order. */
  readonly grupos: readonly string[];
}

export interface MenuDePlatillos {
  readonly categorias: readonly CategoriaDelMenu[];
  readonly grupos: readonly GrupoDelMenu[];
  readonly platillos: readonly PlatilloDelMenu[];
}

/** Thrown inside the reader alone. */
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
  exige(typeof v === 'number' && Number.isInteger(v));
  return v;
}
function siNo(v: unknown): boolean {
  exige(typeof v === 'boolean');
  return v;
}
function centavos(v: unknown): number {
  const partes = /^(\d+)\.(\d{2})$/.exec(texto(v));
  exige(partes !== null);
  return Number(partes[1]) * 100 + Number(partes[2]);
}
function oNada<T>(v: unknown, lee: (v: unknown) => T): T | null {
  return v === null ? null : lee(v);
}

/** The answer read, or `undefined` for one this build cannot read. */
export function dishesFrom(data: unknown): MenuDePlatillos | undefined {
  try {
    const m = objeto(data);
    return {
      categorias: lista(m.categories).map((v) => {
        const c = objeto(v);
        return { id: texto(c.id), nombre: texto(c.name) };
      }),
      grupos: lista(m.groups).map((v) => {
        const g = objeto(v);
        return {
          id: texto(g.id),
          nombre: texto(g.name),
          minimo: entero(g.min_choices),
          maximo: oNada(g.max_choices, entero),
          // A group left with no option is `null` in the answer, not an empty list.
          opciones: (g.options === null ? [] : lista(g.options)).map((w) => {
            const o = objeto(w);
            return { id: texto(o.id), nombre: texto(o.name), extra: centavos(o.extra_price), noHay: siNo(o.out) };
          }),
        };
      }),
      platillos: lista(m.dishes).map((v) => {
        const p = objeto(v);
        const tamanos = lista(p.sizes).map((w) => {
          const t = objeto(w);
          return { id: texto(t.id), nombre: texto(t.name), precio: centavos(t.price), noHay: siNo(t.out) };
        });
        const precio = oNada(p.price, centavos);
        exige((precio === null) === tamanos.length > 0);
        return {
          id: texto(p.id),
          categoria: oNada(p.category_id, texto),
          nombre: texto(p.name),
          descripcion: oNada(p.description, texto),
          foto: oNada(p.photo_path, texto),
          precio,
          dias: oNada(p.days, (d) => lista(d).map(entero)),
          desde: oNada(p.from_minute, entero),
          hasta: oNada(p.to_minute, entero),
          noHay: siNo(p.out),
          tamanos,
          grupos: lista(p.groups).map(texto),
        };
      }),
    };
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

/** The prefix a kitchen's dishes are cached under. */
export const DISHES_KEY = ['vecinos', 'platillos'] as const;

/** Cached under the login and the kitchen. */
export function dishesKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...DISHES_KEY, userId ?? '', kitchenId ?? ''];
}
