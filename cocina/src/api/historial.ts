// ============================================================================
// WHO DID WHAT WITH THE MONEY — A CONTRACT WITH POSTGRES. Card 154 of the board, on `0125`: what was cancelled, taken off,
// given back, discounted, moved in or out of a till, counted with a difference, or done against a post; and, since `0149`,
// who published, took an offer down or changed the menu; since `0154`, a delivery charged for less than it was.
//
// ⚠️ ONLY WHOEVER RUNS THE KITCHEN READS IT (`42501` to anybody else), and nothing here can change it: it is read from
// what happened. ⚠️ IT IS NEVER KEPT ON THE PHONE (`@/api/persist` does not list it): it names people.
// ⚠️ IT OUTLIVES NEW WORDS: a `what` it does not know is left out, a way of signing it does not know says nothing.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/154-history-contract.sh` runs it as it is.
// ============================================================================

/** `0125`'s read: the owner and her manager. */
export const KITCHEN_HISTORY = 'kitchen_history';

export const QUE_HIZO = ['cancelado', 'quitado', 'devuelto', 'descuento', 'envio', 'entrada', 'retiro', 'corte', 'caja_junta', 'caja_separa', 'publico', 'bajo_oferta', 'menu', 'fuera_de_puesto'] as const;
export type QueHizo = (typeof QUE_HIZO)[number];

export interface Hecho {
  readonly que: QueHizo;
  readonly id: string;
  readonly en: Date;
  /** In centavos. ⚠️ Of a `corte`, how far off it was: below nothing, it was short. Of two tills joined or taken apart, what the two floats said over
   * what the drawer started with. */
  readonly monto: number | null;
  readonly porque: string | null;
  /** The dish taken off, how it was given back, the till's name, what was done against a post, `quitado` of a delivery no longer charged, or the first dishes
   * published, taken down or changed. */
  readonly detalle: string | null;
  readonly quien: string | null;
  /** Whose account the phone was signed in with. */
  readonly cuenta: string | null;
  /** She signed with a PIN nobody has checked. */
  readonly sinRevisar: boolean;
  readonly permitio: string | null;
  readonly pedido: { readonly id: string; readonly folio: string; readonly dia: string } | null;
  readonly deApartado: boolean;
  /** Where it was done. */
  readonly lugar: string | null;
}

/** Where a page was left: the database's own words of its last row, sent back as they came. */
export interface HastaDonde {
  readonly at: string;
  readonly id: string;
  readonly what: string;
}

export interface Pagina {
  readonly hechos: readonly Hecho[];
  /** `null`: there is nothing before. */
  readonly sigue: HastaDonde | null;
  readonly personas: readonly { readonly id: string; readonly nombre: string }[];
  /** More than one works there or did, named or not. */
  readonly varias: boolean;
}

export interface HistoryArgs {
  readonly p_workspace_id: string;
  readonly p_from: string;
  readonly p_to: string;
  readonly p_person?: string;
  readonly p_after?: HastaDonde;
  /** `0146`. */
  readonly p_location_id?: string;
}
export function historyArgs(kitchenId: string, desde: string, hasta: string, persona: string | null, sigue: HastaDonde | null, lugar: string | null): HistoryArgs {
  return { p_workspace_id: kitchenId, p_from: desde, p_to: hasta, ...(persona === null ? null : { p_person: persona }), ...(sigue === null ? null : { p_after: sigue }), ...(lugar === null ? null : { p_location_id: lugar }) };
}

export const HISTORIAL_KEY = ['cocina', 'quien-hizo-que'] as const;
/** Its key: `null` for everybody. */
export const historialKey = (userId: string | null, kitchenId: string | null, desde: string, hasta: string, persona: string | null, lugar: string | null) =>
  [...HISTORIAL_KEY, userId, kitchenId, desde, hasta, persona, lugar] as const;

// ---- what is answered ----

class NoSeLee extends Error {}
function exige(bien: boolean): asserts bien {
  if (!bien) throw new NoSeLee();
}
function objeto(v: unknown): Record<string, unknown> {
  exige(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Record<string, unknown>;
}
function lista(v: unknown): readonly unknown[] {
  exige(Array.isArray(v));
  return v;
}
function texto(v: unknown): string {
  exige(typeof v === 'string' && v !== '');
  return v;
}
const dicho = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
function dinero(v: unknown): number {
  const partes = typeof v === 'string' ? /^(-?)(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  const monto = Number(partes[2]) * 100 + Number(partes[3]);
  return partes[1] === '-' && monto !== 0 ? -monto : monto;
}

function hecho(v: unknown): Hecho | null {
  const h = objeto(v);
  const que = QUE_HIZO.find((x) => x === h.what);
  if (que === undefined) return null;
  const en = new Date(texto(h.at));
  exige(!Number.isNaN(en.getTime()));
  return {
    que,
    id: texto(h.id),
    en,
    monto: h.amount === null ? null : dinero(h.amount),
    porque: dicho(h.reason),
    detalle: dicho(h.detail),
    quien: dicho(h.by),
    cuenta: dicho(h.account),
    sinRevisar: h.how === 'sin_revisar' || h.how === 'pendiente',
    permitio: dicho(h.allowed_by),
    pedido: h.order_id === null ? null : { id: texto(h.order_id), folio: texto(h.folio), dia: texto(h.day) },
    deApartado: dicho(h.reservation_id) !== null,
    lugar: dicho(h.location_id),
  };
}

/** One page of it, or `undefined` when this build cannot read it. */
export function paginaFrom(v: unknown): Pagina | undefined {
  try {
    const p = objeto(v);
    const filas = lista(p.rows);
    exige(typeof p.more === 'boolean');
    const ultima = filas.length === 0 ? null : objeto(filas[filas.length - 1]);
    return {
      hechos: filas.map(hecho).filter((h): h is Hecho => h !== null),
      sigue: p.more && ultima !== null ? { at: texto(ultima.at), id: texto(ultima.id), what: texto(ultima.what) } : null,
      personas: lista(p.people).flatMap((x) => {
        const una = objeto(x);
        const nombre = dicho(una.name);
        return nombre === null ? [] : [{ id: texto(una.id), nombre }];
      }),
      varias: lista(p.people).length > 1,
    };
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}
