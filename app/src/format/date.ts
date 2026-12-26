// ============================================================================
// WHEN A CODE STOPS WORKING, AS A SHOPKEEPER READS IT. Plan task 5b-ii-b-1, and
// the second thing this app renders that has a right answer and a wrong one —
// `mxn.ts` was the first, and this file is beside it for that reason.
//
// ⚠️ IT RENDERS. IT DOES NOT COMPUTE A DEADLINE. `0028` sets `expires_at` to
// `now() + interval '7 days'` and RETURNS it, so what appears on screen is the
// timestamp the database chose. Computing "seven days from now" on the phone
// would be a second opinion about a value the server already holds, and the two
// disagree the moment a clock does.
//
// ⚠️⚠️ AND IT DOES NOT TOUCH `Intl.DateTimeFormat`, WHICH IS NOT CAUTION — IT IS
// THIS APP'S OWN SCAR. `mxn.ts`'s header records it at length: the first
// spelling of the money formatter used `Intl.NumberFormat.formatToParts`, all
// twenty-six of its assertions were green under node, and it CRASHED THE APP ON
// LAUNCH on the owner's iPhone 15 — `TypeError: undefined is not a function`,
// an uncaught exception that terminates the process. Hermes ships a partial
// ICU. `Intl.DateTimeFormat` is in the same family, a node suite would tell us
// exactly as little about it, and the way to find out is a device rather than an
// argument.
//
// ⚠️ SO THE MONTH NAMES ARE A TABLE IN `@/strings`, WHICH `R4` WOULD REQUIRE
// ANYWAY — every Spanish literal a person reads lives there. That costs this
// file the property `mxn.ts` fought for, where C12.2's separators stay a
// MEASUREMENT of ICU rather than an assertion; nothing about a date is fixed by
// a C-constraint, so there is no equivalent claim to keep honest. What is left
// is arithmetic on a `Date`, which Hermes has.
//
// ⚠️ THE DEVICE'S OWN TIMEZONE, DELIBERATELY. `expires_at` is `timestamptz`; the
// person reading it is holding the phone in the shop, and "the 25th" means her
// 25th. This is NOT `4d-i`'s ruling about product expiry resolving in the
// store's local day — that one governs what the LEDGER stores and had to be
// pinned to a store, and this governs a sentence on a screen.
// ============================================================================

import { ES } from '@/strings';

/**
 * A day a shopkeeper can act on — `25 de septiembre`.
 *
 * ⚠️ NO YEAR, AND THAT IS A CHOICE ABOUT THIS VALUE RATHER THAN ABOUT DATES. An
 * invite lives seven days (`0028`), so the year is noise on every day of its
 * life except the few where it would be the only thing that disambiguates — and
 * on those the month has changed too. A year on screen is a word that is wrong
 * to read aloud fifty-one weeks out of fifty-two.
 *
 * ⚠️ NO TIME EITHER. The expiry has one, to the second, and saying it would
 * invite a shopkeeper to cut it fine on a value she cannot act on precisely —
 * she is not going to hand over a code at 14:32. The date is the actionable
 * half, and it ROUNDS THE WRONG WAY ON PURPOSE: the code dies partway through
 * the day named, never after it, so a person who treats the date as a deadline
 * is early rather than late.
 *
 * ⚠️ `null` FOR ANYTHING IT CANNOT READ, never a rendered `NaN`. The caller
 * omits the line. A screen that says *"expira el NaN de undefined"* is worse
 * than a screen that says nothing about expiry, because the first one is the app
 * visibly broken in front of the one person who cannot tell whether the rest of
 * it worked.
 */
export function formatExpiry(iso: string | null | undefined): string | null {
  if (typeof iso !== 'string' || iso.trim() === '') return null;

  const at = new Date(iso);
  const time = at.getTime();
  // ⚠️ `Number.isNaN` AND NOT `isNaN`: the global coerces, so `isNaN(undefined)`
  // is true for the wrong reason and a future edit passing something odd would
  // get the right answer by accident.
  if (Number.isNaN(time)) return null;

  const month = ES.dates.months[at.getMonth()];
  if (month === undefined) return null;

  return ES.dates.dayOfMonth(at.getDate(), month);
}

