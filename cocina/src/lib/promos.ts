import { apiErrorMessage } from '@/api/errors';
import type { Promo, Regla } from '@/api/promos';
import { formatMXN } from '@/format/mxn';
import { TODOS, cuandoTexto, delMes, sonTodos } from '@/lib/promociones';
import type { Dia } from '@/api/promociones';
import { ES } from '@/strings';

// ============================================================================
// WHAT A PROMOTION TAKES OFF AN ACCOUNT, PURE. Card wera-mx/pendientes E3-12, on `0127` (`@/api/promos`). `test/promos.test.ts`
// pins it, against the figures `supabase/tests/0127_…` proves.
//
// ⚠️ ONE PER ORDER, so two never add up; the one that takes the most off goes first, and she may choose another or none.
// ⚠️ THE SAME SUM AS `servicio.promo_off`: the phone draws what the database will answer, and with no signal it is what was
// charged.
// ============================================================================

/** What of a line it is counted from. Centavos. */
export interface Contado {
  readonly precio: number;
  readonly cantidad: number;
  /** Its choices counted. */
  readonly total: number;
}

/**
 * Centavos off the lines that count. ⚠️ THE DEAREST IS PAID: the units in a row by price, every second (or third) is the
 * gift, and what was chosen on it is always paid. A part is rounded to whole pesos, as every discount.
 */
export function quitaDe(regla: Regla, renglones: readonly Contado[]): number {
  const total = renglones.reduce((suma, r) => suma + r.total, 0);
  if (regla.tipo === 'pesos') return Math.min(total, regla.valor ?? 0);
  if (regla.tipo === 'porciento') return regla.valor === 100 ? total : Math.min(total, Math.round((total * (regla.valor ?? 0)) / 10_000) * 100);
  const cada = regla.tipo === '2x1' ? 2 : 3;
  let van = 0;
  let quita = 0;
  for (const r of [...renglones].sort((a, b) => b.precio - a.precio)) {
    quita += r.precio * (Math.floor((van + r.cantidad) / cada) - Math.floor(van / cada));
    van += r.cantidad;
  }
  return quita;
}

const dosCifras = (n: number): string => String(n).padStart(2, '0');

/** Whether a dish asked for at a moment counts: its dishes, days, hours and last day. ⚠️ `servicio.promo_counts`. */
export function cuenta(p: Promo, platillo: string | null, en: Date): boolean {
  if (p.platillos !== null && (platillo === null || !p.platillos.includes(platillo))) return false;
  const dia = en.getDay() === 0 ? 7 : en.getDay();
  if (p.dias !== null && !p.dias.includes(dia)) return false;
  const minuto = en.getHours() * 60 + en.getMinutes();
  if (p.horas !== null && (minuto < p.horas.desde || minuto >= p.horas.hasta)) return false;
  return p.hasta === null || `${en.getFullYear()}-${dosCifras(en.getMonth() + 1)}-${dosCifras(en.getDate())}` <= p.hasta;
}

/** One on an account, with what it takes off it. */
export interface PromoPuesta {
  readonly promo: Promo;
  readonly quita: number;
}

/** Those that take something off these lines now, the one that takes the most first. */
export function lasQueQuedan(promos: readonly Promo[], renglones: readonly (Contado & { readonly platillo: string | null })[], en: Date): readonly PromoPuesta[] {
  return promos
    .filter((p) => !p.terminada)
    .map((promo) => ({ promo, quita: quitaDe(promo, renglones.filter((r) => cuenta(promo, r.platillo, en))) }))
    .filter((x) => x.quita > 0)
    .sort((a, b) => b.quita - a.quita);
}

// ---- in words ----

/** *2×1*, *15% menos*, *$20 menos*. */
export function reglaTexto(r: Regla): string {
  if (r.tipo === 'porciento') return ES.promos.porciento(r.valor ?? 0);
  if (r.tipo === 'pesos') return ES.promos.pesos(formatMXN(r.valor ?? 0));
  return ES.promos.tipos[r.tipo];
}

/** The name written for her: *2×1 en Tacos*, *15% menos en 3 platillos*, *$20 menos*. Forty letters at most. */
export function nombreDePromo(r: Regla, platillos: readonly (string | undefined)[] | null): string {
  const regla = reglaTexto(r);
  if (platillos === null) return regla;
  const con = platillos.length === 1 && platillos[0] !== undefined ? ES.promos.en(regla, platillos[0]) : ES.promos.enVarios(regla, platillos.length);
  return con.length <= 40 ? con : `${con.slice(0, 39).trimEnd()}…`;
}

/** *Los martes, de 13:00 a 17:00 · hasta el 31 de enero*. */
export function cuandoDePromo(p: Pick<Promo, 'dias' | 'horas' | 'hasta'>): string {
  const dias = (p.dias ?? TODOS) as readonly Dia[];
  return [sonTodos(dias) && p.horas === null ? ES.promos.siempre : cuandoTexto(dias, p.horas), p.hasta === null ? null : ES.promos.hasta(delMes(p.hasta))].filter((x) => x !== null).join(' · ');
}

/** One refused, in words. */
export function promoErrorMessage(thrown: unknown): string {
  const code = typeof thrown === 'object' && thrown !== null ? (thrown as { code?: unknown }).code : undefined;
  if (code === '42501') return ES.promos.soloQuienLleva;
  if (code === 'TD029') return ES.promos.sonVeinte;
  if (code === 'TD024') return ES.promos.noDisponible;
  return apiErrorMessage(thrown);
}
