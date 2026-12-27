// ============================================================================
// WHAT A NEIGHBOUR CHOOSES WHEN SHE RESERVES — A CONTRACT WITH POSTGRES. Card 133 of the board, on
// `0115`: an offer's dish may carry a list of her menu (*Guisado*: mole, rajas), each with its own
// count or none, and each reservation says which one.
//
// ⚠️ OFFERED WHILE WERA'S SWITCH `guisados` IS ON (`seOfrece` in the read's answer). Off, publishing
// with choices is refused (`NO_SE_OFRECE`, `@/api/servicios`) and one with none is today's own call.
// ⚠️ A RESERVATION THE READ DOES NOT NAME, OF A DISH THAT ASKS, CHOOSES AT PICKUP (`nombre: null`): it
// came from a build that does not ask.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/133-choosing-contract.sh` runs it as it is.
// ============================================================================

/** `publish_listing` and its choices, both or neither. Its other arguments are `@/api/listing`'s. */
export const PUBLISH_CHOOSING = 'publish_listing_choosing';
/** What each offer asks and has left, and what each reservation chose — any member. */
export const KITCHEN_CHOICES = 'kitchen_choices';

/** What the database takes. */
export const TOPES = { pregunta: 60, nombre: 80, opciones: 60, cuantos: 999 } as const;

/** What one line of the offer asks. `quantity` null: as many as the dish. */
export interface ChoiceBody {
  readonly line_no: number;
  readonly asks: string;
  readonly options: readonly { readonly name: string; readonly quantity: number | null; readonly menu_option_id: string | null }[];
}

export interface KitchenChoicesArgs {
  readonly p_workspace_id: string;
  /** Only the windows that ended after it; none is the last 31 days. */
  readonly p_since: string | null;
}

export function kitchenChoicesArgs(kitchenId: string, desde: Date | null): KitchenChoicesArgs {
  return { p_workspace_id: kitchenId, p_since: desde === null ? null : desde.toISOString() };
}

/** What one dish of an offer asked. */
export interface SeElige {
  readonly ofertaId: string;
  readonly linea: number;
  readonly pregunta: string;
  readonly opciones: readonly {
    readonly nombre: string;
    readonly cuantos: number | null;
    readonly quedan: number;
    /** The option of her menu it was made from, while it is there. */
    readonly opcion: string | null;
  }[];
}

export interface Elecciones {
  readonly seOfrece: boolean;
  readonly ofertas: readonly SeElige[];
  /** What each reservation chose, by its id. */
  readonly elegidas: Readonly<Record<string, string>>;
}

export const NADA_QUE_ELEGIR: Elecciones = { seOfrece: false, ofertas: [], elegidas: {} };

export const ELECCIONES_KEY = ['cocina', 'elecciones'] as const;
export function eleccionesKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...ELECCIONES_KEY, userId ?? '', kitchenId ?? ''];
}

const object = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** `kitchen_choices`' answer; `undefined` when it is not one. An offer it cannot read is left out, never the rest. */
export function eleccionesFrom(data: unknown): Elecciones | undefined {
  const r = object(data);
  if (r === null || typeof r.offered !== 'boolean' || !Array.isArray(r.offers) || !Array.isArray(r.chosen)) return undefined;
  const ofertas: SeElige[] = [];
  for (const one of r.offers) {
    const o = object(one);
    if (o === null || text(o.listing_id) === '' || !whole(o.line_no) || text(o.asks) === '' || !Array.isArray(o.options)) continue;
    const opciones = o.options.flatMap((x) => {
      const p = object(x);
      if (p === null || text(p.name) === '' || !whole(p.left)) return [];
      return [{ nombre: text(p.name), cuantos: whole(p.quantity) ? p.quantity : null, quedan: p.left, opcion: text(p.menu_option_id) || null }];
    });
    if (opciones.length > 0) ofertas.push({ ofertaId: text(o.listing_id), linea: o.line_no, pregunta: text(o.asks), opciones });
  }
  const elegidas: Record<string, string> = {};
  for (const one of r.chosen) {
    const c = object(one);
    if (c !== null && text(c.reservation_id) !== '' && text(c.name) !== '') elegidas[text(c.reservation_id)] = text(c.name);
  }
  return { seOfrece: r.offered, ofertas, elegidas };
}

/** A dish of a reservation, as far as this file needs it. */
interface ConLinea {
  readonly lineaDeOferta: number;
}
interface ConPlatos<P extends ConLinea> {
  readonly id: string;
  readonly ofertaId: string;
  readonly platos: readonly P[];
}

/**
 * Her reservations, each dish that asks with what was chosen: a name, or `null` to choose at pickup. ⚠️ ONLY WITH
 * CHOICES READ AFTER THE RESERVATIONS: read before, one made in between would say *Elige al recoger* and be wrong.
 */
export function conLoElegido<P extends ConLinea, R extends ConPlatos<P>>(reservas: readonly R[], elecciones: Elecciones): R[] {
  const preguntan = new Set(elecciones.ofertas.map((o) => `${o.ofertaId}:${o.linea}`));
  return reservas.map((r) =>
    r.platos.some((p) => preguntan.has(`${r.ofertaId}:${p.lineaDeOferta}`))
      ? { ...r, platos: r.platos.map((p) => (preguntan.has(`${r.ofertaId}:${p.lineaDeOferta}`) ? { ...p, elegido: elecciones.elegidas[r.id] ?? null } : p)) }
      : r,
  );
}
