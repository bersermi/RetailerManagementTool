// ============================================================================
// THE PICKUP WINDOW — WHEN NEIGHBOURS MAY COME FOR WHAT SHE PUBLISHED. Plan task
// `10.4b-iv-a`.
//
// ⚠️ THE DATABASE'S RULE, AND THE FORM NEVER SENDS A WINDOW IT WOULD REFUSE
// (`publish_listing`, `0072`): one that has not ended, starts within a day and
// lasts at most twelve hours. The wheels (`10.9o`) turn by a quarter of an hour
// and come back to the nearest moment that rule takes, so the refusal is out of
// reach — except by time passing while the form stays open, which `checkVentana`
// catches at *Publicar*.
//
// ⚠️ IN THE PHONE'S OWN TIME. The phone is in her kitchen, so its clock and its
// zone are the kitchen's — Wera's rule, the device's clock is the shop's day.
// Quarters and days are LOCAL (`new Date(y, m, d, h, min)`) and the database is
// sent the instant (`toISOString`). `test/ventana.test.ts` pins
// `America/Mexico_City` and asserts the pin took: the Mac is UTC−6, CI is UTC,
// and a local-time boundary checked under UTC proves nothing.
//
// ⚠️ NO NATIVE TIME PICKER: none is in this app's build, and adding one moves its
// runtime, so no update would carry it. *Día · Hora · Minutos* is this app's own
// wheel (`@/ui/Rueda`, `10.9o` — the owner's ask of 2026-12-12; until then two
// rows of − and +, a quarter a tap).
// ============================================================================

import { ES } from '@/strings';

/** From one option of the minutes' wheel to the next. */
export const STEP_MINUTES = 15;
const STEP_MS = STEP_MINUTES * 60_000;

/** The longest window `publish_listing` takes. */
export const LONGEST_MS = 12 * 60 * 60_000;

/** How far ahead a window may start (`publish_listing`). */
export const AHEAD_MS = 24 * 60 * 60_000;

/** A window's length when the form opens: an hour, the drawing's *17:30–18:30*. */
export const FIRST_LENGTH_MS = 60 * 60_000;

/** A pickup window, as two instants. */
export interface Ventana {
  readonly start: Date;
  readonly end: Date;
}

/** The quarter hour `at` falls in — 16:40 is in 16:30's. Local. */
export function quarterOf(at: Date): Date {
  const minutes = Math.floor(at.getMinutes() / STEP_MINUTES) * STEP_MINUTES;
  return new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), minutes);
}

/** The first quarter hour after `at` — 16:40 → 16:45, and 16:45 sharp → 17:00. */
export function quarterAfter(at: Date): Date {
  return new Date(quarterOf(at).getTime() + STEP_MS);
}

/** The window the form opens with: from the next quarter hour, for an hour. */
export function firstVentana(now: Date): Ventana {
  const start = quarterAfter(now);
  return { start, end: new Date(start.getTime() + FIRST_LENGTH_MS) };
}

/**
 * ⚠️ THE EARLIEST START IS THE QUARTER NOW IS IN — a window already open: at
 * 16:40, *desde 16:30* means *ya pueden pasar*. The database takes any start as
 * long as the window has not ended.
 */
function earliestStart(now: Date): number {
  return quarterOf(now).getTime();
}

/** The latest start: the last quarter hour within a day of now. */
function latestStart(now: Date): number {
  return quarterOf(new Date(now.getTime() + AHEAD_MS)).getTime();
}

/** The earliest end: a quarter after the start, and after now. */
function earliestEnd(v: Ventana, now: Date): number {
  return Math.max(v.start.getTime() + STEP_MS, quarterAfter(now).getTime());
}

/** The latest end: twelve hours after the start. */
function latestEnd(v: Ventana): number {
  return v.start.getTime() + LONGEST_MS;
}

/** Which of the window's two hours a wheel moves. */
export type Extremo = 'desde' | 'hasta';

/** The first and the last moment an hour may be, now — both on a quarter. */
export interface Limites {
  readonly min: number;
  readonly max: number;
}

