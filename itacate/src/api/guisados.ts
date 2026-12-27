// ============================================================================
// WHICH GUISADO, WHEN SHE RESERVES — A CONTRACT WITH POSTGRES. Card 133 of the board, on `0124`: a dish
// on offer may ask her to choose (*Guisado*: mole, rajas), and each runs out by itself.
//
// ⚠️ A DISH THAT ASKS NOTHING IS RESERVED AS ALWAYS, by `reserve_plate`; this file's call is made only with
// a choice. ⚠️ ASKED AS SHE OPENS THE DISH, never with the list: `offer_choices` answers one offer, and an
// empty list whenever there is nothing to ask — Wera's switch `guisados` off, too.
// ⚠️ TWO MAY WANT THE LAST ONE: the database gives it to one and answers `YA_NO_ESE` to the other, whose
// reservation is not made at all; she chooses again.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/133-choosing-contract.sh` runs it as it is.
// ============================================================================

export const OFFER_CHOICES = 'offer_choices';
/** `reserve_plate` and the choice, both or neither. Its other arguments are `@/api/apartados`'. */
export const RESERVE_CHOOSING = 'reserve_plate_choosing';
/** What each of her reservations chose. */
export const MY_CHOICES = 'my_choices';
/** Nothing is left of the one she chose. */
export const YA_NO_ESE = 'TD035';

export interface OfferChoicesArgs {
  readonly p_listing_id: string;
}
export function offerChoicesArgs(ofertaId: string): OfferChoicesArgs {
  return { p_listing_id: ofertaId };
}

/** What the choice adds to `reserve_plate`'s arguments. */
export interface ChoiceArgs {
  readonly p_choice_id: string;
}

export interface Guisado {
  readonly id: string;
  readonly nombre: string;
  readonly quedan: number;
}
/** What one dish of the offer asks. */
export interface SeElige {
  readonly linea: number;
  readonly pregunta: string;
  readonly guisados: readonly Guisado[];
}

export const ELIGE_KEY = ['itacate', 'elige'] as const;
export function eligeKey(userId: string | null, ofertaId: string | null): readonly unknown[] {
  return [...ELIGE_KEY, userId ?? '', ofertaId ?? ''];
}

const object = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** `offer_choices`' answer. One it cannot read is left out: she then reserves as always. */
export function seEligeFrom(data: unknown): SeElige[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((one) => {
    const o = object(one);
    if (o === null || !whole(o.line_no) || text(o.asks) === '' || !Array.isArray(o.options)) return [];
    const guisados = o.options.flatMap((x) => {
      const g = object(x);
      return g === null || text(g.id) === '' || text(g.name) === '' || !whole(g.left) ? [] : [{ id: text(g.id), nombre: text(g.name), quedan: g.left }];
    });
    return guisados.length === 0 ? [] : [{ linea: o.line_no, pregunta: text(o.asks), guisados }];
  });
}

/**
 * Her reservations' rows, each that asked with `choice`: its name, or `null` to choose at pickup. ⚠️ ON THE ROW ITSELF, so
 * the ticket her phone keeps (`@/lib/boletos`) carries it with no signal.
 */
export function conLoElegido(filas: unknown, choices: unknown): unknown {
  if (!Array.isArray(filas) || !Array.isArray(choices)) return filas;
  const suyas = new Map<string, string | null>();
  for (const one of choices) {
    const c = object(one);
    if (c !== null && text(c.reservation_id) !== '') suyas.set(text(c.reservation_id), text(c.name) || null);
  }
  return filas.map((fila) => {
    const r = object(fila);
    return r !== null && suyas.has(text(r.id)) ? { ...r, choice: { name: suyas.get(text(r.id)) } } : fila;
  });
}
