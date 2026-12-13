import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  AHEAD_MS,
  CUARTOS,
  HORAS,
  LONGEST_MS,
  STEP_MINUTES,
  alGirarLaHora,
  cabeElCuarto,
  cabeLaHora,
  checkVentana,
  clockOf,
  conDesde,
  conHasta,
  dayOf,
  daysFrom,
  diasEntre,
  firstVentana,
  limitesDe,
  momentOf,
  momentoDe,
  posicionDe,
  quarterAfter,
  quarterOf,
  repeatVentana,
  slotOf,
  ventanaDeHoy,
  type Extremo,
  type Ventana,
} from '@/lib/ventana';

// ============================================================================
// THE PICKUP WINDOW'S ARITHMETIC. Plan task `10.4b-iv-a`.
//
// ⚠️ EVERY CASE HERE IS A LOCAL-TIME BOUNDARY, and under UTC a local quarter, a
// local day and local midnight are UTC's — so a case that confused the two would
// pass. The zone is pinned to the kitchen's (`America/Mexico_City`, `0012`'s
// default for a store) and the first case asserts the pin took. Every local
// moment is built INSIDE its `it`, after the pin (a `describe`-scope `Date` is
// made before `beforeAll` runs). Run `TZ=UTC npx vitest run` to see CI's side.
//
// The database's own rule — a window that has not ended, starts within a day and
// lasts at most twelve hours — is `0072`'s; `test/listing.test.ts` holds this
// file's two limits to the migration's text.
// ============================================================================

const ZONE = 'America/Mexico_City';
let before: string | undefined;
beforeAll(() => {
  before = process.env.TZ;
  process.env.TZ = ZONE;
});
afterAll(() => {
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
});

/** A local moment in the kitchen's zone — month counted from 1, as she says it. */
const at = (y: number, mo: number, d: number, h: number, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s);
const span = (v: Ventana) => [clockOf(v.start), clockOf(v.end)];

describe('the zone the cases run in', () => {
  it('is Mexico City, six hours behind UTC, or nothing below means anything', () => {
    expect(new Date(2026, 9, 31, 12).getTimezoneOffset()).toBe(360);
    expect(at(2026, 10, 31, 17).toISOString()).toBe('2026-10-31T23:00:00.000Z');
  });
});

describe('quarters of an hour, in the kitchen’s time', () => {
  it('a moment is in the quarter it started in, and the next quarter is strictly after it', () => {
    expect(STEP_MINUTES).toBe(15);
    expect(quarterOf(at(2026, 10, 31, 16, 40, 30))).toEqual(at(2026, 10, 31, 16, 30));
    expect(quarterAfter(at(2026, 10, 31, 16, 40))).toEqual(at(2026, 10, 31, 16, 45));
    expect(quarterAfter(at(2026, 10, 31, 16, 45))).toEqual(at(2026, 10, 31, 17, 0));
    expect(quarterAfter(at(2026, 10, 31, 23, 50))).toEqual(at(2026, 11, 1, 0, 0));
  });

  it('the form opens on the next quarter, for an hour — the drawing’s 17:30–18:30 shape', () => {
    const v = firstVentana(at(2026, 10, 31, 16, 40));
    expect(v.start).toEqual(at(2026, 10, 31, 16, 45));
    expect(v.end).toEqual(at(2026, 10, 31, 17, 45));
  });
});