export function limitesDe(cual: Extremo, v: Ventana, now: Date): Limites {
  if (cual === 'desde') return { min: earliestStart(now), max: latestStart(now) };
  return { min: earliestEnd(v, now), max: latestEnd(v) };
}

/** The quarters an hour may be, by day: a computer's two lists (`@/ui/HorarioAncho`). */
export function cuartosDe(cual: Extremo, v: Ventana, now: Date): Date[][] {
  const { min, max } = limitesDe(cual, v, now);
  const dias: Date[][] = [];
  for (let at = min; at <= max; at += STEP_MINUTES * 60_000) {
    const cuarto = new Date(at);
    const ultimo = dias.at(-1);
    if (ultimo !== undefined && daysFrom(ultimo[0], cuarto) === 0) ultimo.push(cuarto);
    else dias.push([cuarto]);
  }
  return dias;
}

/** The nearest moment within the limits. */
function traer(at: number, { min, max }: Limites): number {
  return Math.min(max, Math.max(min, at));
}

/** The window from `at`, or from the nearest moment it may start — with its length kept, as a calendar does. */
export function conDesde(v: Ventana, at: Date, now: Date): Ventana {
  const start = traer(at.getTime(), limitesDe('desde', v, now));
  return { start: new Date(start), end: new Date(start + (v.end.getTime() - v.start.getTime())) };
}

/** The window until `at`, or until the nearest moment it may end. */
export function conHasta(v: Ventana, at: Date, now: Date): Ventana {
  return { start: v.start, end: new Date(traer(at.getTime(), limitesDe('hasta', v, now))) };
}

/**
 * ⚠️ THE WINDOW A WHEEL OPENS ON: hers — unless it ended while the form stood open, and then the same length from now, so
 * turning either wheel always gets her out of it.
 */
export function ventanaDeHoy(v: Ventana, now: Date): Ventana {
  return v.end.getTime() <= now.getTime() ? conDesde(v, v.start, now) : v;
}

/** The hours and the quarters of the wheels. */
export const HORAS: readonly number[] = Array.from({ length: 24 }, (_, h) => h);
export const CUARTOS: readonly number[] = [0, 15, 30, 45];

/** Where the three wheels stand: the day among `diasEntre`'s, the hour, and the quarter by its place in `CUARTOS`. */
export interface Posicion {
  readonly dia: number;
  readonly hora: number;
  readonly cuarto: number;
}

/** The days the limits touch, each at its midnight: *Hoy* and *Mañana*, at most. */
export function diasEntre({ min, max }: Limites): Date[] {
  const dias: Date[] = [];
  const desde = new Date(min);
  for (let n = 0; ; n += 1) {
    const dia = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + n);
    if (dia.getTime() > max) return dias;
    dias.push(dia);
  }
}

export function posicionDe(at: Date, dias: readonly Date[]): Posicion {
  const dia = dias.findIndex((d) => daysFrom(d, at) === 0);
  return { dia: Math.max(0, dia), hora: at.getHours(), cuarto: Math.floor(at.getMinutes() / STEP_MINUTES) };
}

export function momentoDe(p: Posicion, dias: readonly Date[]): Date {
  const d = dias[p.dia];
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), p.hora, CUARTOS[p.cuarto]);
}

const cabeEn = (at: Date, { min, max }: Limites) => at.getTime() >= min && at.getTime() <= max;

/**
 * ⚠️ THE 1 AFTER THE 20 IS TOMORROW'S: an hour or a quarter turned to that does not fit on the day the wheel says, and
 * fits on another, takes that day with it. Only for the end — the start may be any hour of a whole day, and which day is
 * hers to say. Where no day takes it the wheels stay, and `conHasta` brings them to the nearest that fits.
 */
export function alGirarLaHora(cual: Extremo, p: Posicion, dias: readonly Date[], limites: Limites): Posicion {
  if (cual === 'desde' || cabeEn(momentoDe(p, dias), limites)) return p;
  const dia = dias.findIndex((_, i) => cabeEn(momentoDe({ ...p, dia: i }, dias), limites));
  return dia < 0 ? p : { ...p, dia };
}

