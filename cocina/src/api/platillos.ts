// ============================================================================
// HER DISHES — A CONTRACT WITH POSTGRES. Card 127 of the board, on `0113`: her menu as rows, each
// dish with its price or its sizes, the options it asks for, and what there is none of today.
// Her menu written as one text (`@/api/menu`) is another thing and stays as it is.
//
// ⚠️ A NAME AND A PRICE ARE A DISH; everything else may be missing (`null` or an empty list).
// ⚠️ `save_dishes` TAKES EACH DISH, GROUP AND CATEGORY WHOLE: what is left out of one is taken off
// it. `seen` is the `version` this phone was looking at; another phone having changed it since is
// `CAMBIO_EN_OTRO`, and nothing of that save is written. ⚠️ SENDING THE SAME AGAIN IS SAFE.
// ⚠️ MONEY TRAVELS AS TEXT AND IS HELD IN CENTAVOS, never as a float.
// ⚠️ OFFERED WHILE WERA'S SWITCH `platillos` IS ON (`seOfrecen` in the answer): off, a save is
// refused (`NO_SE_OFRECE`, `@/api/servicios`) and no neighbour is shown a dish.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/127-dishes-contract.sh` runs it as it is: what it
// sends goes to a real database and what comes back is read by it.
// ============================================================================

/** `0113`'s read — any member. */
export const KITCHEN_DISHES = 'kitchen_dishes';
/** `0113`'s write — the owner or a manager; it answers the whole menu as kept. */
export const SAVE_DISHES = 'save_dishes';
/** *Hoy ya no hay*, and back — any member. */
export const SET_DISH_OUT = 'set_dish_out';

/** Somebody else changed it since this phone read it; `details` is the id it happened on. */
export const CAMBIO_EN_OTRO = 'TD034';

/** What the database takes; a form stops here so she is never refused for a length. */
export const LIMITES = {
  nombre: 80,
  descripcion: 300,
  categoria: 60,
  grupo: 60,
  tamano: 40,
  opcion: 80,
  platillos: 400,
  categorias: 60,
  grupos: 100,
  tamanosPorPlatillo: 12,
  gruposPorPlatillo: 12,
  opcionesPorGrupo: 60,
  precioCentavos: 9_999_999,
} as const;

export interface PlatillosArgs {
  readonly p_workspace_id: string;
}

export interface SaveDishesArgs {
  readonly p_workspace_id: string;
  readonly p_changes: Cambios;
}

/** What of a dish there is none of. */
export type QueNoHay = 'platillo' | 'tamano' | 'opcion';

export interface SetDishOutArgs {
  readonly p_workspace_id: string;
  readonly p_what: QueNoHay;
  readonly p_id: string;
  readonly p_out: boolean;
  /** When she tapped: a tap kept with no signal is judged by this, not by when it arrives. */
  readonly p_at: string;
  /** Card 227: at one of her places alone; without it, of the whole menu. */
  readonly p_location_id?: string;
}

// ---- what the database answers, by its names ----

export interface MenuRow {
  readonly offered: boolean;
  readonly today: string;
  readonly categories: readonly CategoryRow[];
  readonly groups: readonly GroupRow[];
  readonly dishes: readonly DishRow[];
}

export interface CategoryRow {
  readonly id: string;
  readonly name: string;
  readonly position: number;
  readonly version: number;
}

export interface GroupRow {
  readonly id: string;
  readonly name: string;
  readonly min_choices: number;
  readonly max_choices: number | null;
  readonly position: number;
  readonly version: number;
  readonly options: readonly OptionRow[];
}

export interface OptionRow {
  readonly id: string;
  readonly name: string;
  readonly extra_price: string;
  readonly out_on: string | null;
}

export interface DishRow {
  readonly id: string;
  readonly category_id: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly photo_path: string | null;
  readonly price: string | null;
  readonly days: readonly number[] | null;
  readonly from_minute: number | null;
  readonly to_minute: number | null;
  readonly active: boolean;
  readonly position: number;
  readonly version: number;
  readonly out_on: string | null;
  readonly out: boolean;
  readonly sizes: readonly SizeRow[];
  readonly groups: readonly string[];
}

export interface SizeRow {
  readonly id: string;
  readonly name: string;
  readonly price: string;
  readonly out_on: string | null;
}


// ---- her menu as this app holds it ----

export interface Categoria {
  readonly id: string;
  readonly nombre: string;
  readonly orden: number;
  readonly version: number;
}

export interface Opcion {
  readonly id: string;
  readonly nombre: string;
  /** Centavos it adds; 0 adds nothing and draws no price. */
  readonly extra: number;
  /** The day there is none of it, in her zone, or `null`. */
  readonly noHay: string | null;
}