/**
 * How long somebody has been waiting, as an approver reads it — `Pidió hoy`,
 * `Pidió ayer`, `Pidió hace 3 días`. Plan task `5b-iii-d-1`.
 *
 * ⚠️⚠️ IT RENDERS ELAPSED WHOLE DAYS, NOT HOURS, AND IT IS THE DEVICE'S OWN
 * CLOCK. That is a weaker instrument than `formatExpiry` above, which renders a
 * timestamp the DATABASE chose and computes nothing — and the difference is
 * named here rather than left to be discovered. "How long has she been waiting"
 * has no server-side answer to render: `0037` returns `requested_at` and not an
 * age, because an age computed at `select` time is stale by the time it is
 * drawn. So this subtracts, and the subtraction uses the phone's clock.
 *
 * ⚠️ WHICH IS SAFE HERE FOR A REASON IT IS NOT SAFE ELSEWHERE. `0027` refuses a
 * client-side deadline, and this is not one: nothing is decided by this string.
 * An approver reads it to tell "she asked while I was serving somebody" from
 * "she asked last week and I forgot" — and a phone whose clock is a day out
 * makes that sentence a day wrong, never makes an approval fail. The row itself
 * is `0037`'s to include or drop, on the server's clock, and an expired one is
 * simply absent.
 *
 * ⚠️ WHOLE DAYS AND NOT HOURS, because `hace 14 horas` invites an approver to
 * treat it as precise and there is nothing precise to treat. The granularity is
 * the one she acts on: today, yesterday, or a number of days she is overdue by.
 *
 * ⚠️ THE DAYS ARE CALENDAR DAYS IN THE DEVICE'S TIMEZONE, not 24-hour blocks —
 * `formatExpiry`'s rule, and for its reason. A request made at 23:50 last night
 * is *ayer* at 00:10 this morning, which is what a person standing in the shop
 * means by yesterday. A 24-hour block would call it *hoy* for another day.
 *
 * ⚠️ A CLOCK BEHIND THE SERVER'S READS AS `hoy` RATHER THAN AS A NEGATIVE
 * NUMBER. It is the same absorption `formatExpiry` makes for an unparseable
 * value: we do the bookkeeping, and `Pidió hace -1 días` is the app visibly
 * broken in front of the one person who cannot tell whether the rest of it
 * worked.
 *
 * ⚠️ `null` FOR ANYTHING IT CANNOT READ, and the caller omits the line — the
 * rule `formatExpiry` set. An entry with no waiting line is still an entry with
 * an address on it, which is the half the approver acts on.
 *
 * ⚠️ `now` IS AN ARGUMENT SO THE SUITE CAN HOLD IT STILL. A function that read
 * `Date.now()` itself would be one whose assertions change meaning at midnight,
 * which is `mxn.ts`'s recorded standard for anything with a right answer.
 */
export function formatWaiting(iso: string | null | undefined, now: Date = new Date()): string | null {
  const days = calendarDaysSince(iso, now);
  if (days === null) return null;
  if (days <= 0) return ES.dates.waiting.today;
  if (days === 1) return ES.dates.waiting.yesterday;
  return ES.dates.waiting.daysAgo(days);
}

/**
 * When Comprar's prefilled cost was paid — `Anterior · hoy`, `Anterior · ayer`,
 * `Anterior · hace 12 días`. Round 4 of `8g`, the owner's card grid of
 * 2026-10-16. `formatWaiting`'s rules, word for word: calendar days in the
 * device's timezone, a clock behind the server's reads as `hoy`, and the phone's
 * clock is safe because nothing is decided by the sentence.
 *
 * ⚠️ AN UNREADABLE OR MISSING DATE IS `Anterior` ALONE AND NOT `null`: the box
 * still holds the last cost, and the caption still says where it came from.
 */
