import { describe, expect, it } from 'vitest';

import { counterFrom, groupedNumber, onlyDigits, openCounterArgs, openedFrom, tooManyNumbers, withoutCounters } from '@/api/counter';
import { formatMoment } from '@/format/date';

// The counter's computer (`0114`): what each answer of the database means to the app.
describe("the counter's computer", () => {
  it('reads each of the four states, and refuses one it does not know', () => {
    expect(counterFrom({ state: 'ninguna' })).toEqual({ state: 'ninguna' });
    expect(counterFrom({ state: 'espera', number: '048291', expires_at: 'x' })).toEqual({ state: 'espera', number: '048291' });
    expect(counterFrom({ state: 'abierta', opened_by: null, opened_at: 't' })).toEqual({ state: 'abierta', openedBy: null, openedAt: 't' });
    expect(counterFrom({ state: 'cerrada' })).toEqual({ state: 'cerrada' });
    for (const odd of [null, {}, { state: 'espera' }, { state: 'abierta' }, { state: 'otra' }]) expect(() => counterFrom(odd)).toThrow();
  });

  it('shows the number in two halves and sends its six digits, zeros kept', () => {
    expect(groupedNumber('048291')).toBe('048 291');
    expect(groupedNumber('04')).toBe('04');
    expect(onlyDigits('048 291 7')).toBe('048291');
    expect(openCounterArgs('store', '048 291')).toEqual({ p_location_id: 'store', p_number: '048291' });
  });

  it('knows an opening from a number nobody shows, and from too many wrong ones', () => {
    expect(openedFrom({ result: 'abierta' })).toBe(true);
    expect(openedFrom({ result: 'no_valido' })).toBe(false);
    expect(openedFrom(null)).toBe(false);
    expect(tooManyNumbers({ code: 'TD028' })).toBe(true);
    expect(tooManyNumbers({ code: '42501' })).toBe(false);
  });

  it('keeps the computers out of the list of people', () => {
    const open = [{ id: 'pc', opened_by: 'Ana', opened_at: 't', last_used_at: null }];
    expect(withoutCounters([{ user_id: 'ana' }, { user_id: 'pc' }], open)).toEqual([{ user_id: 'ana' }]);
    expect(withoutCounters(undefined, open)).toBeUndefined();
  });

  it('says when, on this device clock', () => {
    const now = new Date(2026, 11, 26, 13, 0);
    expect(formatMoment(new Date(2026, 11, 26, 9, 5).toISOString(), now)).toEqual({ dia: 'hoy', hora: '9:05' });
    expect(formatMoment(new Date(2026, 11, 25, 23, 50).toISOString(), now)).toEqual({ dia: 'ayer', hora: '23:50' });
    expect(formatMoment(new Date(2026, 10, 3, 8, 0).toISOString(), now)).toEqual({ dia: 'el 3 nov', hora: '8:00' });
    expect(formatMoment(null, now)).toBeNull();
  });
});
