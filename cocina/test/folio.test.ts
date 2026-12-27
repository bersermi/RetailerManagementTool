// Card 140: the number of an order taken with no signal (`@/lib/folio`), as `0114` takes it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { LETRAS, folioSinSenal } from '@/lib/folio';
import type { DeviceStore } from '@/lib/store';

const memoria = (): DeviceStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

describe('an order taken with no signal', () => {
  it('counts on this phone, keeps its letter, and starts again each day', () => {
    const store = memoria();
    const azar = [0.05, 0.9][Symbol.iterator]();
    const pide = (dia: string) => folioSinSenal(store, dia, () => azar.next().value ?? 0);
    expect([pide('2026-12-27'), pide('2026-12-27'), pide('2026-12-28')]).toEqual(['B1', 'B2', 'B1']);
  });

  it('⚠️ every one it can say is one the database takes', () => {
    const sql = readFileSync(join(__dirname, '../../supabase/migrations/0114_a_kitchens_orders.sql'), 'utf8');
    const forma = new RegExp(/v_sent !~ '([^']+)'/.exec(sql)?.[1] ?? 'x');
    const store = memoria();
    for (let i = 0; i < 60; i++) expect(folioSinSenal(store, 'd')).toMatch(forma);
    for (const letra of LETRAS) expect(`${letra}9999`).toMatch(forma);
    store.setItem('cocina.folio', '{"letra":"!!","dia":"d","cuenta":"x"');
    expect(folioSinSenal(store, 'd')).toMatch(/^[A-Z]1$/);
  });
});