export function formatLastBought(iso: string | null | undefined, now: Date = new Date()): string {
  const days = calendarDaysSince(iso, now);
  if (days === null) return ES.buy.lastBought.undated;
  if (days <= 0) return ES.buy.lastBought.today;
  if (days === 1) return ES.buy.lastBought.yesterday;
  return ES.buy.lastBought.daysAgo(days);
}

/**
 * ⚠️ `14.3`: THE SAME DATE ON A COMPRAR TILE, SHORT — `Hoy`, `Ayer`, `Hace 12 días`.
 * A tile is about a hundred points wide at *Normal* on Android and *Anterior ·
 * hace 2 días* was cut mid-word there (seen on the emulator at both sizes; Android
 * does not shrink it). The tag right above it is the cost, so the line says only
 * when; the pad still says `formatLastBought`'s whole sentence beside its box.
 * An unreadable date is `Anterior` alone, as there.
 */
export function formatLastBoughtShort(iso: string | null | undefined, now: Date = new Date()): string {
  const days = calendarDaysSince(iso, now);
  if (days === null) return ES.buy.lastBought.undated;
  if (days <= 0) return ES.buy.tile.today;
  if (days === 1) return ES.buy.tile.yesterday;
  return ES.buy.tile.daysAgo(days);
}

/** Whole calendar days from `iso` to `now` in the device's timezone, or `null`. */
function calendarDaysSince(iso: string | null | undefined, now: Date): number | null {
  if (typeof iso !== 'string' || iso.trim() === '') return null;

  const at = new Date(iso);
  if (Number.isNaN(at.getTime()) || Number.isNaN(now.getTime())) return null;

  // Midnight-to-midnight in the device's own timezone, so the difference counts
  // calendar days and never fractions of one.
  const then = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((today - then) / 86400000);
}

/**
 * A LEDGER DAY, SPLIT INTO THE THREE PIECES A TABLE HEADING PUTS ON THREE
 * LINES — `24`, `septiembre`, `2026`. Plan task `5g-iii-a`.
 *
 * ⚠️⚠️ IT TAKES A `YYYY-MM-DD` STRING AND NEVER TOUCHES `Date`, AND THAT IS THE
 * WHOLE REASON IT IS A SECOND FUNCTION RATHER THAN A FLAG ON `formatExpiry`.
 * `CostPoint.day` is `occurred_at.slice(0, 10)` — a label Postgres already chose,
 * in UTC, for a row the database already assigned to a day. Handing it to
 * `new Date(…)` reinterprets it: `new Date('2026-09-24').getDate()` is **23** on
 * this project's Mac (UTC−6) and **24** on `ubuntu-latest` (UTC), **measured, not
 * argued** — so a `Date` here would print a column heading that disagrees with
 * the ledger, for a reader holding a PDF who can check neither.
 * ⚠️ `formatExpiry` above wants the opposite and says so: it renders a
 * `timestamptz` for the person holding the phone, so the DEVICE's timezone is
 * right there and wrong here. **Two values, two rules, one file.**
 *
 * ⚠️ IT IS ALSO WHY THIS IS TZ-INDEPENDENT BY CONSTRUCTION RATHER THAN BY A
 * PINNED `TZ`. A suite that fixed `process.env.TZ` would prove the assertion and
 * not the code — the shape [[local-time-tests-need-a-pinned-tz]] records, met by
 * removing the dependency instead of by pinning the machine.
 *
 * ⚠️ THE MONTH NAME IS `ES.dates.months`, WHICH ALREADY EXISTED. `R4` would
 * require it anyway, and the point worth writing down is that this needed no new
 * Spanish word at all: the app has one answer to *what is this month called* and
 * a second table of abbreviations would have been a second one.
 *
 * ⚠️ THE DAY IS NOT ZERO-PADDED — `formatExpiry`'s rule, for its reason: nobody
 * writes *el 05 de mayo*. The YEAR is returned as the four characters the ledger
 * sent, untouched.
 *
 * ⚠️ `null` FOR ANYTHING IT CANNOT READ, and the caller falls back to the raw
 * label rather than to a rendered `NaN` — `formatExpiry`'s rule again.
 */