export interface Grupo {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  /** `null`: as many as wanted. */
  readonly maximo: number | null;
  readonly orden: number;
  readonly version: number;
  readonly opciones: readonly Opcion[];
}

export interface Tamano {
  readonly id: string;
  readonly nombre: string;
  readonly precio: number;
  readonly noHay: string | null;
}

export interface Platillo {
  readonly id: string;
  readonly categoria: string | null;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly foto: string | null;
  /** Centavos, IVA included; `null` exactly when it has sizes. */
  readonly precio: number | null;
  /** 1 Monday to 7 Sunday; `null` every day. */
  readonly dias: readonly number[] | null;
  /** Minutes from midnight; both `null`, the whole day. */
  readonly desde: number | null;
  readonly hasta: number | null;
  readonly activo: boolean;
  readonly orden: number;
  readonly version: number;
  readonly noHay: string | null;
  readonly tamanos: readonly Tamano[];
  /** The ids of its groups, in order. */
  readonly grupos: readonly string[];
}

export interface Platillos {
  readonly seOfrecen: boolean;
  /** Her kitchen's day when this was read. */
  readonly hoy: string;
  readonly categorias: readonly Categoria[];
  readonly grupos: readonly Grupo[];
  readonly platillos: readonly Platillo[];
  /** Card 227: what her places say apart from the menu. Not there: none says anything. */
  readonly lugares?: readonly DeLugar[];
}

/** Card 227: what one place says of a dish, a size or an option. */
export interface DeLugar {
  readonly lugar: string;
  readonly que: QueNoHay;
  readonly id: string;
  /** Centavos; `null`, the menu's. */
  readonly precio: number | null;
  /** ⚠️ The last word there, the menu's own if it came later. */
  readonly noHay: string | null;
}

// ---- what a save sends ----

/** A thing as she leaves it; `version` absent for one made on this phone. */
type Guardar<T extends { readonly version: number }> = Omit<T, 'version'> & { readonly version?: number };
export type CategoriaAGuardar = Guardar<Categoria>;
export type GrupoAGuardar = Guardar<Grupo>;
export type PlatilloAGuardar = Guardar<Platillo>;

export interface Guardado {
  readonly categorias?: readonly CategoriaAGuardar[];
  readonly grupos?: readonly GrupoAGuardar[];
  readonly platillos?: readonly PlatilloAGuardar[];
  readonly quitar?: {
    readonly categorias?: readonly string[];
    readonly grupos?: readonly string[];
    readonly platillos?: readonly string[];
  };
}

/** `p_changes`, by the database's names. */
export interface Cambios {
  readonly categories: readonly object[];
  readonly groups: readonly object[];
  readonly dishes: readonly object[];
  readonly remove: { readonly categories: readonly string[]; readonly groups: readonly string[]; readonly dishes: readonly string[] };
}