describe('turning Desde', () => {
  it('moves Hasta with it: the window keeps its length', () => {
    const now = at(2026, 10, 31, 16, 40);
    const v = conDesde(firstVentana(now), at(2026, 10, 31, 17), now);
    expect(span(v)).toEqual(['17:00', '18:00']);
    expect(span(conDesde(v, at(2026, 10, 31, 20, 30), now))).toEqual(['20:30', '21:30']);
  });

  it('goes back as far as the quarter now is in — a window already open — and no further', () => {
    const now = at(2026, 10, 31, 16, 40);
    expect(span(conDesde(firstVentana(now), at(2026, 10, 31, 9), now))).toEqual(['16:30', '17:30']);
  });

  it('goes forward until the last quarter within a day, and no further', () => {
    const now = at(2026, 10, 31, 16, 40);
    const v = conDesde(firstVentana(now), at(2026, 11, 1, 23, 45), now);
    expect(v.start).toEqual(at(2026, 11, 1, 16, 30));
    expect(v.start.getTime()).toBeLessThanOrEqual(now.getTime() + AHEAD_MS);
    expect(checkVentana(v, now)).toBeNull();
  });

  it('a window that ended while the form stood open comes back to now with its length; one still open is hers, untouched', () => {
    const stale = firstVentana(at(2026, 10, 31, 16, 40));
    const later = at(2026, 10, 31, 18, 50);
    expect(checkVentana(stale, later)).toBe('ended');
    const fresh = ventanaDeHoy(stale, later);
    expect(span(fresh)).toEqual(['18:45', '19:45']);
    expect(checkVentana(fresh, later)).toBeNull();
    expect(ventanaDeHoy(stale, at(2026, 10, 31, 17, 20))).toBe(stale);
  });
});

describe('turning Hasta', () => {
  it('stops a quarter after Desde, and twelve hours after it — the database’s longest window', () => {
    const now = at(2026, 10, 31, 16, 40);
    const v = firstVentana(now);
    expect(span(conHasta(v, at(2026, 10, 31, 9), now))).toEqual(['16:45', '17:00']);
    const largo = conHasta(v, at(2026, 11, 1, 16), now);
    expect(largo.end.getTime() - largo.start.getTime()).toBe(LONGEST_MS);
    expect(largo.end).toEqual(at(2026, 11, 1, 4, 45));
    expect(checkVentana(largo, now)).toBeNull();
  });

  it('never ends at or before now, even when Desde was left in the past', () => {
    const now = at(2026, 10, 31, 16, 40);
    const open: Ventana = { start: at(2026, 10, 31, 15), end: at(2026, 10, 31, 17, 45) };
    expect(span(conHasta(open, at(2026, 10, 31, 15, 30), now))).toEqual(['15:00', '16:45']);
  });
});