export interface LedgerDay {
  /** The day of the month, unpadded, as a string ready to print. */
  readonly day: string;
  /** The month's own name, from `ES.dates.months`. */
  readonly month: string;
  /** Four characters, verbatim from the ledger's label. */
  readonly year: string;
}

export function formatLedgerDay(day: string | null | undefined): LedgerDay | null {
  if (typeof day !== 'string') return null;
  // ⚠️ THE SHAPE IS CHECKED BEFORE ANY SLICE IS TRUSTED. `'2026-9-4'` slices
  // into pieces that all look plausible and name the wrong month.
  if (!/^\d{4}-\d{2}-\d{2}/.test(day)) return null;

  const year = day.slice(0, 4);
  const month = Number(day.slice(5, 7));
  const numeral = Number(day.slice(8, 10));

  const name = ES.dates.months[month - 1];
  if (name === undefined) return null;
  // ⚠️ A ZERO MONTH INDEXES `months[-1]`, which is `undefined` and caught above;
  // a zero DAY indexes nothing, so it is refused here on its own.
  if (numeral < 1 || numeral > 31) return null;

  return { day: String(numeral), month: name, year };
}

// ----------------------------------------------------------------------------
// ⚠️ `8l` — DESPERDICIO'S DAYS: a pickup day, an expiry, the day something was
// thrown away. All three are `YYYY-MM-DD` labels of the SHOP's day, so this is
// `formatLedgerDay`'s rule: arithmetic on the label at noon UTC, never a `Date`
// read in the device's timezone — TZ-independent by construction.
// ----------------------------------------------------------------------------

const DAY_SHAPE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const DAY_MS = 86_400_000;

function noonOf(day: string): number | null {
  const match = DAY_SHAPE.exec(day);
  if (match === null) return null;
  const at = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return Number.isNaN(at) ? null : at;
}

