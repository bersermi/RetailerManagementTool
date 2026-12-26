import { describe, expect, it } from 'vitest';

import { hayPista, type Pista } from '@/lib/pista';

describe('*¿Estás en una cocina?* on Cerca (`10.9p-iv`)', () => {
  const nueva: Pista = { iphone: true, sinDatos: true, quitada: false, tarjetas: 0 };
  it('on an iPhone, for who started without an account and holds no card', () => {
    expect(hayPista(nueva)).toBe(true);
  });
  it('never on Android, with an account, once put away, with a card, or before her cards are read', () => {
    for (const otra of [{ iphone: false }, { sinDatos: false }, { quitada: true }, { tarjetas: 1 }, { tarjetas: null }]) {
      expect(hayPista({ ...nueva, ...otra }), JSON.stringify(otra)).toBe(false);
    }
  });
});
