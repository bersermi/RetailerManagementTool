// ============================================================================
// MANY PRICES AT ONCE, in the computer's Productos (card wera-mx/pendientes#60). What she typed over
// each row is held here as text until she saves; nothing is sent before that. Pure, so
// `test/price-table.test.ts` reads it.
//
// ⚠️ SAVING IS THE PHONE'S OWN PRICE, one per product (`@/api/shelfPrice`): the same queue, the same
// function in the shop, and the same rule when somebody else changed one first.
// ============================================================================

import { SCALE, divRoundHalfUpAwayFromZero, formatDecimal } from '@tienda/money';

import type { CatalogEntry, UnitFactors } from '@/api/catalog';
import { parsePesos } from '@/api/catalogWrite';
import { risesSince, type RiseRow } from '@/api/month';
import { pointsFrom } from '@/api/prices';
import { bucketOf, type SoldDay } from '@/api/sales';
import { pricePlan, type PriceDraft } from '@/api/shelfPrice';

/** What she typed over a price, by product. A product that is not here keeps the price it has. */
export type Cambios = Readonly<Record<string, string>>;

export type Sentido = 'subir' | 'bajar';
export type Medida = 'porciento' | 'pesos';

/** A price as its box holds it: `26`, `18.5` — no sign and no thousands comma. */
export function enCaja(centavos: number): string {
  return formatDecimal(centavos, SCALE.money).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}

/** What a box keeps of what is typed: figures, their point and their commas, which `parsePesos` reads. */
export function soloCifras(typed: string): string {
  return typed.replace(/[^\d.,]/g, '');
}

/** One box typed in. Back to the price it had, or emptied, the product is no longer changed. */
export function conCambio(cambios: Cambios, entry: CatalogEntry, typed: string): Cambios {
  const { [entry.id]: _antes, ...otros } = cambios;
  const texto = soloCifras(typed);
  return entry.centavos !== null && texto === enCaja(entry.centavos) ? otros : { ...otros, [entry.id]: texto };
}

const PESO = 100;
/** From here a price ends in whole pesos; under it, in halves (the page the owner approved). */
const ENTEROS_DESDE = 20 * PESO;

function redondo(centavos: number): number {
  const paso = centavos < ENTEROS_DESDE ? PESO / 2 : PESO;
  return Math.max(PESO / 2, divRoundHalfUpAwayFromZero(centavos, paso) * paso);
}

/**
 * How much they all move: hundredths of a peso, or of a point. ⚠️ No percentage is in thousands: *12,500* there is a figure in
 * doubt, and is refused.
 */
export function cuantoSeMueve(typed: string, medida: Medida): number | null {
  if (medida === 'porciento' && /,\d{3}/.test(typed)) return null;
  const cuanto = parsePesos(typed);
  return cuanto === 0 ? null : cuanto;
}

/**
 * Every price in view moved by the same percentage or the same pesos, into its box and no further:
 * she sees them all before saving. ⚠️ FROM THE PRICE THE SHOP HAS and not from the box, so asking
 * twice is asking once. A product with no price has nothing to move and stays as it is.
 */
export function moverTodos(
  cambios: Cambios,
  entries: readonly CatalogEntry[],
  sentido: Sentido,
  medida: Medida,
  typed: string,
): Cambios {
  const cuanto = cuantoSeMueve(typed, medida);
  if (cuanto === null) return cambios;
  let sale = cambios;
  for (const entry of entries) {
    if (entry.centavos === null) continue;
    const mueve = medida === 'porciento' ? divRoundHalfUpAwayFromZero(entry.centavos * cuanto, 100 * PESO) : cuanto;
    const nuevo = redondo(sentido === 'subir' ? entry.centavos + mueve : entry.centavos - mueve);
    sale = conCambio(sale, entry, enCaja(nuevo));
  }
  return sale;
}

export interface PorGuardar {
  /** The prices a save would send. */
  readonly lista: readonly { readonly id: string; readonly draft: PriceDraft }[];
  /** The products whose box does not hold a price: it says so, and nothing is saved until it does. */
  readonly ilegibles: ReadonlySet<string>;
}

/** ⚠️ An empty box is a box left alone, as on the phone's sheet: it never takes a price away. */
export function porGuardar(
  cambios: Cambios,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
  workspaceId: string,
  today: string,
): PorGuardar {
  const lista: { id: string; draft: PriceDraft }[] = [];
  const ilegibles = new Set<string>();
  for (const entry of entries) {
    const typed = cambios[entry.id];
    if (typed === undefined) continue;
    const plan = pricePlan({ workspaceId, entry, typed, factors, today });
    if (plan.kind === 'unreadable') ilegibles.add(entry.id);
    if (plan.kind === 'set') lista.push({ id: entry.id, draft: plan.draft });
  }
  return { lista, ilegibles };
}

/** The last cost of every product, without IVA as its own page says it (`lastCostOf`). */
export const LAST_COST_COLUMNS = 'variant_id,day,price:purchase_price_last_net::text';

export function lastCostsKey(since: string): readonly unknown[] {
  return ['prices', 'last-costs', since];
}

/** The deliveries that are read: the same six months as Números' *lo que más subió*. */
export const costsSince = risesSince;

/** Product → what its last delivery cost, centavos per price unit. */
export function ultimosCostos(
  rows: readonly RiseRow[] | null | undefined,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
): ReadonlyMap<string, number> {
  const porProducto = new Map<string, RiseRow[]>();
  for (const row of rows ?? []) {
    const suyas = porProducto.get(row.variant_id);
    if (suyas === undefined) porProducto.set(row.variant_id, [row]);
    else suyas.push(row);
  }
  const costos = new Map<string, number>();
  for (const entry of entries) {
    const ultimo = pointsFrom(porProducto.get(entry.id) ?? [], entry.priceUnit, factors)?.at(-1);
    if (ultimo !== undefined) costos.set(entry.id, ultimo.centavos);
  }
  return costos;
}

/** Product → what it sold this week, in centavos. */
export function vendidoEstaSemana(days: readonly SoldDay[], today: string): ReadonlyMap<string, number> {
  const semana = bucketOf(today, 'semana');
  const suma = new Map<string, number>();
  for (const one of days) {
    if (bucketOf(one.day, 'semana') === semana) suma.set(one.variantId, (suma.get(one.variantId) ?? 0) + one.centavos);
  }
  return suma;
}