describe('the three wheels — Día · Hora · Minutos (`10.9o`)', () => {
  const now = () => at(2026, 10, 31, 16, 40);
  const ruedas = (cual: Extremo, v: Ventana, hoy: Date) => {
    const limites = limitesDe(cual, v, hoy);
    return { limites, dias: diasEntre(limites) };
  };

  it('the hours of a day and its quarters; today and tomorrow for the start, and for the end the days it can fall on', () => {
    expect(HORAS).toHaveLength(24);
    expect([...CUARTOS]).toEqual([0, 15, 30, 45]);
    const v = firstVentana(now());
    expect(ruedas('desde', v, now()).dias.map((d) => dayOf(d, now()))).toEqual(['Hoy', 'Mañana']);
    expect(ruedas('hasta', v, now()).dias.map((d) => dayOf(d, now()))).toEqual(['Hoy', 'Mañana']);
    // A window in the morning ends the same day: one day on the wheel.
    const temprano = at(2026, 10, 31, 8, 5);
    expect(ruedas('hasta', firstVentana(temprano), temprano).dias.map((d) => dayOf(d, temprano))).toEqual(['Hoy']);
  });

  it('a moment stands on the wheels and comes back from them', () => {
    const { dias } = ruedas('desde', firstVentana(now()), now());
    const p = posicionDe(at(2026, 11, 1, 9, 15), dias);
    expect(p).toEqual({ dia: 1, hora: 9, cuarto: 1 });
    expect(momentoDe(p, dias)).toEqual(at(2026, 11, 1, 9, 15));
  });

  it('⚠️ for the end, the 1 after the 20 is tomorrow’s — and turned back to 23 it is today’s again', () => {
    const v: Ventana = { start: at(2026, 10, 31, 20), end: at(2026, 10, 31, 21) };
    const { limites, dias } = ruedas('hasta', v, now());
    const una = alGirarLaHora('hasta', { ...posicionDe(v.end, dias), hora: 1 }, dias, limites);
    expect(una).toEqual({ dia: 1, hora: 1, cuarto: 0 });
    expect(slotOf(conHasta(v, momentoDe(una, dias), now()), now())).toBe('Hoy · 20:00 a mañana 1:00');
    expect(alGirarLaHora('hasta', { ...una, hora: 23 }, dias, limites)).toEqual({ dia: 0, hora: 23, cuarto: 0 });
  });

  it('an hour no day takes leaves the wheels where they are, and the window at the nearest that fits', () => {
    const v: Ventana = { start: at(2026, 10, 31, 20), end: at(2026, 10, 31, 21) };
    const { limites, dias } = ruedas('hasta', v, now());
    const doce = { ...posicionDe(v.end, dias), hora: 12 };
    expect(alGirarLaHora('hasta', doce, dias, limites)).toBe(doce);
    expect(span(conHasta(v, momentoDe(doce, dias), now()))).toEqual(['20:00', '20:15']);
  });

  it('the start’s day is hers to say: an hour already past today is not taken for tomorrow’s', () => {
    const v = firstVentana(now());
    const { limites, dias } = ruedas('desde', v, now());
    const nueve = { ...posicionDe(v.start, dias), hora: 9 };
    expect(alGirarLaHora('desde', nueve, dias, limites)).toBe(nueve);
    expect(cabeLaHora('desde', nueve, 9, dias, limites)).toBe(false);
    expect(cabeLaHora('desde', { ...nueve, dia: 1 }, 9, dias, limites)).toBe(true);
  });

  it('what does not fit is faint: the quarters before now in this hour, and the end’s past twelve hours', () => {
    const v = firstVentana(now());
    const inicio = ruedas('desde', v, now());
    const p = posicionDe(v.start, inicio.dias); // 16:45 today
    expect(CUARTOS.map((_, i) => cabeElCuarto('desde', p, i, inicio.dias, inicio.limites))).toEqual([false, false, true, true]);
    const fin = ruedas('hasta', v, now());
    const q = posicionDe(v.end, fin.dias);
    expect(HORAS.filter((h) => cabeLaHora('hasta', q, h, fin.dias, fin.limites))).toEqual([0, 1, 2, 3, 4, 17, 18, 19, 20, 21, 22, 23]);
  });

  it('⚠️ wherever the wheels stop, at any hour of the day, *Listo* leaves a window the database takes', () => {
    for (let h = 0; h < 24; h += 1) {
      const hoy = at(2026, 10, 31, h, 50);
      const v = firstVentana(hoy);
      for (const cual of ['desde', 'hasta'] as const) {
        const { limites, dias } = ruedas(cual, v, hoy);
        for (let dia = 0; dia < dias.length; dia += 1) {
          for (const hora of HORAS) {
            for (let cuarto = 0; cuarto < CUARTOS.length; cuarto += 1) {
              const m = momentoDe(alGirarLaHora(cual, { dia, hora, cuarto }, dias, limites), dias);
              const queda = cual === 'desde' ? conDesde(v, m, hoy) : conHasta(v, m, hoy);
              if (checkVentana(queda, hoy) !== null) throw new Error(`${cual} ${h}: ${m.toISOString()}`);
            }
          }
        }
      }
    }
  });
});

describe('what the database would refuse, at the moment of Publicar', () => {
  it('names each refusal, and a window exactly at the limits passes', () => {
    const now = at(2026, 10, 31, 16, 40);
    const v = (start: Date, end: Date): Ventana => ({ start, end });
    expect(checkVentana(v(at(2026, 10, 31, 18), at(2026, 10, 31, 17)), now)).toBe('backwards');
    expect(checkVentana(v(at(2026, 10, 31, 16), at(2026, 10, 31, 16, 40)), now)).toBe('ended');
    expect(checkVentana(v(new Date(now.getTime() + AHEAD_MS + 60_000), new Date(now.getTime() + AHEAD_MS + 3_600_000)), now)).toBe('tooFar');
    expect(checkVentana(v(at(2026, 10, 31, 17), at(2026, 11, 1, 5, 15)), now)).toBe('tooLong');
    expect(checkVentana(v(at(2026, 10, 31, 17), at(2026, 11, 1, 5)), now)).toBeNull();
    expect(checkVentana(v(new Date(now.getTime() + AHEAD_MS), new Date(now.getTime() + AHEAD_MS + 60_000)), now)).toBeNull();
  });
});