/** `day` moved by `n` calendar days, or `null` for anything it cannot read. */
export function addDays(day: string, n: number): string | null {
  const at = noonOf(day);
  if (at === null) return null;
  return new Date(at + n * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `today` to `day` — `1` is tomorrow, `-1` yesterday. */
export function daysFrom(today: string, day: string): number | null {
  const a = noonOf(today);
  const b = noonOf(day);
  if (a === null || b === null) return null;
  return Math.round((b - a) / DAY_MS);
}

/** ⚠️ The weekday's own name — `ES.dates.weekdays`, Sunday first like `Date`. */
function weekdayOf(day: string): string | null {
  const at = noonOf(day);
  if (at === null) return null;
  return ES.dates.weekdays[new Date(at).getUTCDay()] ?? null;
}

function capitalised(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * A pickup-day tile, as the drawing has it — `HOY` over `16`, `MAÑ` over `17`,
 * `SÁB` over `18`. ⚠️ THE THREE LETTERS ARE THE WORD'S OWN FIRST THREE, the
 * months' rule above: no second table of abbreviations.
 */
export function formatDayTile(day: string, today: string): { top: string; num: string } | null {
  const away = daysFrom(today, day);
  const weekday = weekdayOf(day);
  if (away === null || weekday === null) return null;
  const top = away === 0 ? ES.dates.relative.today : away === 1 ? ES.dates.relative.tomorrow : weekday;
  return { top: top.slice(0, 3).toUpperCase(), num: String(Number(day.slice(8, 10))) };
}

/**
 * A pickup day in a sentence — `Mañana viernes 17` (`long`) or `Mañana`,
 * `Lun 13` (short). Today and tomorrow by name, every other day by weekday.
 */
export function formatPickupDay(day: string, today: string, long = false): string {
  const away = daysFrom(today, day);
  const weekday = weekdayOf(day);
  if (away === null || weekday === null) return day;
  const num = String(Number(day.slice(8, 10)));
  const near = away === 0 ? ES.dates.relative.today : away === 1 ? ES.dates.relative.tomorrow : null;
  if (long) return near === null ? `${capitalised(weekday)} ${num}` : `${near} ${weekday} ${num}`;
  return near ?? `${capitalised(weekday.slice(0, 3))} ${num}`;
}

/**
 * A moment as a sentence reads it, on this device's clock: *hoy* and *9:12*, *ayer*, or
 * *el 20 oct*. `null` for anything unreadable.
 */
export function formatMoment(iso: string | null, now: Date = new Date()): { readonly dia: string; readonly hora: string } | null {
  const days = calendarDaysSince(iso, now);
  if (iso === null || days === null) return null;
  const at = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const near = days <= 0 ? ES.dates.relative.today : days === 1 ? ES.dates.relative.yesterday : null;
  const ledger = formatLedgerDay(day);
  return {
    dia: near?.toLowerCase() ?? (ledger === null ? day : ES.dates.onDay(`${ledger.day} ${ledger.month.slice(0, 3)}`)),
    hora: `${at.getHours()}:${two(at.getMinutes())}`,
  };
}

/** `09:45` as a person writes it — `9:45`. */
export function formatClock(time: string): string {
  return /^0[0-9]:/.test(time) ? time.slice(1) : time;
}

/**
 * An expiry as a chip or a row reads it — `Hoy`, `Ayer`, `Antier`, `Mañana`,
 * else `20 oct`. ⚠️ `null` is *sin fecha*, and says so.
 */
export function formatExpiryDay(day: string | null, today: string): string {
  if (day === null) return ES.dates.noDate;
  const away = daysFrom(today, day);
  if (away === 0) return ES.dates.relative.today;
  if (away === 1) return ES.dates.relative.tomorrow;
  if (away === -1) return ES.dates.relative.yesterday;
  if (away === -2) return ES.dates.relative.dayBefore;
  const ledger = formatLedgerDay(day);
  return ledger === null ? day : `${ledger.day} ${ledger.month.slice(0, 3)}`;
}

/**
 * One month of `Otra…`'s calendar — Monday first, as a Mexican wall calendar
 * is printed. `cells` are days, `null` for a blank before the first day shown.
 */
export interface CalendarMonth {
  readonly key: string;
  readonly title: string;
  readonly cells: readonly (string | null)[];
}

/**
 * Every day from `from` to `to`, grouped by month, each month's first cell
 * under its own weekday. ⚠️ A blank, never a day outside the range: what the
 * calendar does not offer it does not draw.
 */
export function calendarMonths(from: string, to: string): readonly CalendarMonth[] {
  const span = daysFrom(from, to);
  if (span === null || span < 0) return [];
  const months: { key: string; title: string; cells: (string | null)[] }[] = [];
  for (let i = 0; i <= span; i += 1) {
    const day = addDays(from, i);
    const at = day === null ? null : noonOf(day);
    if (day === null || at === null) return [];
    const key = day.slice(0, 7);
    let month = months[months.length - 1];
    if (month === undefined || month.key !== key) {
      const name = ES.dates.months[Number(day.slice(5, 7)) - 1] ?? '';
      month = { key, title: ES.dates.monthTitle(name, day.slice(0, 4)), cells: [] };
      const lead = (new Date(at).getUTCDay() + 6) % 7;
      for (let b = 0; b < lead; b += 1) month.cells.push(null);
      months.push(month);
    }
    month.cells.push(day);
  }
  return months;
}

/** The calendar's column heads, Monday first — `L M M J V S D`. */
export function weekdayInitials(): readonly string[] {
  const w = ES.dates.weekdays;
  return [...w.slice(1), w[0] ?? ''].map((d) => d.charAt(0).toUpperCase());
}