/** Whether any quarter of an hour fits where the wheels stand — the end's, on whichever day takes it. */
export function cabeLaHora(cual: Extremo, p: Posicion, hora: number, dias: readonly Date[], limites: Limites): boolean {
  return CUARTOS.some((_, cuarto) => cabeElCuarto(cual, { ...p, hora }, cuarto, dias, limites));
}

/** Whether a quarter fits at the hour where the wheels stand. */
export function cabeElCuarto(cual: Extremo, p: Posicion, cuarto: number, dias: readonly Date[], limites: Limites): boolean {
  return cabeEn(momentoDe(alGirarLaHora(cual, { ...p, cuarto }, dias, limites), dias), limites);
}

/** What `publish_listing` would refuse in a window at this moment (all `22023`). */
export type VentanaIssue = 'backwards' | 'ended' | 'tooFar' | 'tooLong';

/** The first thing wrong with a window now, in the database's terms, or `null`. */
export function checkVentana(v: Ventana, now: Date): VentanaIssue | null {
  const start = v.start.getTime();
  const end = v.end.getTime();
  if (end <= start) return 'backwards';
  if (end <= now.getTime()) return 'ended';
  if (start > now.getTime() + AHEAD_MS) return 'tooFar';
  if (end - start > LONGEST_MS) return 'tooLong';
  return null;
}

/**
 * *Repetir*'s window: a past window's hours again, whole days later — the first
 * time they have not ended. ⚠️ TODAY IF IT IS STILL AHEAD OR OPEN, TOMORROW
 * OTHERWISE: the cafetería that bags the same thing every evening at 19:30
 * repeats yesterday's at 19:00 and gets today's. Never more than a day ahead,
 * because a window that ended today starts again tomorrow before this hour.
 */
export function repeatVentana(start: Date, end: Date, now: Date): Ventana {
  const length = Math.min(LONGEST_MS, Math.max(STEP_MS, end.getTime() - start.getTime()));
  for (let days = 0; days < 3; days += 1) {
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, start.getHours(), start.getMinutes());
    if (next.getTime() + length > now.getTime()) return { start: next, end: new Date(next.getTime() + length) };
  }
  return firstVentana(now);
}

/** Calendar days from `now`'s day to `at`'s, in the phone's zone: 0 today, 1 tomorrow, −1 yesterday. */
export function daysFrom(now: Date, at: Date): number {
  const from = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const to = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  return Math.round((to - from) / 86_400_000);
}

/** `17:00`, `9:45` — Wera's clock (`formatClock`): twenty-four hours, no leading zero. */
export function clockOf(at: Date): string {
  return `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/** The day as she says it — *Hoy*, *Mañana*, *Ayer*, else *Lun 27* (Wera's short pickup day). */
export function dayOf(at: Date, now: Date): string {
  const away = daysFrom(now, at);
  if (away === 0) return ES.fechas.hoy;
  if (away === 1) return ES.fechas.manana;
  if (away === -1) return ES.fechas.ayer;
  return ES.fechas.dia(ES.fechas.dias[at.getDay()], at.getDate());
}

/** One time with its day — *Hoy 17:00*. */
export function momentOf(at: Date, now: Date): string {
  return ES.fechas.momento(dayOf(at, now), clockOf(at));
}

/**
 * A window in one phrase — *Hoy · 17:00 a 18:00*, Wera's slot (`slotShort`). A
 * window that crosses midnight names the end's day too: *Hoy · 22:00 a mañana 1:00*.
 */
export function slotOf(v: Ventana, now: Date): string {
  const sameDay = daysFrom(v.start, v.end) === 0;
  const end = sameDay ? clockOf(v.end) : ES.fechas.momento(dayOf(v.end, now).toLowerCase(), clockOf(v.end));
  return ES.fechas.horario(dayOf(v.start, now), clockOf(v.start), end);
}