describe('Repetir’s window: the same hours, on the next day they have not ended', () => {
  it('today when they are still ahead, or open now', () => {
    const before = { start: at(2026, 10, 30, 19, 30), end: at(2026, 10, 30, 20) };
    expect(repeatVentana(before.start, before.end, at(2026, 10, 31, 19))).toEqual({ start: at(2026, 10, 31, 19, 30), end: at(2026, 10, 31, 20) });
    expect(repeatVentana(before.start, before.end, at(2026, 10, 31, 19, 45))).toEqual({ start: at(2026, 10, 31, 19, 30), end: at(2026, 10, 31, 20) });
  });

  it('tomorrow once today’s have ended — and that is within a day', () => {
    const now = at(2026, 10, 31, 20, 30);
    const v = repeatVentana(at(2026, 10, 30, 19, 30), at(2026, 10, 30, 20), now);
    expect(v).toEqual({ start: at(2026, 11, 1, 19, 30), end: at(2026, 11, 1, 20) });
    expect(checkVentana(v, now)).toBeNull();
  });

  it('a window across midnight keeps its length', () => {
    const v = repeatVentana(at(2026, 10, 29, 22), at(2026, 10, 30, 1), at(2026, 10, 31, 23));
    expect(v).toEqual({ start: at(2026, 10, 31, 22), end: at(2026, 11, 1, 1) });
  });
});

describe('days and times as she says them', () => {
  it('counts calendar days in the kitchen’s zone, not UTC’s', () => {
    // 17:00 and 19:00 on the 31st locally are the 31st and the 1st in UTC.
    expect(daysFrom(at(2026, 10, 31, 17), at(2026, 10, 31, 19))).toBe(0);
    expect(daysFrom(at(2026, 10, 31, 17), at(2026, 11, 1, 0, 5))).toBe(1);
    expect(daysFrom(at(2026, 10, 31, 0, 5), at(2026, 10, 30, 23, 55))).toBe(-1);
  });

  it('Wera’s clock, and today, tomorrow, yesterday by name, every other day by its weekday', () => {
    const now = at(2026, 10, 31, 16, 40); // a Saturday
    expect(clockOf(at(2026, 10, 31, 9, 5))).toBe('9:05');
    expect(clockOf(at(2026, 10, 31, 17))).toBe('17:00');
    expect(clockOf(at(2026, 11, 1, 0))).toBe('0:00');
    expect(dayOf(at(2026, 10, 31, 23, 59), now)).toBe('Hoy');
    expect(dayOf(at(2026, 11, 1, 0, 0), now)).toBe('Mañana');
    expect(dayOf(at(2026, 10, 30, 12), now)).toBe('Ayer');
    expect(dayOf(at(2026, 11, 2, 12), now)).toBe('Lun 2');
    expect(dayOf(at(2026, 10, 28, 12), now)).toBe('Mié 28');
    expect(momentOf(at(2026, 10, 31, 17), now)).toBe('Hoy 17:00');
  });

  it('a window in one phrase, Wera’s slot — the end’s day named when it is another', () => {
    const now = at(2026, 10, 31, 16, 40);
    expect(slotOf({ start: at(2026, 10, 31, 17), end: at(2026, 10, 31, 18) }, now)).toBe('Hoy · 17:00 a 18:00');
    expect(slotOf({ start: at(2026, 10, 31, 22), end: at(2026, 11, 1, 1) }, now)).toBe('Hoy · 22:00 a mañana 1:00');
    expect(slotOf({ start: at(2026, 10, 30, 20, 15), end: at(2026, 10, 30, 20, 45) }, now)).toBe('Ayer · 20:15 a 20:45');
  });
});