/** Centavos as the database reads them: 4550 is `45.50`. */
export function pesosTexto(centavos: number): string {
  return `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;
}

/** `45.50` as centavos; `undefined` for anything that is not an amount. */
export function centavosDe(texto: unknown): number | undefined {
  if (typeof texto !== 'string') return undefined;
  const partes = /^(\d+)\.(\d{2})$/.exec(texto);
  return partes === null ? undefined : Number(partes[1]) * 100 + Number(partes[2]);
}

export function platillosArgs(kitchenId: string): PlatillosArgs {
  return { p_workspace_id: kitchenId };
}

export function setDishOutArgs(kitchenId: string, que: QueNoHay, id: string, noHay: boolean, cuando: Date, lugar?: string): SetDishOutArgs {
  return { p_workspace_id: kitchenId, p_what: que, p_id: id, p_out: noHay, p_at: cuando.toISOString(), ...(lugar === undefined ? null : { p_location_id: lugar }) };
}

export const SAVE_PLACE_PRICES = 'save_place_prices';

/** Card 227: what a dish or a size costs at one of her places; `null`, what the menu says. */
export interface PrecioDeLugar {
  readonly lugar: string;
  readonly que: 'platillo' | 'tamano';
  readonly id: string;
  readonly precio: number | null;
}
export function savePlacePricesArgs(kitchenId: string, precios: readonly PrecioDeLugar[]) {
  return {
    p_workspace_id: kitchenId,
    p_prices: precios.map((p) => ({ location_id: p.lugar, what: p.que, id: p.id, price: p.precio === null ? null : pesosTexto(p.precio) })),
  };
}

/** `seen` only when there is one: the database reads its absence as *new*. */
function visto(version: number | undefined): { readonly seen?: number } {
  return version === undefined ? {} : { seen: version };
}

export function saveDishesArgs(kitchenId: string, g: Guardado): SaveDishesArgs {
  return {
    p_workspace_id: kitchenId,
    p_changes: {
      categories: (g.categorias ?? []).map((c) => ({ id: c.id, ...visto(c.version), name: c.nombre, position: c.orden })),
      groups: (g.grupos ?? []).map((x) => ({
        id: x.id,
        ...visto(x.version),
        name: x.nombre,
        min_choices: x.minimo,
        max_choices: x.maximo,
        position: x.orden,
        options: x.opciones.map((o) => ({ id: o.id, name: o.nombre, extra_price: pesosTexto(o.extra) })),
      })),
      dishes: (g.platillos ?? []).map((p) => ({
        id: p.id,
        ...visto(p.version),
        category_id: p.categoria,
        name: p.nombre,
        description: p.descripcion,
        photo_path: p.foto,
        price: p.precio === null ? null : pesosTexto(p.precio),
        days: p.dias,
        from_minute: p.desde,
        to_minute: p.hasta,
        active: p.activo,
        position: p.orden,
        sizes: p.tamanos.map((t) => ({ id: t.id, name: t.nombre, price: pesosTexto(t.precio) })),
        groups: p.grupos,
      })),
      remove: {
        categories: g.quitar?.categorias ?? [],
        groups: g.quitar?.grupos ?? [],
        dishes: g.quitar?.platillos ?? [],
      },
    },
  };
}

// ---- the answer read ----

const DIA = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/;
/** Thrown inside the reader alone: one field this build cannot read is the whole answer unread. */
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
function dinero(v: unknown): number {
  const centavos = centavosDe(v);
  exige(centavos !== undefined);
  return centavos;
}
function dia(v: unknown): string {
  exige(typeof v === 'string' && DIA.test(v));
  return v;
}
function siNo(v: unknown): boolean {
  exige(typeof v === 'boolean');
  return v;
}
function oNada<T>(v: unknown, lee: (v: unknown) => T): T | null {
  return v === null ? null : lee(v);
}

function deLugarFrom(v: unknown): DeLugar {
  const d = objeto(v);
  const que = texto(d.what);
  exige(que === 'platillo' || que === 'tamano' || que === 'opcion');
  return { lugar: texto(d.location_id), que: que as QueNoHay, id: texto(d.id), precio: oNada(d.price, dinero), noHay: oNada(d.out_on, dia) };
}

/** Her whole menu, or `undefined` for an answer this build cannot read — never half a menu. */
export function platillosFrom(data: unknown): Platillos | undefined {
  try {
    const m = objeto(data);
    // ⚠️ Not there before `0145`.
    const lugares = m.places === undefined ? [] : lista(m.places).map(deLugarFrom);
    return {
      ...(lugares.length === 0 ? null : { lugares }),
      seOfrecen: siNo(m.offered),
      hoy: dia(m.today),
      categorias: lista(m.categories).map((v) => {
        const c = objeto(v);
        return { id: texto(c.id), nombre: texto(c.name), orden: entero(c.position), version: entero(c.version) };
      }),
      grupos: lista(m.groups).map((v) => {
        const g = objeto(v);
        return {
          id: texto(g.id),
          nombre: texto(g.name),
          minimo: entero(g.min_choices),
          maximo: oNada(g.max_choices, entero),
          orden: entero(g.position),
          version: entero(g.version),
          opciones: lista(g.options).map((w) => {
            const o = objeto(w);
            return { id: texto(o.id), nombre: texto(o.name), extra: dinero(o.extra_price), noHay: oNada(o.out_on, dia) };
          }),
        };
      }),
      platillos: lista(m.dishes).map((v) => {
        const p = objeto(v);
        const tamanos = lista(p.sizes).map((w) => {
          const t = objeto(w);
          return { id: texto(t.id), nombre: texto(t.name), precio: dinero(t.price), noHay: oNada(t.out_on, dia) };
        });
        const precio = oNada(p.price, dinero);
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
          activo: siNo(p.active),
          orden: entero(p.position),
          version: entero(p.version),
          noHay: oNada(p.out_on, dia),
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

/** How a dish, a size or an option stands after *Hoy ya no hay*. */
export interface NoHay {
  /** `false`: it is no longer on her menu, and there is nothing to mark. */
  readonly sigue: boolean;
  readonly noHay: string | null;
}

/** *Hoy ya no hay*'s answer, or `undefined` for one this build cannot read. */
export function noHayFrom(data: unknown): NoHay | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const { found, out_on: noHay } = data as { found?: unknown; out_on?: unknown };
  if (typeof found !== 'boolean') return undefined;
  if (noHay !== null && (typeof noHay !== 'string' || !DIA.test(noHay))) return undefined;
  return { sigue: found, noHay };
}

/** The prefix her dishes are cached under. */
export const PLATILLOS_KEY = ['cocina', 'platillos'] as const;

/** Cached under the login and the kitchen, Cocina's rule. */
export function platillosKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...PLATILLOS_KEY, userId ?? '', kitchenId ?? ''];
}
